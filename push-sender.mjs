/* =====================================================================
   منصة يسري — مرسل الإشعارات
   يشتغل من GitHub Actions كل 5 دقايق، ويبعت:
     1) تذكير المذاكرة اليومي لكل طالب في الوقت اللي اختاره
     2) تنبيه قبل الدرس بربع ساعة (من جدول الطالب الأسبوعي)
     3) أي إشعار عام كتبه المشرف من لوحة المنصة
   محتاج سر واحد في جيت هاب: YSR_SA_JSON (ملف Service Account من فايربيز)
   ===================================================================== */
import crypto from 'node:crypto';

const SA_RAW = process.env.YSR_SA_JSON || '';
if (!SA_RAW.trim()) {
    console.log('SKIP: مفيش YSR_SA_JSON — ضيف السر في جيت هاب الأول.');
    process.exit(0);
}
let SA;
try { SA = JSON.parse(SA_RAW); } catch (e) {
    console.log('SKIP: YSR_SA_JSON مش JSON صالح.');
    process.exit(0);
}

const PROJECT = SA.project_id || 'yousrychat';
const DB = `https://${PROJECT}-default-rtdb.firebaseio.com`;
const SITE = 'https://yousryacademy1-1.vercel.app/';
const ICON = SITE + 'icon-192.png';
const TZ = 'Africa/Cairo';
const SCOPES = [
    'https://www.googleapis.com/auth/firebase.messaging',
    'https://www.googleapis.com/auth/firebase.database',
    'https://www.googleapis.com/auth/userinfo.email'
].join(' ');

const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

async function accessToken() {
    const now = Math.floor(Date.now() / 1000);
    const head = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claim = b64url(JSON.stringify({
        iss: SA.client_email, scope: SCOPES,
        aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600
    }));
    const signer = crypto.createSign('RSA-SHA256');
    signer.update(head + '.' + claim);
    const sig = b64url(signer.sign(SA.private_key));
    const res = await fetch('https://oauth2.googleapis.com/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + head + '.' + claim + '.' + sig
    });
    const j = await res.json().catch(() => ({}));
    if (!j.access_token) throw new Error('token failed: ' + JSON.stringify(j).slice(0, 300));
    return j.access_token;
}

async function dbGet(path, at) {
    const r = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(at)}`);
    if (!r.ok) throw new Error(`db GET ${path} ${r.status}`);
    return r.json();
}
async function dbPut(path, val, at) {
    const r = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(at)}`, {
        method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
    });
    if (!r.ok) throw new Error(`db PUT ${path} ${r.status}`);
    return r.json();
}
async function dbPatch(path, val, at) {
    const r = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(at)}`, {
        method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(val)
    });
    if (!r.ok) throw new Error(`db PATCH ${path} ${r.status}`);
    return r.json();
}

async function sendPush(token, title, body, at, url) {
    const payload = {
        message: {
            token,
            notification: { title, body },
            webpush: {
                notification: {
                    title, body,
                    icon: ICON, badge: ICON,
                    dir: 'rtl', lang: 'ar'
                },
                fcm_options: { link: url || SITE }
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
    return { ok: false, status: r.status, err: t.slice(0, 200) };
}

/* الوقت الحالي بتوقيت مصر */
function cairoNow() {
    const parts = new Intl.DateTimeFormat('en-GB', {
        timeZone: TZ, hourCycle: 'h23', weekday: 'short',
        year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
    }).formatToParts(new Date());
    const p = {};
    for (const x of parts) p[x.type] = x.value;
    const wd = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 }[p.weekday];
    const date = `${p.year}-${p.month}-${p.day}`;
    const hm = `${p.hour}:${p.minute}`;
    return { date, hm, wd, min: toMin(hm) };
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
        if (v && typeof v.token === 'string' && v.token.length > 20) out.push({ key: k, token: v.token });
    }
    return out;
}

const main = async () => {
    const at = await accessToken();
    const now = cairoNow();
    const users = (await dbGet('users', at)) || {};
    const settings = (await dbGet('settings/platform', at)) || {};
    const queue = settings.pushQueue || {};

    let sent = 0, failed = 0, dead = [];
    const report = [];

    async function push(uid, deviceKey, token, title, body) {
        const res = await sendPush(token, title, body, at);
        if (res.ok) { sent++; return true; }
        failed++;
        if (res.status === 404 || /UNREGISTERED|INVALID_ARGUMENT/.test(res.err || '')) dead.push({ uid, deviceKey });
        else report.push(`fail ${uid}/${deviceKey}: ${res.status} ${res.err}`);
        return false;
    }

    /* ---------- 1) الإشعار العام من المشرف ---------- */
    for (const id of Object.keys(queue)) {
        const item = queue[id] || {};
        if (!item || item.sentAt) continue;
        const title = String(item.title || 'منصة يسري').slice(0, 120);
        const body = String(item.body || '').slice(0, 400);
        if (!body) { await dbPatch(`settings/platform/pushQueue/${id}`, { sentAt: Date.now() }, at); continue; }
        for (const uid of Object.keys(users)) {
            const toks = tokensOf(users[uid]);
            for (const tk of toks) await push(uid, tk.key, tk.token, title, body);
        }
        await dbPatch(`settings/platform/pushQueue/${id}`, { sentAt: Date.now(), sent: sent }, at);
        console.log(`broadcast ${id} -> ${title}`);
    }

    /* ---------- 2) تذكير المذاكرة + 3) تنبيه الدرس ---------- */
    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        const toks = tokensOf(u);
        if (!toks.length) continue;

        const rem = u.reminder || {};
        if (rem.enabled !== false) {
            const target = toMin(rem.time || '18:00');
            if (target >= 0 && now.min >= target && now.min < target + 30) {
                if (u.pushReminderSent !== now.date) {
                    let ok = false;
                    for (const tk of toks) ok = (await push(uid, tk.key, tk.token, 'منصة يسري', 'الباشمهندس يسري بيقولك: ذاكر النهاردة 💪')) || ok;
                    if (ok) await dbPatch(`users/${uid}`, { pushReminderSent: now.date }, at);
                }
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
                for (const tk of toks) ok = (await push(uid, tk.key, tk.token, 'فاضل ربع ساعة ⏰', `درس «${String(lesson.n || '').slice(0, 80)}» هيبدأ ${lesson.t}. يلا استعد 💪`)) || ok;
                if (ok) await dbPatch(`users/${uid}`, { pushLessonLast: key }, at);
            }
        }
    }

    /* ---------- تنظيف التوكنات الميتة ---------- */
    for (const d of dead) {
        try { await dbPut(`users/${d.uid}/pushTokens/${d.deviceKey}`, null, at); } catch (e) {}
    }

    console.log(`done ${now.date} ${now.hm} | users=${Object.keys(users).length} sent=${sent} failed=${failed} dead=${dead.length}`);
    for (const r of report) console.log(r);
};

main().catch((e) => { console.error('ERROR', e && e.message ? e.message : e); process.exit(1); });
