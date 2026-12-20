/* =====================================================================
   منظم — بوت الدعم على تليجرام (Vercel serverless)

   POST /api/telegram                    ← ويبهوك تليجرام (رسايل الطلبة) — مقفول من غير السر
   POST /api/telegram?action=reply       ← رد المشرف من لوحة الإدارة (Bearer ID token)
   POST /api/telegram?action=linkcode    ← الطالب المسجل دخول بطلع كود ربط ٦ أرقام
   POST /api/telegram?action=setup       ← ضبط الويبهوك (المفتاح في هيدر x-support-setup-key، مرة واحدة)
   GET  /api/telegram?mode=ping          ← فحص الحالة

   متغيرات البيئة المطلوبة:
   - TELEGRAM_BOT_TOKEN        توكن البوت من BotFather (سري — مش في الكود ولا في المتصفح)
   - TELEGRAM_WEBHOOK_SECRET   إجباري — من غيره الويبهوك بيرفض كل الرسايل (fail closed)
   - YSR_SA_JSON               Service Account (إجباري) — كل قراءة/كتابة في فايربيس بيه
   - SUPPORT_SITE_URL          إجباري للضبط — عنوان المنصة الثابت (مش من هيدرز الطالب)
   - SUPPORT_SETUP_KEY         مفتاح الضبط (مرة واحدة لكل مفتاح)
   - SUPPORT_OWNER_UID         (اختياري) UID صاحب المنصة
   - SUPPORT_MODEL             (اختياري) افتراضي gemini-3-flash-preview
   ===================================================================== */

import crypto from 'node:crypto';
import { KB, KB_VERSION } from './support-kb.js';
import { buildSupportPrompt, ESCALATE } from './support-prompt.js';

const PROJECT = 'yousrychat';
const DB = `https://${PROJECT}-default-rtdb.firebaseio.com`;
const PROD_HOST = 'yousryacademy1-1.vercel.app';

/* عنوان المنصة بيجي من إعداد ثابت أو من هوست النشر المعروف — ممنوع من الهيدرز اللي جاية من الطالب */
function siteBase() {
  const configured = String(process.env.SUPPORT_SITE_URL || '').trim().replace(/\/+$/, '');
  if (configured) return configured;
  const vercel = String(process.env.VERCEL_PROJECT_PRODUCTION_URL || process.env.VERCEL_URL || '').trim().replace(/\/+$/, '');
  if (vercel) return 'https://' + vercel.replace(/^https?:\/\//, '');
  return '';
}
const SITE = siteBase() || ('https://' + PROD_HOST);
const TZ = 'Africa/Cairo';
const OWNER_UID = String(process.env.SUPPORT_OWNER_UID || 'GCdFWn1rXmV0bMhdTyJYd5Hcvdm2');
const MODEL = String(process.env.SUPPORT_MODEL || 'gemini-3-flash-preview');
const FIREBASE_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyD375zj4KGittFjn7YEWgnWNScHCJ05zog';

const CHATS = 'telegramSupport/chats';
const REQS = 'supportRequests';
const REPLIES = 'telegramSupport/replies';
const MAX_HISTORY = 10;
const MAX_MSG = 3500;
const RATE_MAX = 8;          // رسايل في الدقيقة للشات الواحد
const RATE_WINDOW = 60000;

const token = () => String(process.env.TELEGRAM_BOT_TOKEN || '').trim();
const webhookSecret = () => String(process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();

/* ============================ Firebase ============================ */
const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function serviceAccount() {
  const raw = process.env.YSR_SA_JSON || '';
  if (!raw.trim()) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}

let cached = { token: '', exp: 0 };
async function accessToken(sa) {
  const now = Math.floor(Date.now() / 1000);
  if (cached.token && cached.exp - 60 > now) return cached.token;
  const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({
    iss: sa.client_email,
    scope: 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email',
    aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
  }));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(head + '.' + claim);
  const sig = b64url(signer.sign(sa.private_key));
  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + head + '.' + claim + '.' + sig
  });
  const j = await res.json().catch(() => ({}));
  if (!j.access_token) throw new Error('sa-token-failed');
  cached = { token: j.access_token, exp: now + (Number(j.expires_in) || 3600) };
  return cached.token;
}

async function dbUrl(path) {
  // الوصول للسيرفر بحساب خدمة بس — مفيش أي قراءة/كتابة مجهولة على قاعدة البيانات
  const sa = serviceAccount();
  if (!sa) throw new Error('firebase-service-account-missing');
  const at = await accessToken(sa);
  return `${DB}/${path}.json?access_token=${encodeURIComponent(at)}`;
}

async function dbGet(path) {
  const r = await fetch(await dbUrl(path), { method: 'GET' });
  if (!r.ok) throw new Error('db-get ' + path + ' ' + r.status);
  return r.json();
}
async function dbSet(path, val) {
  const r = await fetch(await dbUrl(path), {
    method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
  });
  if (!r.ok) throw new Error('db-set ' + path + ' ' + r.status);
  return r.json();
}
async function dbPatch(path, val) {
  const r = await fetch(await dbUrl(path), {
    method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
  });
  if (!r.ok) throw new Error('db-patch ' + path + ' ' + r.status);
  return r.json();
}
async function dbPush(path, val) {
  const r = await fetch(await dbUrl(path), {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
  });
  if (!r.ok) throw new Error('db-push ' + path + ' ' + r.status);
  return r.json();
}

/* ============================ Telegram ============================ */
async function tg(method, payload) {
  const t = token();
  if (!t) throw new Error('no-bot-token');
  const r = await fetch(`https://api.telegram.org/bot${t}/${method}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload || {})
  });
  const j = await r.json().catch(() => null);
  if (!j || !j.ok) throw new Error('tg ' + method + ' ' + ((j && j.description) || r.status));
  return j.result;
}

function clean(text) {
  let t = String(text || '');
  t = t.replace(/\*\*/g, '').replace(/__/g, '').replace(/^#{1,6}\s*/gm, '').replace(/`/g, '');
  t = t.replace(/\n{3,}/g, '\n\n').trim();
  if (t.length > MAX_MSG) t = t.slice(0, MAX_MSG) + '…';
  return t;
}

async function say(chatId, text) {
  const t = clean(text);
  if (!t) return null;
  return tg('sendMessage', { chat_id: chatId, text: t, disable_web_page_preview: true });
}

/* ============================ الحالة ============================ */
async function loadChat(chatId) {
  try {
    const v = await dbGet(`${CHATS}/${seg(chatId)}`);
    return (v && typeof v === 'object') ? v : {};
  } catch (e) { return {}; }
}
async function saveChat(chatId, patch) {
  try { await dbPatch(`${CHATS}/${seg(chatId)}`, patch); } catch (e) {}
}

function seg(v) { return String(v == null ? '' : v).replace(/[.#$\[\]\/]/g, '_'); }
function isEmail(s) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s); }

/* كود الربط: ٦ أرقام، ١٠ دقايق، مرة واحدة — بيتولّد من المنصة والطالب مسجل دخول */
async function newLinkCode() {
  let code = '';
  for (let i = 0; i < 10; i++) {
    const c = String(crypto.randomInt(100000, 1000000));
    let exists = null;
    try { exists = await dbGet(`linkCodes/${c}`); } catch (e) { exists = null; }
    if (!exists) { code = c; break; }
  }
  return code;
}

async function studentContext(chat) {
  const st = { linked: false };
  if (chat.code) {
    try {
      const c = await dbGet(`yousry_codes/${seg(chat.code)}`);
      if (c) st.code = { code: chat.code, courseTitle: c.courseTitle || '', status: c.status || '' };
    } catch (e) {}
  }
  if (!chat.uid) return st;
  st.linked = true;
  try {
    const u = await dbGet(`users/${seg(chat.uid)}`);
    if (u) {
      st.name = u.name || chat.name || '';
      st.grade = u.grade || '';
      st.status = u.status || '';
      st.createdAt = u.createdAt || 0;
    }
  } catch (e) {}
  try {
    const en = await dbGet(`yousry_enrollments/${seg(chat.uid)}`);
    const rows = Object.keys(en || {}).map((k) => ({
      title: (en[k] && en[k].courseTitle) || 'كورس',
      expiresAt: (en[k] && Number(en[k].expiresAt)) || 0
    })).filter((x) => !x.expiresAt || x.expiresAt > Date.now());
    st.courses = rows;
  } catch (e) { st.courses = []; }
  return st;
}

/* ============================ الموديل ============================ */
async function askModel(systemPrompt, history, userText) {
  const contents = [];
  (history || []).slice(-MAX_HISTORY).forEach((h) => {
    if (!h || !h.text) return;
    contents.push({ role: h.role === 'model' ? 'model' : 'user', parts: [{ text: String(h.text).slice(0, 1500) }] });
  });
  contents.push({ role: 'user', parts: [{ text: String(userText).slice(0, 2000) }] });

  const body = {
    contents,
    systemInstruction: { parts: [{ text: systemPrompt }] },
    generationConfig: { temperature: 0.2, maxOutputTokens: 1600, topP: 0.9 }
  };
  const headers = { 'Content-Type': 'application/json' };
  const internal = String(process.env.SUPPORT_INTERNAL_KEY || '').trim();
  if (internal) headers['x-ysr-internal'] = internal;

  const r = await fetch(`${SITE}/api/assistant?model=${encodeURIComponent(MODEL)}`, {
    method: 'POST', headers, body: JSON.stringify(body)
  });
  if (!r.ok) {
    let msg = '';
    try { const j = await r.json(); msg = (j && j.error && j.error.message) || ''; } catch (e) {}
    const err = new Error('model ' + r.status + ' ' + msg);
    err.status = r.status;
    throw err;
  }
  const data = await r.json().catch(() => null);
  const parts = data && data.candidates && data.candidates[0] && data.candidates[0].content && data.candidates[0].content.parts;
  const text = Array.isArray(parts) ? parts.map((p) => p.text || '').join('') : '';
  return String(text || '').trim();
}

/* ============================ التصعيد ============================ */
function cairoTime(ts) {
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      timeZone: TZ, dateStyle: 'medium', timeStyle: 'short'
    }).format(new Date(ts || Date.now()));
  } catch (e) { return new Date(ts || Date.now()).toISOString(); }
}

async function escalate(chatId, chat, question, st) {
  const now = Date.now();
  const rec = {
    source: 'telegram',
    chatId: String(chatId),
    tgUserId: String(chat.tgUserId || ''),
    tgUsername: chat.username || '',
    tgName: chat.firstName || '',
    uid: chat.uid || '',
    name: (st && st.name) || chat.name || chat.firstName || '',
    grade: (st && st.grade) || chat.grade || '',
    question: String(question || '').slice(0, 1500),
    status: 'open',
    createdAt: now,
    createdAtText: cairoTime(now),
    thread: {}
  };
  const res = await dbPush(REQS, rec);
  const id = (res && res.name) || '';
  await saveChat(chatId, { lastRequestId: id, lastRequestAt: now, awaiting: '' });
  if (id) {
    try {
      await fetch(SITE.replace(/\/$/, '') + '/api/push', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'support-request', requestId: id })
      });
    } catch (e) {}
  }
  return id;
}

/* ============================ الردود الجاهزة ============================ */
const WELCOME = [
  'أهلاً بيك في دعم منصة منظم 👋',
  'أنا المساعد الآلي — بساعدك في التسجيل والموافقة على الحساب، الكورسات وأكواد الاشتراك، الامتحانات، غرفة الدردشة، تثبيت التطبيق، وكلمة السر.',
  'لو عايز أربط حسابك عشان أجاوبك على اشتراكك: افتح المنصة → «إعداداتي» → «ربط تليجرام» → هيطلعلك كود ٦ أرقام صالح ١٠ دقايق → ابعتهولي هنا.',
  'ولو مش عايز تربط، اكتب «تخطي» واسأل براحتك 👇',
  'اكتب سؤالك في أي وقت 👇'
].join('\n');

const HELP = [
  'أنا مساعد دعم منصة منظم — أقدر أساعدك في:',
  '• التسجيل والموافقة على الحساب',
  '• كلمة السر لو نسيتها',
  '• الكورسات وأكواد الاشتراك',
  '• اصنع امتحان وامتحانات الكورسات',
  '• غرفة الدردشة',
  '• تثبيت التطبيق والإشعارات',
  '• أي قسم في المنصة إيه وظيفته',
  '',
  'أوامر: /link لربط حسابك (بكود ٦ أرقام من المنصة)، /status لحالة حسابك، /reset لمسح المحادثة.',
  'لو سؤالك مش عندي، بوصّله للمستر.'
].join('\n');

/* ============================ الرسايل ============================ */
async function handleText(chatId, msg) {
  const from = msg.from || {};
  const text = String(msg.text || '').trim();
  const state = await loadChat(chatId);
  const chat = Object.assign({
    tgUserId: from.id, username: from.username || '', firstName: from.first_name || '',
    uid: '', name: '', grade: '', linked: false, awaiting: '', history: [], rate: [],
    createdAt: Date.now()
  }, state);

  // تحديث بيانات تليجرام الأساسية
  chat.tgUserId = from.id || chat.tgUserId;
  chat.username = from.username || chat.username || '';
  chat.firstName = from.first_name || chat.firstName || '';

  // منع تكرار نفس التحديث (تليجرام بيعيد الإرسال لو ماخدش 200)
  const upd = Number(msg.update_id) || 0;
  const seen = Array.isArray(chat.lastUpdates) ? chat.lastUpdates : [];
  if (upd && seen.indexOf(upd) !== -1) return;
  const lastUpdates = seen.concat(upd).slice(-25);

  // حد السرعة
  const now = Date.now();
  const rate = (Array.isArray(chat.rate) ? chat.rate : []).filter((t) => now - t < RATE_WINDOW);
  if (rate.length >= RATE_MAX) {
    await saveChat(chatId, { lastUpdates, lastAt: now, rate });
    await say(chatId, 'استنى دقيقة كده وجرب تاني 🙏');
    return;
  }
  rate.push(now);
  await saveChat(chatId, {
    tgUserId: chat.tgUserId, username: chat.username, firstName: chat.firstName,
    lastUpdates, lastAt: now, rate
  });

  /* ---------- أوامر ---------- */
  if (/^\/start\b/.test(text) || /^\/help\b/.test(text) || /^مساعدة$/.test(text)) {
    await say(chatId, text.startsWith('/help') ? HELP : WELCOME);
    await saveChat(chatId, { history: [] });
    return;
  }
  if (/^\/reset\b/.test(text)) {
    await saveChat(chatId, { history: [], awaiting: '' });
    await say(chatId, 'مسحت المحادثة ✅ اسأل براحتك.');
    return;
  }
  if (/^\/link\b/.test(text)) {
    await saveChat(chatId, { awaiting: 'link' });
    await say(chatId, 'افتح المنصة → «إعداداتي» → «ربط تليجرام»، وابعثلي كود الربط اللي هيظهر.');
    return;
  }
  if (/^\/status\b/.test(text)) {
    const st = await studentContext(chat);
    if (!st.linked) {
      await say(chatId, 'حسابك مش مربوط عندي لسه. اكتب /link وخد كود الربط من «إعداداتي» في المنصة.');
      return;
    }
    const map = { pending: 'قيد الموافقة', approved: 'مقبول ومفعّل', rejected: 'مرفوض' };
    const lines = ['حسابك: ' + (st.name || '—') + (st.grade ? ' — ' + st.grade : ''), 'الحالة: ' + (map[st.status] || 'مش معروف')];
    lines.push(st.courses && st.courses.length
      ? 'كورساتك: ' + st.courses.map((c) => c.title + (c.expiresAt ? ' (لحد ' + new Date(c.expiresAt).toLocaleDateString('ar-EG') + ')' : '')).join('، ')
      : 'كورساتك: مفيش كورس مفعّل');
    await say(chatId, lines.join('\n'));
    return;
  }

  /* ---------- ربط الحساب: كود ٦ أرقام من المنصة (إثبات ملكية) ---------- */
  if (/^\d{6}$/.test(text)) {
    const code = text;
    const now = Date.now();
    const blockedUntil = Number(chat.linkBlockedUntil) || 0;
    if (blockedUntil > now) {
      await say(chatId, 'محاولات كتير غلط. استنى ربع ساعة وجرب تاني، أو طلّع كود جديد من المنصة: «إعداداتي» → «ربط تليجرام».');
      return;
    }
    try {
      const rec = await dbGet(`linkCodes/${code}`);
      const valid = rec && rec.uid && !rec.used && Number(rec.expiresAt) > now;
      if (!valid) {
        const tries = (Number(chat.linkTries) || 0) + 1;
        const patch = { linkTries: tries };
        if (tries >= 5) { patch.linkBlockedUntil = now + 15 * 60 * 1000; patch.linkTries = 0; }
        await saveChat(chatId, patch);
        await say(chatId, tries >= 5
          ? 'محاولات كتير غلط — قفلت الربط ربع ساعة. طلّع كود جديد من المنصة: «إعداداتي» → «ربط تليجرام».'
          : 'الكود ده مش صالح أو انتهت مدته (الكود ٦ أرقام، صالح ١٠ دقايق، ومرة واحدة).\nطلّع كود جديد من المنصة: «إعداداتي» → «ربط تليجرام».');
        return;
      }
      const u = await dbGet(`users/${seg(rec.uid)}`).catch(() => null);
      await dbPatch(`linkCodes/${code}`, { used: true, usedAt: now, chatId: String(chatId) });
      await dbSet(`users/${seg(rec.uid)}/linkCode`, null).catch(() => {});
      chat.uid = rec.uid;
      chat.name = (u && u.name) || '';
      chat.grade = (u && u.grade) || '';
      await saveChat(chatId, { uid: rec.uid, name: chat.name, grade: chat.grade, linked: true, awaiting: '', linkTries: 0, linkBlockedUntil: 0 });
      const map = { pending: 'قيد الموافقة', approved: 'مقبول ومفعّل', rejected: 'مرفوض' };
      await say(chatId, 'تمام يا ' + (chat.name || 'بطل') + ' ✅ ربطت حسابك.\nحالة حسابك: ' + (map[u && u.status] || 'مش معروفة') + (chat.grade ? '\nالصف: ' + chat.grade : '') + '\nاسأل براحتك.');
    } catch (e) {
      await say(chatId, 'مش قادر أتحقق من الكود دلوقتي — جرب تاني بعد شوية.');
    }
    return;
  }

  /* ---------- كود اشتراك: للمربوطين بس، وبيتأكد إنه بتاعهم ---------- */
  if (/^\d{8}$/.test(text)) {
    const code = text;
    if (!chat.uid) {
      await say(chatId, 'عشان أشوف كود الاشتراك بتاعك لازم تربط حسابك الأول:\nافتح المنصة → «إعداداتي» → «ربط تليجرام» → ابعتلي كود الـ٦ أرقام.');
      return;
    }
    try {
      const en = await dbGet(`yousry_enrollments/${seg(chat.uid)}`).catch(() => null);
      const mine = Object.keys(en || {}).filter((k) => String((en[k] || {}).code || '') === code);
      let status = '';
      let title = '';
      if (mine.length) {
        status = 'active';
        title = (en[mine[0]] || {}).courseTitle || '';
      } else {
        const c = await dbGet(`yousry_codes/${code}`).catch(() => null);
        const rb = (c && c.requestedBy) || {};
        if (c && String(rb.deviceId || '') === String(chat.uid)) {
          status = String(c.status || '');
          title = c.courseTitle || '';
        }
      }
      if (!status) {
        await say(chatId, 'مش لاقي الكود ده مربوط بحسابك. راجع الأرقام، ولو متأكد إنه كودك اكتبلي وأنا هوصّل للمستر.');
        return;
      }
      const map = { unused: 'لسه متستخدمش', pending: 'مستني تفعيل المشرف', active: 'مفعّل', used: 'مستخدم', rejected: 'مرفوض', revoked: 'ملغي' };
      await say(chatId, 'كود ' + code + ' — كورس «' + (title || '—') + '»\nحالته: ' + (map[status] || status));
    } catch (e) {
      await say(chatId, 'مش قادر أتحقق من الكود دلوقتي — جرب تاني بعد شوية.');
    }
    return;
  }

  /* ---------- إيميل: مش بنربط بيه ---------- */
  if (isEmail(text)) {
    await say(chatId, 'مش بنربط الحساب بالإيميل — عشان أضمن إن الحساب بتاعك فعلاً:\n١) افتح المنصة وسجّل دخول.\n٢) «إعداداتي» → «ربط تليجرام».\n٣) ابعتلي كود الـ٦ أرقام اللي هيظهر.');
    return;
  }

  if (/^(تخطي|تخطى|سكيب|skip|مش عايز|لا شكرا)$/i.test(text)) {
    await saveChat(chatId, { awaiting: '', skippedLink: true });
    await say(chatId, 'تمام، اسأل براحتك. ولو حبيت تربط حسابك في أي وقت اكتب /link.');
    return;
  }

  /* ---------- رد على رسالة المستر = ---------- */
  const replyTo = msg.reply_to_message && msg.reply_to_message.message_id;
  if (replyTo) {
    try {
      const reqId = await dbGet(`${REPLIES}/${seg(chatId + ':' + replyTo)}`);
      if (typeof reqId === 'string' && reqId.trim()) {
        await dbPatch(`${REQS}/${seg(reqId)}`, {
          status: 'open',
          lastStudentAt: Date.now(),
          [`thread/${Date.now()}`]: { role: 'student', text: text.slice(0, 1200), at: Date.now() }
        });
        await say(chatId, 'وصلت للمستر ✅ هيرد عليك هنا.');
        return;
      }
    } catch (e) {}
  }

  /* ---------- الرد من قاعدة المعرفة ---------- */
  const st = await studentContext(chat);
  const system = buildSupportPrompt(st, KB);
  const history = Array.isArray(chat.history) ? chat.history : [];

  let answer = '';
  try {
    answer = await askModel(system, history, text);
  } catch (e) {
    const status = (e && e.status) || 0;
    if (status === 429) {
      await say(chatId, 'في زحمة على الأسئلة دلوقتي — استنى دقيقة وجرب تاني 🙏');
      return;
    }
    await say(chatId, 'حصلت مشكلة عندي دلوقتي. جرب تاني، ولو كررت اكتب «مستر» وأنا هوصّل للمستر.');
    try { await dbPush('errors', { kind: 'support-bot', msg: String((e && e.message) || e).slice(0, 300), at: Date.now() }); } catch (x) {}
    return;
  }

  if (!answer || answer.indexOf(ESCALATE) !== -1) {
    try {
      const id = await escalate(chatId, chat, text, st);
      await say(chatId, 'السؤال ده محتاج المستر نفسه 🙏\nهيوصلك رد من المستر هنا على تليجرام.' + (id ? '' : ''));
      await saveChat(chatId, {
        history: history.concat([{ role: 'user', text: text, at: Date.now() }]).slice(-MAX_HISTORY)
      });
    } catch (e) {
      await say(chatId, 'مش قادر أوصّل سؤالك للمستر دلوقتي — جرب تاني بعد شوية.');
    }
    return;
  }

  await say(chatId, answer);
  await saveChat(chatId, {
    history: history.concat([
      { role: 'user', text: text, at: Date.now() },
      { role: 'model', text: answer, at: Date.now() }
    ]).slice(-MAX_HISTORY)
  });
}

/* ============================ رد المشرف ============================ */
async function verifyToken(req) {
  const auth = String(req.headers.authorization || '');
  const idToken = auth.replace(/^Bearer\s+/i, '').trim();
  if (!idToken) return null;
  try {
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(FIREBASE_KEY)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken })
    });
    const j = await r.json().catch(() => null);
    const uid = j && j.users && j.users[0] && j.users[0].localId;
    return uid ? String(uid) : null;
  } catch (e) { return null; }
}

async function isAdminUid(uid) {
  if (!uid) return false;
  if (uid === OWNER_UID) return true;
  const [admins, legacyAdmins] = await Promise.all([
    dbGet('settings/assistantAdmins').catch(() => null),
    dbGet('settings/platform/assistantAdmins').catch(() => null)
  ]);
  if (admins && Object.prototype.hasOwnProperty.call(admins, uid)) return admins[uid] === true;
  return !!(legacyAdmins && legacyAdmins[uid] === true);
}

async function verifyAdmin(req) {
  const uid = await verifyToken(req);
  if (!uid) return null;
  return (await isAdminUid(uid)) ? uid : null;
}

/* ---------- توليد كود ربط من المنصة (الطالب مسجل دخول) ---------- */
async function handleLinkCode(req, res) {
  if (!token() || !webhookSecret() || !serviceAccount()) {
    return res.status(503).json({ ok: false, error: 'ربط تليجرام مش متاح لسه' });
  }
  const uid = await verifyToken(req);
  if (!uid) return res.status(403).json({ ok: false, error: 'سجّل دخولك في المنصة الأول' });

  let u = null;
  try { u = await dbGet(`users/${seg(uid)}`); } catch (e) {
    return res.status(503).json({ ok: false, error: 'مش قادر أوصل للبيانات دلوقتي' });
  }
  if (!u) return res.status(404).json({ ok: false, error: 'مفيش حساب بالحساب ده' });
  if (u.status === 'rejected') return res.status(403).json({ ok: false, error: 'الحساب مرفوض' });

  const now = Date.now();
  const last = Number(u.linkCodeAt) || 0;
  if (last && now - last < 30000) {
    return res.status(429).json({ ok: false, error: 'استنى شوية قبل ما تطلب كود جديد' });
  }

  const code = await newLinkCode();
  if (!code) return res.status(503).json({ ok: false, error: 'مش قادر أولّد كود دلوقتي — جرب تاني' });

  const expiresAt = now + 10 * 60 * 1000;
  try {
    if (u.linkCode) await dbSet(`linkCodes/${seg(u.linkCode)}`, null).catch(() => {});
    await dbSet(`linkCodes/${code}`, { uid, createdAt: now, expiresAt, used: false });
    await dbPatch(`users/${seg(uid)}`, { linkCode: code, linkCodeAt: now });
  } catch (e) {
    return res.status(503).json({ ok: false, error: 'مش قادر أحفظ الكود دلوقتي' });
  }

  return res.status(200).json({ ok: true, code, expiresAt });
}

async function handleReply(req, res) {
  const uid = await verifyAdmin(req);
  if (!uid) return res.status(403).json({ ok: false, error: 'غير مسموح' });

  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  const id = seg(String((body && body.id) || '').trim());
  const text = String((body && body.text) || '').trim().slice(0, 3000);
  if (!id || !text) return res.status(400).json({ ok: false, error: 'id و text مطلوبين' });

  let rec = null;
  try { rec = await dbGet(`${REQS}/${id}`); } catch (e) {}
  if (!rec || !rec.chatId) return res.status(404).json({ ok: false, error: 'الطلب مش موجود' });

  let sent = null;
  try {
    sent = await tg('sendMessage', {
      chat_id: rec.chatId,
      text: clean('👨‍🏫 المستر يسري:\n' + text),
      disable_web_page_preview: true
    });
  } catch (e) {
    return res.status(502).json({ ok: false, error: 'تليجرام مش قادر يبعت: ' + String((e && e.message) || e).slice(0, 120) });
  }

  const now = Date.now();
  try {
    await dbPatch(`${REQS}/${id}`, {
      status: 'answered',
      reply: text,
      answeredAt: now,
      answeredBy: uid,
      telegramMessageId: (sent && sent.message_id) || 0,
      [`thread/${now}`]: { role: 'admin', text: text, at: now }
    });
    if (sent && sent.message_id) {
      await dbSet(`${REPLIES}/${seg(rec.chatId + ':' + sent.message_id)}`, id);
    }
  } catch (e) {}

  return res.status(200).json({ ok: true, messageId: (sent && sent.message_id) || 0 });
}

/* ============================ الويبهوك ============================ */
async function handleUpdate(update, res) {
  const msg = update.message || update.edited_message;
  if (!msg || !msg.chat) return res.status(200).json({ ok: true });
  try { msg.update_id = update.update_id; } catch (e) {}

  // البوت شغال في الخاص بس — الجروبات بتتجاهل
  const chatType = String((msg.chat && msg.chat.type) || 'private');
  if (chatType !== 'private') {
    if (msg.text && /^\/start\b/.test(String(msg.text).trim())) {
      try { await tg('sendMessage', { chat_id: String(msg.chat.id), text: 'أنا مساعد دعم منصة منظم — كلّمني في الخاص وأنا أساعدك 🙌', disable_web_page_preview: true }); } catch (e) {}
    }
    return res.status(200).json({ ok: true });
  }

  const chatId = String(msg.chat.id);

  if (msg.text && /^\/start\b/.test(String(msg.text).trim())) {
    try {
      await tg('sendMessage', { chat_id: chatId, text: WELCOME, disable_web_page_preview: true });
      const st = await loadChat(chatId);
      await saveChat(chatId, {
        tgUserId: (msg.from && msg.from.id) || '', username: (msg.from && msg.from.username) || '',
        firstName: (msg.from && msg.from.first_name) || '', createdAt: st.createdAt || Date.now(),
        lastAt: Date.now(), history: []
      });
    } catch (e) {}
    return res.status(200).json({ ok: true });
  }

  if (!msg.text) {
    try { await say(chatId, 'أنا بقرأ النص بس دلوقتي — اكتب سؤالك في رسالة وأنا أساعدك 🙏'); } catch (e) {}
    return res.status(200).json({ ok: true });
  }

  try {
    await handleText(chatId, msg);
  } catch (e) {
    try { await say(chatId, 'حصلت مشكلة — جرب تاني بعد شوية.'); } catch (x) {}
    try { await dbPush('errors', { kind: 'support-bot', msg: String((e && e.message) || e).slice(0, 300), at: Date.now() }); } catch (x) {}
  }
  return res.status(200).json({ ok: true });
}

/* ============================ Entry ============================ */
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  const action = String((req.query && req.query.action) || '');
  const mode = String((req.query && req.query.mode) || '');

  /* ---- فحص الحالة ---- */
  if (req.method === 'GET' && mode === 'ping') {
    return res.status(200).json({
      ok: !!token() && !!webhookSecret() && !!serviceAccount(),
      botToken: !!token(),
      webhookSecret: !!webhookSecret(),
      firebaseServiceAccount: !!serviceAccount(),
      site: SITE,
      kbVersion: KB_VERSION
    });
  }

  /* ---- ضبط الويبهوك: POST + المفتاح في هيدر + مرة واحدة لكل مفتاح ---- */
  if (req.method === 'POST' && action === 'setup') {
    const key = String(process.env.SUPPORT_SETUP_KEY || '').trim();
    if (!key) return res.status(400).json({ ok: false, error: 'SUPPORT_SETUP_KEY مش متظبط' });
    const given = String(req.headers['x-support-setup-key'] || '').trim();
    if (!given || given !== key) return res.status(403).json({ ok: false, error: 'المفتاح غلط' });
    if (!token()) return res.status(400).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN مش متظبط' });
    if (!webhookSecret()) return res.status(400).json({ ok: false, error: 'TELEGRAM_WEBHOOK_SECRET مش متظبط — البوت مش هيتفتح من غيره' });
    if (!serviceAccount()) return res.status(400).json({ ok: false, error: 'YSR_SA_JSON مش متظبط' });

    const base = siteBase();
    if (!base) return res.status(400).json({ ok: false, error: 'SUPPORT_SITE_URL مش متظبط — مينفعش نحدد عنوان الويبهوك من غير إعداد ثابت' });
    if (!/^https:\/\//i.test(base)) return res.status(400).json({ ok: false, error: 'عنوان المنصة لازم يبدأ بـ https' });

    const keyHash = crypto.createHash('sha256').update(key).digest('hex').slice(0, 16);
    let prior = null;
    try { prior = await dbGet('telegramSupport/setup'); } catch (e) { prior = null; }
    if (prior && prior.keyHash === keyHash) {
      return res.status(409).json({ ok: false, error: 'الضبط اتستخدم قبل كده — غيّر SUPPORT_SETUP_KEY لو محتاج تعيده' });
    }

    const url = `${base}/api/telegram`;
    try {
      const hook = await tg('setWebhook', {
        url,
        allowed_updates: ['message', 'edited_message'],
        drop_pending_updates: true,
        secret_token: webhookSecret()
      });
      try {
        await tg('setMyCommands', {
          commands: [
            { command: 'start', description: 'بدء المحادثة مع دعم منظم' },
            { command: 'help', description: 'إيه اللي أقدر أساعدك فيه' },
            { command: 'link', description: 'ربط حسابك في المنصة' },
            { command: 'status', description: 'حالة حسابك واشتراكك' },
            { command: 'reset', description: 'مسح المحادثة' }
          ]
        });
      } catch (e) {}
      try { await dbSet('telegramSupport/setup', { at: Date.now(), keyHash, url }); } catch (e) {}
      return res.status(200).json({ ok: true, webhook: hook, url });
    } catch (e) {
      return res.status(502).json({ ok: false, error: String((e && e.message) || e) });
    }
  }

  /* ---- رد المشرف من لوحة الإدارة ---- */
  if (req.method === 'POST' && action === 'reply') {
    try { return await handleReply(req, res); }
    catch (e) { return res.status(500).json({ ok: false, error: String((e && e.message) || e) }); }
  }

  /* ---- توليد كود ربط تليجرام من المنصة (الطالب مسجل دخول) ---- */
  if (req.method === 'POST' && action === 'linkcode') {
    try { return await handleLinkCode(req, res); }
    catch (e) { return res.status(500).json({ ok: false, error: String((e && e.message) || e) }); }
  }

  /* ---- ويبهوك تليجرام: مقفول بالكامل لو السر مش متظبط ---- */
  if (req.method !== 'POST') return res.status(405).json({ ok: false, error: 'method not allowed' });

  const expected = webhookSecret();
  if (!expected) return res.status(503).json({ ok: false, error: 'TELEGRAM_WEBHOOK_SECRET مش متظبط — الويبهوك مقفول' });
  const got = String(req.headers['x-telegram-bot-api-secret-token'] || '');
  if (got !== expected) return res.status(401).json({ ok: false, error: 'secret mismatch' });
  if (!token()) return res.status(503).json({ ok: false, error: 'TELEGRAM_BOT_TOKEN مش متظبط' });
  if (!serviceAccount()) return res.status(503).json({ ok: false, error: 'YSR_SA_JSON مش متظبط' });

  let update = req.body;
  if (typeof update === 'string') { try { update = JSON.parse(update); } catch (e) { update = null; } }
  if (!update || typeof update !== 'object') return res.status(400).json({ ok: false, error: 'bad body' });

  try { return await handleUpdate(update, res); }
  catch (e) {
    try { await dbPush('errors', { kind: 'support-bot', msg: 'webhook ' + String((e && e.message) || e).slice(0, 250), at: Date.now() }); } catch (x) {}
    return res.status(200).json({ ok: true });
  }
}

export const config = { maxDuration: 30 };
