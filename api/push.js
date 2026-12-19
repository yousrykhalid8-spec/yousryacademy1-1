/* =====================================================================
   منظم — دالة الإرسال (Vercel serverless)
   - POST /api/push  { room, msgId }  → إشعار فوري لرسالة جديدة في الغرفة
   - GET  /api/push?mode=tick         → التذكيرات المجدولة + الإشعار العام
   - GET  /api/push?mode=ping         → فحص إن الدالة شغالة
   المفتاح المطلوب: متغير بيئة اسمه YSR_SA_JSON فيه ملف Service Account من فايربيز.
   ===================================================================== */
import crypto from 'node:crypto';

const PROJECT = 'yousrychat';
const DB = `https://${PROJECT}-default-rtdb.firebaseio.com`;
const SITE = 'https://yousryacademy1-1.vercel.app/';
const ICON = SITE + 'icon-192.png';
const TZ = 'Africa/Cairo';
const FIREBASE_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyD375zj4KGittFjn7YEWgnWNScHCJ05zog';
const SCOPES = [
    'https://www.googleapis.com/auth/firebase.messaging',
    'https://www.googleapis.com/auth/firebase.database',
    'https://www.googleapis.com/auth/userinfo.email'
].join(' ');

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
        iss: sa.client_email, scope: SCOPES,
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
    if (!j.access_token) throw new Error('token: ' + JSON.stringify(j).slice(0, 200));
    cached = { token: j.access_token, exp: now + (Number(j.expires_in) || 3600) };
    return cached.token;
}

async function dbGet(path, at) {
    const r = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(at)}`);
    if (!r.ok) throw new Error(`db GET ${path} ${r.status}`);
    return r.json();
}
async function dbPatch(path, val, at) {
    const r = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(at)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
    });
    if (!r.ok) throw new Error(`db PATCH ${path} ${r.status}`);
    return r.json();
}
async function dbPut(path, val, at) {
    const r = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(at)}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
    });
    if (!r.ok) throw new Error(`db PUT ${path} ${r.status}`);
    return r.json();
}

async function sendPush(token, title, body, at) {
    // data-only: the service worker always renders it (no duplicate, never swallowed)
    const payload = {
        message: {
            token,
            data: {
                title: String(title || 'منظم'),
                body: String(body || ''),
                icon: ICON,
                url: SITE,
                tag: 'ysr-' + Date.now()
            },
            webpush: {
                headers: { Urgency: 'high', TTL: '600' }
            }
        }
    };
    const r = await fetch(`https://fcm.googleapis.com/v1/projects/${PROJECT}/messages:send`, {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + at, 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
    });
    if (r.ok) return { ok: true };
    const t = await r.text().catch(() => '');
    return { ok: false, status: r.status, err: t.slice(0, 160) };
}

function cairoNow() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TZ, hourCycle: 'h23', weekday: 'short',
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }).formatToParts(new Date());
    const p = {};
    for (const x of parts) p[x.type] = x.value;
    const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
    const hm = `${p.hour}:${p.minute}`;
    return { date: `${p.year}-${p.month}-${p.day}`, hm, wd, min: toMin(hm) };
}
function toMin(hm) {
    const m = String(hm || '').match(/(\d{1,2}):(\d{2})/);
    if (!m) return -1;
    return parseInt(m[1], 10) * 60 + parseInt(m[2], 10);
}

function tokensOf(user) {
    const out = [];
    const t = (user && user.pushTokens) || {};
    for (const k of Object.keys(t)) {
        const v = t[k] || {};
        if (v && typeof v.token === 'string' && v.token.length > 20) out.push({ key: k, token: v.token, room: v.room || '', device: v.device || '' });
    }
    return out;
}

function summaryOf(msg) {
    const text = String((msg && msg.text) || '').replace(/\s+/g, ' ').trim();
    if (text) return text.slice(0, 140);
    if (msg && msg.audioData) return '🎙️ رسالة صوتية';
    if (msg && msg.images && msg.images.length) return '🖼️ صورة';
    if (msg && msg.files && msg.files.length) return '📎 مرفق';
    if (msg && msg.poll) return '📊 تصويت';
    return 'رسالة جديدة';
}

/* ---------- إشعار رسالة جديدة ---------- */
async function chatPush(body, at) {
    const room = String(body.room || '').trim();
    const msgId = String(body.msgId || '').trim();
    if (!room || !msgId) return { ok: false, error: 'room/msgId مطلوبين' };

    const msg = await dbGet(`yousry_rooms/${room}/messages/${msgId}`, at);
    if (!msg) return { ok: false, error: 'الرسالة مش موجودة' };
    if (msg.pushedAt) return { ok: true, skipped: 'already' };
    const ts = Number(msg.timestamp) || 0;
    if (ts && Date.now() - ts > 5 * 60 * 1000) return { ok: true, skipped: 'old' };

    await dbPatch(`yousry_rooms/${room}/messages/${msgId}`, { pushedAt: Date.now() }, at);

    const users = (await dbGet('users', at)) || {};

    // أعضاء الغرفة: اللي حاضرين فيها دلوقتي + أي توكن مسجل على نفس الغرفة
    const memberDevices = new Set();
    try {
        const presence = (await dbGet(`yousry_rooms/${room}/presence`, at)) || {};
        Object.keys(presence).forEach((k) => memberDevices.add(k));
    } catch (e) {}

    const title = `رسالة جديدة في غرفة ${room}`;
    const text = `${msg.sender || 'زميلك'}: ${summaryOf(msg)}`;
    let sent = 0, failed = 0, dead = [], skipped = 0;

    for (const uid of Object.keys(users)) {
        for (const tk of tokensOf(users[uid])) {
            // صاحب الرسالة نفسه مايجيلوش إشعار
            if (tk.device && msg.deviceId && tk.device === msg.deviceId) { skipped++; continue; }
            // لازم يكون عضو في الغرفة دي تحديدًا
            const inRoom = (tk.room && tk.room === room) || (tk.device && memberDevices.has(tk.device));
            if (!inRoom) { skipped++; continue; }
            const r = await sendPush(tk.token, title, text, at);
            if (r.ok) sent++;
            else {
                failed++;
                if (r.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(r.err || '')) dead.push({ uid, key: tk.key });
            }
        }
    }
    for (const d of dead) { try { await dbPut(`users/${d.uid}/pushTokens/${d.key}`, null, at); } catch (e) {} }
    return { ok: true, room, members: memberDevices.size, sent, failed, skipped };
}

/* ---------- أجهزة المدير/المشرفين ---------- */
async function adminDeviceSet(users, at) {
    const promoted = (await dbGet('yousry_promoted_admins', at)) || {};
    const set = new Set(Object.keys(promoted || {}));
    for (const uid of Object.keys(users || {})) {
        const u = users[uid] || {};
        if (u.isAdmin) set.add(uid);
        for (const tk of tokensOf(u)) {
            if (u.isAdmin) set.add(tk.device);
        }
    }
    return set;
}

/* ---------- إشعار المدير بحساب جديد ---------- */
async function newAccountNotify(body, at) {
    const users = (await dbGet('users', at)) || {};
    const adminDevs = await adminDeviceSet(users, at);
    const name = String(body.name || 'طالب جديد').slice(0, 60);
    const email = String(body.email || '').slice(0, 80);
    const title = 'منظم — حساب جديد مستني موافقة';
    const text = `${name} سجّل حساب جديد${email ? ' — ' + email : ''}. افتح لوحة الإدارة ووافق عليه.`;
    let sent = 0, failed = 0;
    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        for (const tk of tokensOf(u)) {
            if (!(adminDevs.has(tk.device) || adminDevs.has(uid) || u.isAdmin)) continue;
            if (body.uid && tk.device === body.uid) continue;
            const r = await sendPush(tk.token, title, text, at);
            if (r.ok) sent++; else failed++;
        }
    }
    return { ok: true, sent, failed };
}

/* ---------- إشعار المدير برسالة طالب مستنية موافقة ---------- */
async function reviewNotify(body, at) {
    const room = String(body.review || '').trim();
    const msgId = String(body.msgId || '').trim();
    if (!room || !msgId) return { ok: false, error: 'review/msgId مطلوبين' };
    const msg = await dbGet(`yousry_rooms/${room}/pending/${msgId}`, at);
    if (!msg) return { ok: false, error: 'الرسالة مش موجودة' };
    if (msg.reviewPushedAt) return { ok: true, skipped: 'already' };
    await dbPatch(`yousry_rooms/${room}/pending/${msgId}`, { reviewPushedAt: Date.now() }, at);
    const users = (await dbGet('users', at)) || {};
    const adminDevs = await adminDeviceSet(users, at);
    const title = 'رسالة طالب مستنية موافقتك 💬';
    const text = `${msg.sender || 'طالب'}: ${summaryOf(msg)}`;
    let sent = 0, failed = 0;
    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        for (const tk of tokensOf(u)) {
            if (!(adminDevs.has(tk.device) || adminDevs.has(uid) || u.isAdmin)) continue;
            const r = await sendPush(tk.token, title, text, at);
            if (r.ok) sent++; else failed++;
        }
    }
    return { ok: true, sent, failed };
}

/* ---------- سجل الأخطاء: قراءة ومسح لصاحب المنصة بس ---------- */
async function whoIs(idToken) {
    if (!idToken || typeof idToken !== 'string') return null;
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
    });
    const j = await r.json().catch(() => ({}));
    const u = (j && j.users && j.users[0]) || null;
    return (u && u.localId) ? { uid: String(u.localId), email: String(u.email || '') } : null;
}
async function isAdminUid(uid, at) {
    try {
        const owner = String((await dbGet('settings/platform/ownerUid', at)) || '');
        if (owner && owner === uid) return true;
        const u = await dbGet('users/' + uid, at);
        return !!(u && u.isAdmin === true);
    } catch (e) { return false; }
}
async function errorsList(body, at) {
    const me = await whoIs(body.idToken);
    if (!me) return { ok: false, error: 'login' };
    if (!(await isAdminUid(me.uid, at))) return { ok: false, error: 'admin' };
    const all = (await dbGet('errors', at)) || {};
    const rows = Object.keys(all).map((k) => Object.assign({ id: k }, all[k] || {}))
        .sort((a, b) => (Number(b.lastAt) || 0) - (Number(a.lastAt) || 0))
        .slice(0, 40);
    return { ok: true, rows };
}
async function errorsClear(body, at) {
    const me = await whoIs(body.idToken);
    if (!me) return { ok: false, error: 'login' };
    if (!(await isAdminUid(me.uid, at))) return { ok: false, error: 'admin' };
    await dbPut('errors', null, at);
    return { ok: true };
}

/* ---------- إشعار صاحب المنصة لما يحصل خطأ ---------- */
const KIND_AR = {
    script: 'خطأ في الصفحة',
    promise: 'خطأ غير متوقع',
    db: 'كتابة في الداتابيز',
    login: 'دخول',
    signup: 'تسجيل حساب',
    upload: 'صورة أو ملف',
    server: 'السيرفر',
    other: 'حاجة تانية'
};

// حد بسيط لكل آي بي (كل نسخة من الدالة عندها الذاكرة دي لوحدها)
const rlHits = new Map();
function rateLimited(ip) {
    const now = Date.now();
    const arr = (rlHits.get(ip) || []).filter((t) => now - t < 60000);
    arr.push(now);
    rlHits.set(ip, arr);
    if (rlHits.size > 500) {
        for (const k of rlHits.keys()) {
            const v = rlHits.get(k) || [];
            if (!v.length || now - v[v.length - 1] > 300000) rlHits.delete(k);
        }
    }
    return arr.length > 60;
}

async function errorReport(body, at) {
    const kind = String(body.kind || 'other').slice(0, 20);
    const msg = String(body.msg || '').replace(/\s+/g, ' ').trim().slice(0, 300);
    if (!msg) return { ok: false, error: 'msg مطلوب' };
    const at0 = Number(body.at) || Date.now();
    if (Math.abs(Date.now() - at0) > 6 * 3600 * 1000) return { ok: true, skipped: 'old' };

    const page = String(body.page || '').slice(0, 20);
    const file = String(body.file || '').slice(0, 120);
    const line = Number(body.line) || 0;
    const dev = String(body.dev || '').slice(0, 40);
    const uid = String(body.uid || '').slice(0, 60);
    const name = String(body.name || '').slice(0, 40);
    const build = String(body.build || '').slice(0, 20);

    const key = crypto.createHash('sha1').update([kind, msg, file, line].join('|')).digest('hex').slice(0, 20);
    const path = `errors/${key}`;
    let cur = {};
    try { cur = (await dbGet(path, at)) || {}; } catch (e) { cur = {}; }
    const count = (Number(cur.count) || 0) + 1;
    await dbPatch(path, {
        kind, msg, page, file, line, dev, uid, name, build, count,
        firstAt: Number(cur.firstAt) || Date.now(),
        lastAt: Date.now()
    }, at);

    // الإشعار: مرة كل دقيقتين بالكتير، عشان الخطأ المتكرر مايغرقش الموبايل
    let pushed = false;
    try {
        const settings = (await dbGet('settings/platform', at)) || {};
        const last = Number(settings.lastErrorPushAt) || 0;
        if (Date.now() - last > 120000) {
            const users = (await dbGet('users', at)) || {};
            const adminDevs = await adminDeviceSet(users, at);
            const title = 'خطأ على المنصة 🐞';
            const text = `${KIND_AR[kind] || kind}: ${msg.slice(0, 120)}${count > 1 ? ` (×${count})` : ''}`;
            for (const u of Object.keys(users)) {
                const usr = users[u] || {};
                for (const tk of tokensOf(usr)) {
                    if (!(adminDevs.has(tk.device) || adminDevs.has(u) || usr.isAdmin)) continue;
                    const r = await sendPush(tk.token, title, text, at);
                    if (r.ok) pushed = true;
                }
            }
            if (pushed) await dbPatch('settings/platform', { lastErrorPushAt: Date.now() }, at);
        }
    } catch (e) {}

    // السجل مايكبرش: نحتفظ بأحدث 120 نوع خطأ
    try {
        const all = (await dbGet('errors', at)) || {};
        const ids = Object.keys(all);
        if (ids.length > 120) {
            ids.sort((a, b) => (Number(all[a].lastAt) || 0) - (Number(all[b].lastAt) || 0));
            for (const old of ids.slice(0, ids.length - 120)) {
                try { await dbPut(`errors/${old}`, null, at); } catch (e) {}
            }
        }
    } catch (e) {}

    return { ok: true, count, pushed };
}

/* ---------- التذكيرات المجدولة + الإشعار العام ---------- */
async function tick(at) {
    const now = cairoNow();
    const users = (await dbGet('users', at)) || {};
    const settings = (await dbGet('settings/platform', at)) || {};
    const queue = settings.pushQueue || {};
    let sent = 0, failed = 0;

    async function push(uid, tk, title, text) {
        const r = await sendPush(tk.token, title, text, at);
        if (r.ok) sent++; else failed++;
        return r.ok;
    }

    for (const id of Object.keys(queue)) {
        const item = queue[id] || {};
        if (!item || item.sentAt) continue;
        // احترم ميعاد الجدولة: ماتبعتش قبل وقته
        if (Number(item.at || 0) > Date.now()) continue;   // لسه مجاش وقته
        if (item.at && (Date.now() - Number(item.at)) > 6 * 3600 * 1000) {
            await dbPatch(`settings/platform/pushQueue/${id}`, { sentAt: Date.now(), skipped: 'stale' }, at);
            continue;
        }
        const title = String(item.title || 'منظم').slice(0, 120);
        const body = String(item.body || '').slice(0, 400);
        if (!body) { await dbPatch(`settings/platform/pushQueue/${id}`, { sentAt: Date.now() }, at); continue; }
        const only = String(item.uid || '').trim();
        const targets = only ? (users[only] ? [only] : []) : Object.keys(users);
        for (const uid of targets) {
            for (const tk of tokensOf(users[uid])) await push(uid, tk, title, body);
        }
        await dbPatch(`settings/platform/pushQueue/${id}`, { sentAt: Date.now() }, at);
    }

    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        const toks = tokensOf(u);
        if (!toks.length) continue;

        const rem = u.reminder || {};
        if (rem.enabled !== false) {
            const target = toMin(rem.time || '18:00');
            if (target >= 0 && now.min >= target && now.min < target + 30 && u.pushReminderSent !== now.date) {
                let ok = false;
                const remText = String(settings.reminderText || '').trim() || 'منظم بيقولك: ذاكر النهاردة 💪';
                for (const tk of toks) ok = (await push(uid, tk, String(settings.name || 'منظم'), remText)) || ok;
                if (ok) await dbPatch(`users/${uid}`, { pushReminderSent: now.date }, at);
            }
        }

        const today = (u.schedule && u.schedule[String(now.wd)]) || [];
        for (const lesson of today) {
            if (!lesson || !lesson.t) continue;
            const m = toMin(lesson.t);
            if (m < 0) continue;
            const key = `${now.date}|${lesson.t}|${lesson.n || ''}`;
            if (u.pushLessonLast === key) continue;
            if (now.min >= m - 15 && now.min < m) {
                let ok = false;
                for (const tk of toks) ok = (await push(uid, tk, 'فاضل ربع ساعة ⏰', `درس «${String(lesson.n || '').slice(0, 80)}» هيبدأ ${lesson.t}. يلا استعد 💪`)) || ok;
                if (ok) await dbPatch(`users/${uid}`, { pushLessonLast: key }, at);
            }
        }
    }
    /* ---------- انتهاء الاشتراكات/الأكواد ---------- */
    let expired = 0;
    try {
        const enr = (await dbGet('yousry_enrollments', at)) || {};
        const devMap = {};
        for (const uid of Object.keys(users)) {
            for (const tk of tokensOf(users[uid])) {
                if (!tk.device) continue;
                (devMap[tk.device] = devMap[tk.device] || []).push({ uid, tk });
            }
        }
        for (const dev of Object.keys(enr)) {
            const courses = enr[dev] || {};
            const targets = devMap[dev] || [];
            if (!targets.length) continue;
            for (const cid of Object.keys(courses)) {
                const e = courses[cid] || {};
                const exp = Number(e.expiresAt) || 0;
                if (!exp || exp > Date.now()) continue;
                if (e.expiryNotifiedAt) continue;
                const cName = String(e.courseTitle || e.name || 'الكورس').slice(0, 80);
                const title = 'اشتراكك خلص ⏳';
                const text = `اشتراكك في كورس «${cName}» خلص. كلّم المشرف لو عايز تجدد 💪`;
                for (const t of targets) {
                    for (const tk of tokensOf(users[t.uid])) {
                        if (tk.device !== dev) continue;
                        await push(t.uid, tk, title, text);
                    }
                }
                try { await dbPatch(`yousry_enrollments/${dev}/${cid}`, { expiryNotifiedAt: Date.now() }, at); } catch (err) {}
                expired++;
            }
        }
    } catch (err) {}

    return { ok: true, date: now.date, time: now.hm, users: Object.keys(users).length, sent, failed, expired };
}

/* ===================== السلاق (Slack) =====================
   أي خطأ أو رسالة مهمة بتوصل هنا وبعدها على قناة #تحديثات.
   المطلوب: متغير بيئة SLACK_WEBHOOK_URL في إعدادات فيرسل (Incoming Webhook).
   لو المتغير مش موجود، الدالة بتكمل شغلها عادي من غير ما تفشل.
   ========================================================== */
function slackText(title, lines) {
    return ['*' + title + '*'].concat((lines || []).filter(Boolean)).join('\n');
}

async function slack(title, lines) {
    const url = String(process.env.SLACK_WEBHOOK_URL || '').trim();
    if (!url) return false;
    try {
        const r = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ text: slackText(title, lines) })
        });
        return !!r.ok;
    } catch (e) { return false; }
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
        const mode = String((req.query && req.query.mode) || '').toLowerCase();
        const sa = serviceAccount();
        const origin = String((req.headers && (req.headers.origin || req.headers.referer)) || '');
        const sameSite = !origin || /yousryacademy1-1\.vercel\.app|localhost|127\.0\.0\.1/.test(origin);
        const ip = String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '').split(',')[0].trim();

        if (req.method === 'GET' && mode === 'ping') {
            return res.status(200).json({ ok: true, hasKey: !!sa, project: PROJECT });
        }
        if (!sa) {
            return res.status(200).json({ ok: false, error: 'مفيش مفتاح YSR_SA_JSON في إعدادات فيرسل' });
        }
        const at = await accessToken(sa);

        if (req.method === 'GET' && mode === 'tick') {
            const out = await tick(at);
            return res.status(200).json(out);
        }
        if (req.method === 'POST') {
            let body = req.body;
            if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
            body = body || {};
            if (body.event === 'error') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                await slack('خطأ في منظم', [
                    'النوع: ' + String(body.kind || 'other').slice(0, 30),
                    'الرسالة: ' + String(body.msg || '').slice(0, 300),
                    body.name ? 'المستخدم: ' + String(body.name).slice(0, 60) : '',
                    body.page ? 'الصفحة: ' + String(body.page).slice(0, 30) : '',
                    body.build ? 'الإصدار: ' + String(body.build).slice(0, 20) : ''
                ]);
                return res.status(200).json(await errorReport(body, at));
            }
            if (body.event === 'notice') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                await slack(String(body.title || 'من منظم').slice(0, 120), String(body.detail || '').split('\n').slice(0, 8).map(function (l) { return String(l).slice(0, 300); }));
                return res.status(200).json({ ok: true });
            }
            if (body.event === 'errors-list') return res.status(200).json(await errorsList(body, at));
            if (body.event === 'errors-clear') return res.status(200).json(await errorsClear(body, at));
            if (body.event === 'new-account') {
                await slack('طلب حساب جديد على منظم', [
                    'الاسم: ' + String(body.name || '').slice(0, 60),
                    'الإيميل: ' + String(body.email || '').slice(0, 80)
                ]);
                return res.status(200).json(await newAccountNotify(body, at));
            }
            if (body.review) {
                await slack('رسالة محتاجة مراجعة في منظم', [
                    String(body.room || '').slice(0, 40) ? 'الغرفة: ' + String(body.room).slice(0, 40) : '',
                    String(body.text || body.preview || '').slice(0, 300)
                ]);
                return res.status(200).json(await reviewNotify(body, at));
            }
            const out = await chatPush(body, at);
            return res.status(200).json(out);
        }
        return res.status(200).json({ ok: true, usage: 'POST {room,msgId} | {event:new-account} | {event:error} | GET ?mode=tick' });
    } catch (e) {
        return res.status(200).json({ ok: false, error: String((e && e.message) || e).slice(0, 300) });
    }
}
