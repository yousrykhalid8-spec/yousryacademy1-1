/* =====================================================================
   منظم — دالة الإرسال (Vercel serverless)
   - POST /api/push  { room, msgId }  → إشعار فوري لرسالة جديدة في الغرفة
   - GET  /api/push?mode=tick         → التذكيرات المجدولة + الإشعار العام
   - GET  /api/push?mode=ping         → فحص إن الدالة شغالة
   المفتاح المطلوب: متغير بيئة اسمه YSR_SA_JSON فيه ملف Service Account من فايربيز.
   ===================================================================== */
import crypto from 'node:crypto';
import { generateVapidKeys, sendWebPush } from './_webpush.js';

const PROJECT = 'yousrychat';
const DB = `https://${PROJECT}-default-rtdb.firebaseio.com`;
const SITE = 'https://yousryacademy1-1.vercel.app/';
const ICON = SITE + 'icon-192.png';
const TZ = 'Africa/Cairo';
const VAPID_PATH = 'yousry_push/vapid';
const VAPID_SUBJECT = SITE;
const REMINDER_TEXT = 'الباشمهندس يسري بيقولك ذاكر';
const HEALTH_PATH = 'settings/platform/pushHealth';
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

async function dbAtomicUpdate(path, at, update) {
    const url = `${DB}/${path}.json?access_token=${encodeURIComponent(at)}`;
    for (let attempt = 0; attempt < 6; attempt++) {
        const currentRes = await fetch(url, { headers: { 'X-Firebase-ETag': 'true' } });
        if (!currentRes.ok) return { ok: false };
        const etag = currentRes.headers.get('ETag') || currentRes.headers.get('etag') || 'null_etag';
        const current = await currentRes.json().catch(() => null);
        const next = update(current);
        if (next === null) return { ok: true, skipped: true };
        const writeRes = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'if-match': etag },
            body: JSON.stringify(next)
        });
        if (writeRes.status === 412) continue;
        if (!writeRes.ok) return { ok: false };
        return { ok: true, value: next };
    }
    return { ok: false };
}

function isUnregisteredFcmResponse(status, body) {
    if (status !== 404 && status !== 410) return false;
    const text = String(body || '');
    try {
        const root = JSON.parse(text);
        const error = (root && root.error) || {};
        if (String(error.status || '').toUpperCase() === 'UNREGISTERED') return true;
        const details = Array.isArray(error.details) ? error.details : [];
        if (details.some((item) => String((item && item.errorCode) || '').toUpperCase() === 'UNREGISTERED')) return true;
    } catch (e) {}
    return /\b(?:UNREGISTERED|NOTREGISTERED|NOT_REGISTERED)\b/i.test(text);
}

async function removeUnregisteredPushToken(uid, tk, at) {
    if (!uid || !tk || !tk.key || !tk.token) return false;
    const path = `users/${uid}/pushTokens/${tk.key}`;
    const url = `${DB}/${path}.json?access_token=${encodeURIComponent(at)}`;
    try {
        const currentRes = await fetch(url, { headers: { 'X-Firebase-ETag': 'true' } });
        if (!currentRes.ok) return false;
        const etag = currentRes.headers.get('ETag') || currentRes.headers.get('etag');
        if (!etag) return false;
        const current = await currentRes.json().catch(() => null);
        if (!current || current.token !== tk.token) return false;
        const deleteRes = await fetch(url, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json', 'if-match': etag },
            body: 'null'
        });
        return deleteRes.ok;
    } catch (e) { return false; }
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
    return {
        ok: false,
        status: r.status,
        err: t.slice(0, 160),
        dead: isUnregisteredFcmResponse(r.status, t)
    };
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

/* اشتراكات الويب القياسية (VAPID) */
function subsOf(user) {
    const out = [];
    const s = (user && user.pushSubs) || {};
    for (const k of Object.keys(s)) {
        const v = s[k] || {};
        if (v && typeof v.endpoint === 'string' && v.endpoint.length > 20 && typeof v.p256dh === 'string' && typeof v.auth === 'string') {
            out.push({ key: k, endpoint: v.endpoint, p256dh: v.p256dh, auth: v.auth, room: v.room || '', device: v.device || k });
        }
    }
    return out;
}

let vapidCache = { keys: null, at: 0 };
async function vapidKeys(at) {
    const now = Date.now();
    if (vapidCache.keys && now - vapidCache.at < 6 * 3600 * 1000) return vapidCache.keys;
    let keys = null;
    try { keys = await dbGet(VAPID_PATH, at); } catch (e) { keys = null; }
    if (!keys || !keys.publicKey || !keys.privateKey) {
        keys = generateVapidKeys();
        try { await dbPut(VAPID_PATH, { publicKey: keys.publicKey, privateKey: keys.privateKey, createdAt: Date.now() }, at); } catch (e) {}
    }
    vapidCache = { keys, at: now };
    return keys;
}

/* إرسال لكل أجهزة حساب: اشتراكات الويب (VAPID) + توكنات فايربيز القديمة */
async function pushToUser(uid, user, title, text, at, opts) {
    const o = opts || {};
    let sent = 0, failed = 0;
    const deadSubs = [];
    const subs = subsOf(user);
    if (subs.length) {
        const keys = await vapidKeys(at);
        const payload = {
            title: String(title || 'منظم'),
            body: String(text || ''),
            icon: ICON,
            badge: ICON,
            url: o.url || SITE,
            tag: o.tag || ('ysr-' + Date.now())
        };
        for (const sub of subs) {
            const r = await sendWebPush(sub, keys, payload, { subject: VAPID_SUBJECT, ttl: o.ttl || 86400, urgency: o.urgency || 'high' });
            if (r.ok) sent++;
            else {
                failed++;
                if (r.dead) deadSubs.push(sub.key);
                if (!o.quiet) {
                    try { await dbPatch(HEALTH_PATH + '/lastError', { at: Date.now(), uid, device: sub.device, status: Number(r.status) || 0, err: String(r.err || '').slice(0, 140) }, at); } catch (e) {}
                }
            }
        }
        for (const k of deadSubs) { try { await dbPut(`users/${uid}/pushSubs/${k}`, null, at); } catch (e) {} }
    }
    const subDevices = new Set(subs.map((x) => x.device).filter(Boolean));
    for (const tk of tokensOf(user)) {
        // نفس الجهاز عنده اشتراك ويب جديد؟ بلاش نبعتله مرتين
        if (tk.device && subDevices.has(tk.device)) continue;
        const r = await sendPush(tk.token, title, text, at);
        if (r.ok) sent++;
        else {
            failed++;
            if (r.dead) await removeUnregisteredPushToken(uid, tk, at);
        }
    }
    return { sent, failed };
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

async function chatMetadataEvent(body, at) {
    const room = String(body.room || '').trim();
    const msgId = String(body.msgId || '').trim();
    if (!room || room.length > 80 || /[.#$\[\]\/\u0000-\u001f]/.test(room) || !/^[A-Za-z0-9_-]{1,128}$/.test(msgId)) return { ok: false, error: 'message' };
    const identity = await whoIs(body.idToken);
    if (!identity) return { ok: false, error: 'auth' };
    const msg = await dbGet(`yousry_rooms/${room}/messages/${msgId}`, at);
    if (!msg || String(msg.accountUid || '') !== identity.uid) return { ok: false, error: 'message-owner' };
    const sentAt = Number(msg.timestamp) || 0;
    if (!sentAt || Math.abs(Date.now() - sentAt) > 5 * 60 * 1000) return { ok: false, error: 'not-new' };
    const user = await dbGet('users/' + identity.uid, at);
    const ownerUid = String((await dbGet('settings/platform/ownerUid', at)) || '');
    if (!user || (user.status !== 'approved' && identity.uid !== ownerUid && user.isAdmin !== true)) return { ok: false, error: 'account' };
    const key = crypto.createHash('sha256').update(room + '|' + msgId).digest('hex').slice(0, 32);
    await dbPut('settings/platform/chatMetadata/' + key, {
        sender: alertText(user.name || 'طالب', 80),
        room: alertText(room, 80),
        at: sentAt
    }, at);
    try {
        const logs = (await dbGet('settings/platform/chatMetadata', at)) || {};
        const ids = Object.keys(logs);
        if (ids.length > 1000) {
            ids.sort((a, b) => (Number(logs[a] && logs[a].at) || 0) - (Number(logs[b] && logs[b].at) || 0));
            for (const old of ids.slice(0, ids.length - 1000)) await dbPut('settings/platform/chatMetadata/' + old, null, at);
        }
    } catch (e) {}
    return { ok: true };
}

/* ---------- إشعار رسالة جديدة ---------- */
async function chatPush(body, at) {
    const room = String(body.room || '').trim();
    const msgId = String(body.msgId || '').trim();
    if (!room || !msgId) return { ok: false, error: 'room/msgId مطلوبين' };

    const msg = await dbGet(`yousry_rooms/${room}/messages/${msgId}`, at);
    if (!msg) return { ok: false, error: 'الرسالة مش موجودة' };
    if (msg.pushedAt) return { ok: true, skipped: 'already' };
    if (msg.accountUid && body.idToken) {
        try {
            const identity = await whoIs(body.idToken);
            if (identity && identity.uid === String(msg.accountUid)) {
                const user = await dbGet('users/' + identity.uid, at);
                if (user && !user.isAdmin) await notifySlackEvent({ uid: identity.uid, kind: 'room', who: user.name || 'طالب', what: `أرسل رسالة في غرفة ${alertText(room, 40)}`, at: Number(msg.timestamp) || Date.now() }, at);
            }
        } catch (e) {}
    }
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
    const account = users[String(body.uid || '')] || {};
    const adminDevs = await adminDeviceSet(users, at);
    const name = String(account.name || 'طالب جديد').slice(0, 60);
    const email = String(account.email || '').slice(0, 80);
    const title = 'منظم — حساب جديد مستني موافقة';
    const text = `${name} سجّل حساب جديد${email ? ' — ' + email : ''}. افتح لوحة الإدارة ووافق عليه.`;
    let sent = 0, failed = 0;
    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        if (!(adminDevs.has(uid) || u.isAdmin === true)) continue;
        if (body.uid && body.uid === uid) continue;
        const r = await pushToUser(uid, u, title, text, at, { tag: 'ysr-new-account' });
        sent += r.sent; failed += r.failed;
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
    if (msg.accountUid && body.idToken) {
        try {
            const identity = await whoIs(body.idToken);
            if (identity && identity.uid === String(msg.accountUid)) {
                const user = await dbGet('users/' + identity.uid, at);
                if (user && !user.isAdmin) await notifySlackEvent({ uid: identity.uid, kind: 'room', who: user.name || 'طالب', what: `أرسل رسالة تنتظر الموافقة في غرفة ${alertText(room, 40)}`, at: Number(msg.timestamp) || Date.now() }, at);
            }
        } catch (e) {}
    }
    await dbPatch(`yousry_rooms/${room}/pending/${msgId}`, { reviewPushedAt: Date.now() }, at);
    const users = (await dbGet('users', at)) || {};
    const adminDevs = await adminDeviceSet(users, at);
    const title = 'رسالة طالب مستنية موافقتك 💬';
    const text = `${msg.sender || 'طالب'}: ${summaryOf(msg)}`;
    let sent = 0, failed = 0;
    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        if (!(adminDevs.has(uid) || u.isAdmin === true)) continue;
        const r = await pushToUser(uid, u, title, text, at, { tag: 'ysr-review' });
        sent += r.sent; failed += r.failed;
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

const ACTIVITY_EVENTS = {
    login: { kind: 'login', label: 'دخل المنصة' },
    course: { kind: 'course', label: 'فتح كورس' },
    lesson: { kind: 'lesson', label: 'فتح محاضرة' },
    exam: { kind: 'exam', label: 'سلّم امتحان' },
    redeem: { kind: 'course', label: 'طلب تفعيل كورس' }
};

async function activityEvent(body, at) {
    const type = String(body.type || '');
    const spec = ACTIVITY_EVENTS[type];
    const uid = String(body.uid || '').trim();
    if (!spec || !uid || uid.length > 128) return { ok: false, error: 'event' };
    const identity = await whoIs(body.idToken);
    if (!identity || identity.uid !== uid) return { ok: false, error: 'auth' };
    const user = await dbGet('users/' + uid, at);
    const ownerUid = String((await dbGet('settings/platform/ownerUid', at)) || '');
    if (!user || user.status !== 'approved' || user.isAdmin || uid === ownerUid) return { ok: true, skipped: 'not-student' };
    const extra = alertText(body.detail || '', 90);
    const what = extra ? `${spec.label}: ${extra}` : spec.label;
    const sent = await notifySlackEvent({ uid, kind: spec.kind, who: user.name || 'طالب', what, at: Number(body.at) || Date.now() }, at);
    return { ok: true, sent, skipped: sent ? undefined : 'dedupe-or-limit' };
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

/* ---------- نشر أي رسائل لسه معلقة في طابور الموافقة ---------- */
async function chatFlushEvent(body, at) {
    const me = await whoIs(body.idToken);
    if (!me) return { ok: false, error: 'login' };
    if (!(await isAdminUid(me.uid, at))) return { ok: false, error: 'admin' };
    const rooms = (await dbGet('yousry_rooms', at)) || {};
    let moved = 0, roomCount = 0;
    for (const room of Object.keys(rooms)) {
        const pend = (rooms[room] || {}).pending;
        if (!pend || typeof pend !== 'object') continue;
        const ids = Object.keys(pend);
        if (!ids.length) continue;
        roomCount++;
        for (const id of ids) {
            const m = Object.assign({}, pend[id] || {});
            delete m.pending;
            m.approvedAt = Date.now();
            m.approvedBy = 'auto-flush';
            try {
                await dbPut('yousry_rooms/' + room + '/messages/' + id, m, at);
                await dbPut('yousry_rooms/' + room + '/pending/' + id, null, at);
                moved++;
            } catch (e) {}
        }
    }
    return { ok: true, moved, rooms: roomCount };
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

    let actor = 'زائر';
    if (/^[A-Za-z0-9_-]{1,128}$/.test(uid)) {
        try {
            const user = await dbGet('users/' + uid, at);
            if (user && user.name) actor = user.name;
        } catch (e) {}
    }
    const pageName = alertText(page || 'غير محددة', 40);
    const detail = `${KIND_AR[kind] || alertText(kind, 30)} في شاشة ${pageName}: ${alertText(msg, 180)}${count > 1 ? ` (تكرر ${count} مرة)` : ''}`;
    const notified = await notifySlackEvent({ uid: uid || dev || 'unknown', kind: 'error', who: actor, what: detail, at: at0, fingerprint: key }, at);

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

    return { ok: true, count, notified };
}

async function signupEvent(body, at) {
    const uid = String(body.uid || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid)) return { ok: false, error: 'uid' };
    const identity = await whoIs(body.idToken);
    if (!identity || identity.uid !== uid) return { ok: false, error: 'auth' };
    const user = await dbGet('users/' + uid, at);
    if (!user || user.status !== 'pending') return { ok: false, error: 'not-pending' };
    const sent = await notifySlackEvent({
        uid, kind: 'signup', who: user.name || 'طالب جديد',
        what: `طلب حساب جديد${user.email ? ' — ' + alertText(user.email, 90) : ''}${user.grade ? ' — ' + alertText(user.grade, 50) : ''}`,
        at: Number(user.createdAt) || Date.now()
    }, at);
    const pushResult = await newAccountNotify({ uid }, at);
    return { ok: true, sent, push: pushResult };
}

async function createRecoveryRequest(body, at) {
    const email = String(body.email || '').trim().toLowerCase();
    if (email.length > 254 || !/^[^@\s]{1,120}@[^@\s]{1,120}\.[^@\s]{1,64}$/.test(email)) return { ok: false, error: 'email' };
    const note = String(body.note || '').trim().slice(0, 240);
    const id = 'rr_' + Date.now().toString(36) + '_' + crypto.randomBytes(6).toString('hex');
    const now = Date.now();
    await dbPut('recoveryRequests/' + id, {
        contact: email, note, status: 'pending', via: 'reset-email', ts: now,
        createdAt: new Date(now).toISOString()
    }, at);
    let notification = false;
    try { notification = (await recoveryRequestEvent({ requestId: id }, at)).sent === true; } catch (e) {}
    return { ok: true, requestId: id, notification };
}

async function finishRecoveryRequest(body, at) {
    const id = String(body.requestId || '').trim();
    const status = String(body.status || '');
    if (!/^rr_[A-Za-z0-9_-]{1,100}$/.test(id) || !['sent', 'failed'].includes(status)) return { ok: false, error: 'request' };
    const rec = await dbGet('recoveryRequests/' + id, at);
    if (!rec || rec.via !== 'reset-email') return { ok: false, error: 'request' };
    await dbPatch('recoveryRequests/' + id, { status: status === 'sent' ? 'done' : 'failed', doneAt: Date.now(), via: status === 'sent' ? 'reset-link' : 'reset-failed' }, at);
    return { ok: true };
}

async function recoveryRequestEvent(body, at) {
    const id = String(body.requestId || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return { ok: false, error: 'request' };
    const rec = await dbGet('recoveryRequests/' + id, at);
    if (!rec || rec.via !== 'reset-email' || !rec.contact || Math.abs(Date.now() - (Number(rec.ts) || 0)) > 30 * 60 * 1000) return { ok: false, error: 'request' };
    const fingerprint = crypto.createHash('sha256').update(String(rec.contact || '')).digest('hex').slice(0, 24);
    const sent = await notifySlackEvent({ uid: 'recovery-' + fingerprint, kind: 'recovery', who: 'طالب', what: 'طلب استعادة كلمة السر', at: Number(rec.ts) || Date.now() }, at);
    return { ok: true, sent };
}

async function supportRequestEvent(body, at) {
    const id = String(body.requestId || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(id)) return { ok: false, error: 'request' };
    const rec = await dbGet('supportRequests/' + id, at);
    if (!rec || rec.source !== 'telegram' || rec.status !== 'open' || !Number(rec.createdAt)) return { ok: false, error: 'request' };
    if (Date.now() - Number(rec.createdAt) > 30 * 60 * 1000) return { ok: true, skipped: 'old' };
    const actor = String(rec.uid || rec.tgUserId || rec.chatId || id);
    const who = rec.name || (rec.tgUsername ? '@' + rec.tgUsername : rec.tgName) || 'طالب على تليجرام';
    const sent = await notifySlackEvent({ uid: actor, kind: 'support', who, what: 'طلب مساعدة جديد على تليجرام', at: Number(rec.createdAt) }, at);
    return { ok: true, sent };
}

/* ---------- التذكيرات المجدولة + الإشعار العام ---------- */
async function tick(at) {
    const now = cairoNow();
    const users = (await dbGet('users', at)) || {};
    const settings = (await dbGet('settings/platform', at)) || {};
    const queue = settings.pushQueue || {};
    let sent = 0, failed = 0, totalTokens = 0, totalSubs = 0;

    async function push(uid, tk, title, text) {
        const r = await sendPush(tk.token, title, text, at);
        if (r.ok) sent++;
        else {
            failed++;
            if (r.dead) await removeUnregisteredPushToken(uid, tk, at);
        }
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
            if (!users[uid]) continue;
            const r = await pushToUser(uid, users[uid], title, body, at, { tag: 'ysr-announce' });
            sent += r.sent; failed += r.failed;
        }
        await dbPatch(`settings/platform/pushQueue/${id}`, { sentAt: Date.now() }, at);
    }

    for (const uid of Object.keys(users)) {
        const u = users[uid] || {};
        const toks = tokensOf(u);
        const subs = subsOf(u);
        totalTokens += toks.length; totalSubs += subs.length;
        if (!toks.length && !subs.length) continue;

        /* تذكير المذاكرة: مرة واحدة في اليوم. لو الكرون اتأخر بنبعته برضه (متأخر) لحد ٦ ساعات،
           وبعد كده بنسيبه عشان مايبقاش إزعاج في نص الليل. */
        const rem = u.reminder || {};
        if (rem.enabled !== false && u.pushReminderSent !== now.date) {
            const target = toMin(rem.time || '18:00');
            const late = now.min - target;
            if (target >= 0 && late >= 0 && late <= 360) {
                const remText = String(settings.reminderText || '').trim() || REMINDER_TEXT;
                const r = await pushToUser(uid, u, String(settings.name || 'منظم'), remText, at, { tag: 'ysr-reminder', ttl: 3600 });
                sent += r.sent; failed += r.failed;
                if (r.sent) await dbPatch(`users/${uid}`, { pushReminderSent: now.date }, at);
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
                const r = await pushToUser(uid, u, 'فاضل ربع ساعة ⏰', `درس «${String(lesson.n || '').slice(0, 80)}» هيبدأ ${lesson.t}. يلا استعد 💪`, at, { tag: 'ysr-lesson', ttl: 1800 });
                sent += r.sent; failed += r.failed;
                if (r.sent) await dbPatch(`users/${uid}`, { pushLessonLast: key }, at);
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

    const out = { ok: true, date: now.date, time: now.hm, users: Object.keys(users).length, tokens: totalTokens, subs: totalSubs, sent, failed, expired };
    try { await dbPut(HEALTH_PATH + '/last', Object.assign({ at: Date.now(), source: 'tick' }, out), at); } catch (e) {}
    return out;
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

function alertText(value, max) {
    let text = String(value || '').replace(/[\r\n\t]+/g, ' ').replace(/\s+/g, ' ').trim();
    text = text.replace(/(?:password|passwd|passcode|كلمة\s*السر|كلمه\s*السر|باسورد)\s*[:=]?\s*\S+/gi, '[بيانات محجوبة]');
    text = text.replace(/Bearer\s+\S+/gi, 'Bearer [محجوب]');
    text = text.replace(/AIza[0-9A-Za-z_-]{20,}/g, '[مفتاح محجوب]');
    text = text.replace(/[<>]/g, '').replace(/@(everyone|here)\b/gi, '＠$1').replace(/[*_~`]/g, '');
    return text.slice(0, max || 180);
}

function cairoTime(ts) {
    try { return new Intl.DateTimeFormat('ar-EG', { timeZone: TZ, dateStyle: 'short', timeStyle: 'short' }).format(new Date(Number(ts) || Date.now())); }
    catch (e) { return new Date(Number(ts) || Date.now()).toISOString(); }
}

const ALERT_PAGES = {
    signup: 'accounts.html', login: 'activity.html', course: 'courses.html', lesson: 'courses.html',
    room: '', exam: 'reports.html', recovery: 'recovery.html', support: 'support.html', error: 'errors.html'
};

function alertLink(kind) {
    const page = ALERT_PAGES[kind];
    return page ? `<${SITE}admin/${page}|فتح اللوحة>` : '';
}

async function claimSlackSlot(uid, kind, fingerprint, at) {
    const now = Date.now();
    const dedupeKey = crypto.createHash('sha256').update([uid || 'unknown', kind || 'event', fingerprint || ''].join('|')).digest('hex').slice(0, 24);
    const hourKey = new Date(now).toISOString().slice(0, 13);
    const minuteKey = new Date(now).toISOString().slice(0, 16);
    const result = await dbAtomicUpdate('settings/platform/slackNoticeState', at, (current) => {
        const state = current && typeof current === 'object' ? current : {};
        const seen = state.seen && typeof state.seen === 'object' ? state.seen : {};
        Object.keys(seen).forEach((k) => { if (now - (Number(seen[k]) || 0) > 10 * 60 * 1000) delete seen[k]; });
        if (Number(seen[dedupeKey]) && now - Number(seen[dedupeKey]) < 3 * 60 * 1000) return null;
        const hourCount = state.hourKey === hourKey ? Number(state.hourCount) || 0 : 0;
        const minuteCount = state.minuteKey === minuteKey ? Number(state.minuteCount) || 0 : 0;
        if (hourCount >= 60 || minuteCount >= 5) return null;
        seen[dedupeKey] = now;
        return { hourKey, hourCount: hourCount + 1, minuteKey, minuteCount: minuteCount + 1, seen };
    });
    return !!(result && result.ok && !result.skipped);
}

const ALERT_WHY = {
    signup: 'مراجعة طلب تسجيل جديد',
    login: 'متابعة دخول المستخدم',
    course: 'تسجيل نشاط أو طلب تفعيل كورس',
    lesson: 'متابعة فتح الدروس',
    exam: 'تسجيل محاولة امتحان',
    room: 'متابعة نشاط غرفة الدردشة',
    recovery: 'متابعة طلب استعادة الحساب',
    support: 'توجيه طلب مساعدة للمراجعة',
    error: 'رصد مشكلة تقنية لمراجعتها',
    test: 'فحص إعدادات التنبيه'
};

async function notifySlackEvent({ uid, kind, who, what, why, at, fingerprint }, access) {
    if (!String(process.env.SLACK_WEBHOOK_URL || '').trim()) return false;
    const safeKind = String(kind || 'error');
    const sentAt = Number(at) || Date.now();
    const allowed = await claimSlackSlot(uid, safeKind, fingerprint || '', access);
    if (!allowed) return false;
    const actor = alertText(who || 'زائر', 80) || 'زائر';
    const detail = alertText(what || '', 220) || 'نشاط جديد';
    const reason = alertText(why || ALERT_WHY[safeKind] || 'تسجيل حدث للنظام', 120);
    const link = alertLink(safeKind);
    return slack('نشاط جديد على منظم', [`من: ${actor} — ماذا: ${detail} — لماذا: ${reason} — الوقت: ${cairoTime(sentAt)}${link ? ' — ' + link : ''}`]);
}

function isSameSiteRequest(req) {
    const raw = String((req.headers && req.headers.origin) || '').trim();
    if (!raw) return false;
    try {
        const u = new URL(raw);
        return ['yousryacademy1-1.vercel.app', 'localhost', '127.0.0.1'].includes(u.hostname) && (u.protocol === 'https:' || u.hostname !== 'yousryacademy1-1.vercel.app');
    } catch (e) { return false; }
}

/* ---------- إعلان فوري لكل الطلبة (من غير انتظار الكرون) ---------- */
async function announceNow(body, at) {
    const identity = await whoIs(body.idToken);
    if (!identity || !(await isAdminUid(identity.uid, at))) return { ok: false, error: 'auth' };
    const users = (await dbGet('users', at)) || {};
    const key = String(body.key || '').trim();
    let title = String(body.title || '').slice(0, 120);
    let text = String(body.body || '').slice(0, 400);
    let targets = [];
    if (key) {
        if (!/^[A-Za-z0-9_-]{1,80}$/.test(key)) return { ok: false, error: 'key' };
        const item = await dbGet('settings/platform/pushQueue/' + key, at);
        if (!item) return { ok: false, error: 'not-found' };
        if (item.sentAt) return { ok: true, skipped: 'already' };
        title = String(item.title || 'منظم').slice(0, 120);
        text = String(item.body || '').slice(0, 400);
        const only = String(item.uid || '').trim();
        targets = only ? (users[only] ? [only] : []) : Object.keys(users);
    } else {
        const list = Array.isArray(body.uids) ? body.uids.slice(0, 500) : [];
        targets = list.filter((u) => typeof u === 'string' && /^[A-Za-z0-9_-]{1,128}$/.test(u) && users[u]);
    }
    if (!text) return { ok: false, error: 'empty' };
    let sent = 0, failed = 0;
    for (const uid of targets) {
        const r = await pushToUser(uid, users[uid], title, text, at, { tag: 'ysr-announce' });
        sent += r.sent; failed += r.failed;
    }
    if (key) await dbPatch('settings/platform/pushQueue/' + key, { sentAt: Date.now(), sent, failed, by: 'server' }, at);
    return { ok: true, sent, failed, targets: targets.length };
}

/* ---------- إشعار الطالب بقبول أو رفض أو إيقاف حسابه ---------- */
async function accountStatus(body, at) {
    const uid = String(body.uid || '').trim();
    const status = String(body.status || '').trim();
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(uid) || !['approved', 'rejected', 'blocked'].includes(status)) return { ok: false, error: 'input' };
    const identity = await whoIs(body.idToken);
    if (!identity || !(await isAdminUid(identity.uid, at))) return { ok: false, error: 'auth' };
    let user = {};
    try { user = (await dbGet('users/' + uid, at)) || {}; } catch (e) { user = {}; }
    if (!user || !Object.keys(user).length) user = body.snapshot || {};
    const name = String(user.name || '').slice(0, 60);
    const map = {
        approved: ['أهلاً بيك في منظم 🎉', (name ? name + '، ' : '') + 'حسابك اتفعّل. افتح المنصة وابدأ من مكتبك الدراسي 🚀'],
        rejected: ['طلب حسابك', 'طلبك مااتقبلش. كلّم الباشمهندس يسري لو في حاجة.'],
        blocked: ['حسابك متوقف', 'الحساب اتوقف مؤقتًا. كلّم الباشمهندس يسري.']
    };
    const m = map[status];
    const r = await pushToUser(uid, user, m[0], m[1], at, { tag: 'ysr-account', ttl: 86400 });
    return { ok: true, status, sent: r.sent, failed: r.failed };
}

/* ---------- اختبار الإشعارات على أجهزة صاحب الحساب ---------- */
async function pushTest(body, at) {
    const identity = await whoIs(body.idToken);
    if (!identity) return { ok: false, error: 'auth' };
    let user = {};
    try { user = (await dbGet('users/' + identity.uid, at)) || {}; } catch (e) { user = {}; }
    const subs = subsOf(user).length, toks = tokensOf(user).length;
    const r = await pushToUser(identity.uid, user, 'منظم', 'إشعار تجريبي — الإشعارات شغالة ✅', at, { tag: 'ysr-test', ttl: 600 });
    return { ok: true, subs, tokens: toks, sent: r.sent, failed: r.failed };
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
        const mode = String((req.query && req.query.mode) || '').toLowerCase();
        const sa = serviceAccount();
        const sameSite = isSameSiteRequest(req);
        const ip = String((req.headers && (req.headers['x-forwarded-for'] || req.headers['x-real-ip'])) || '').split(',')[0].trim();

        if (req.method === 'GET' && mode === 'ping') {
            return res.status(200).json({ ok: true, hasKey: !!sa, project: PROJECT });
        }
        if (!sa) {
            return res.status(200).json({ ok: false, error: 'مفيش مفتاح YSR_SA_JSON في إعدادات فيرسل' });
        }
        const at = await accessToken(sa);

        if (req.method === 'GET' && mode === 'vapid') {
            const keys = await vapidKeys(at);
            return res.status(200).json({ ok: true, key: keys.publicKey });
        }
        if (req.method === 'GET' && mode === 'health') {
            let health = null;
            try { health = await dbGet(HEALTH_PATH, at); } catch (e) {}
            return res.status(200).json({ ok: true, health });
        }

        if (req.method === 'GET' && mode === 'tick') {
            const out = await tick(at);
            return res.status(200).json(out);
        }
        if (req.method === 'POST') {
            let body = req.body;
            if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
            body = body || {};
            if (body.event === 'chat-metadata') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await chatMetadataEvent(body, at));
            }
            if (body.event === 'chat-flush') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await chatFlushEvent(body, at));
            }
            if (body.event === 'error') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await errorReport(body, at));
            }
            if (body.event === 'activity') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await activityEvent(body, at));
            }
            if (body.event === 'slack-test') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                const sent = await notifySlackEvent({ uid: 'owner-test', kind: 'test', who: 'منصة منظم', what: 'اختبار ربط تنبيهات Slack', at: Date.now(), fingerprint: 'single-test' }, at);
                return res.status(200).json({ ok: true, sent });
            }
            if (body.event === 'announce') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                return res.status(200).json(await announceNow(body, at));
            }
            if (body.event === 'account-status') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                return res.status(200).json(await accountStatus(body, at));
            }
            if (body.event === 'push-test') return res.status(200).json(await pushTest(body, at));
            if (body.event === 'notice') return res.status(200).json({ ok: false, error: 'unsupported' });
            if (body.event === 'errors-list') return res.status(200).json(await errorsList(body, at));
            if (body.event === 'errors-clear') return res.status(200).json(await errorsClear(body, at));
            if (body.event === 'new-account') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await signupEvent(body, at));
            }
            if (body.event === 'recovery-create') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await createRecoveryRequest(body, at));
            }
            if (body.event === 'recovery-finish') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await finishRecoveryRequest(body, at));
            }
            if (body.event === 'recovery-request') {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
                return res.status(200).json(await recoveryRequestEvent(body, at));
            }
            if (body.event === 'support-request') return res.status(200).json(await supportRequestEvent(body, at));
            if (body.review) {
                if (!sameSite) return res.status(200).json({ ok: false, error: 'origin' });
                if (ip && rateLimited(ip)) return res.status(200).json({ ok: false, error: 'too many' });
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
