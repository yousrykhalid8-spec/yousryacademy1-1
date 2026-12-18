/* =====================================================================
   منظم — دالة المخزن (Vercel serverless)
   - POST /api/media  { action:'put', key, contentType, idToken } → لينك رفع مؤقت لمخزن R2
   - POST /api/media  { action:'get', key, idToken }              → لينك تشغيل مؤقت (ساعة)
   - GET  /api/media?mode=ping                                    → فحص الإعدادات

   الإعدادات المطلوبة في فيرسل (Environment Variables):
     R2_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET
   + نفس YSR_SA_JSON بتاع دالة الإشعارات (عشان نتأكد إن الطالب متوافق عليه).
   ===================================================================== */
import crypto from 'node:crypto';

const PROJECT = 'yousrychat';
const DB = `https://${PROJECT}-default-rtdb.firebaseio.com`;
const FIREBASE_KEY = process.env.FIREBASE_WEB_API_KEY || 'AIzaSyD375zj4KGittFjn7YEWgnWNScHCJ05zog';
const SCOPES = [
    'https://www.googleapis.com/auth/firebase.database',
    'https://www.googleapis.com/auth/userinfo.email'
].join(' ');

const b64url = (b) => Buffer.from(b).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const hmac = (key, data) => crypto.createHmac('sha256', key).update(data, 'utf8').digest();

function envOk() {
    return !!(process.env.R2_ACCOUNT_ID && process.env.R2_ACCESS_KEY_ID && process.env.R2_SECRET_ACCESS_KEY && process.env.R2_BUCKET);
}

/* ---------- خدمة فايربيس (نفس طريقة دالة الإشعارات) ---------- */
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

/* ---------- التأكد من هوية الطالب عن طريق توكن فايربيس ---------- */
async function whoIs(idToken) {
    if (!idToken || typeof idToken !== 'string') return null;
    const r = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${FIREBASE_KEY}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken })
    });
    const j = await r.json().catch(() => ({}));
    const u = (j && j.users && j.users[0]) || null;
    if (!u || !u.localId) return null;
    return { uid: String(u.localId), email: String(u.email || '') };
}

/* ---------- توقيع رابط R2 (S3 SigV4) ---------- */
function presign(method, key, expires) {
    const account = process.env.R2_ACCOUNT_ID;
    const accessKey = process.env.R2_ACCESS_KEY_ID;
    const secret = process.env.R2_SECRET_ACCESS_KEY;
    const bucket = process.env.R2_BUCKET;
    const host = `${account}.r2.cloudflarestorage.com`;
    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, '');
    const dateStamp = amzDate.slice(0, 8);
    const scope = `${dateStamp}/auto/s3/aws4_request`;
    const canonicalUri = '/' + bucket + '/' + String(key).split('/').map((s) => encodeURIComponent(s)).join('/');
    const params = {
        'X-Amz-Algorithm': 'AWS4-HMAC-SHA256',
        'X-Amz-Credential': `${accessKey}/${scope}`,
        'X-Amz-Date': amzDate,
        'X-Amz-Expires': String(expires),
        'X-Amz-SignedHeaders': 'host'
    };
    const canonicalQuery = Object.keys(params).sort()
        .map((k) => encodeURIComponent(k) + '=' + encodeURIComponent(params[k])).join('&');
    const canonicalRequest = [
        method, canonicalUri, canonicalQuery,
        `host:${host}\n`, 'host', 'UNSIGNED-PAYLOAD'
    ].join('\n');
    const stringToSign = [
        'AWS4-HMAC-SHA256', amzDate, scope,
        crypto.createHash('sha256').update(canonicalRequest, 'utf8').digest('hex')
    ].join('\n');
    let k = hmac('AWS4' + secret, dateStamp);
    k = hmac(k, 'auto');
    k = hmac(k, 's3');
    k = hmac(k, 'aws4_request');
    const signature = Buffer.from(hmac(k, stringToSign)).toString('hex');
    return `https://${host}${canonicalUri}?${canonicalQuery}&X-Amz-Signature=${signature}`;
}

function cleanKey(key) {
    const k = String(key || '').replace(/^\/+/, '').replace(/\.\./g, '').slice(0, 200);
    if (!k || !/^[A-Za-z0-9._\-\/]+$/.test(k)) return '';
    if (k.indexOf('courses/') !== 0) return '';
    return k;
}

export default async function handler(req, res) {
    res.setHeader('Cache-Control', 'no-store');
    try {
        const mode = String((req.query && req.query.mode) || '').toLowerCase();
        if (req.method === 'GET' && mode === 'ping') {
            return res.status(200).json({
                ok: true,
                r2: envOk(),
                bucket: process.env.R2_BUCKET ? 'set' : 'missing',
                account: process.env.R2_ACCOUNT_ID ? 'set' : 'missing',
                key: process.env.R2_ACCESS_KEY_ID ? 'set' : 'missing',
                secret: process.env.R2_SECRET_ACCESS_KEY ? 'set' : 'missing'
            });
        }
        if (req.method !== 'POST') return res.status(200).json({ ok: false, error: 'POST بس' });

        let body = req.body;
        if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = {}; } }
        body = body || {};
        const action = String(body.action || '').toLowerCase();
        const key = cleanKey(body.key);
        if (!action) return res.status(200).json({ ok: false, error: 'action مطلوب' });
        if (!key) return res.status(200).json({ ok: false, error: 'مفتاح الملف مش مظبوط' });
        if (!envOk()) return res.status(200).json({ ok: false, error: 'R2 مش متظبط في فيرسل' });

        const me = await whoIs(body.idToken);
        if (!me) return res.status(200).json({ ok: false, error: 'لازم تسجيل دخول' });

        const sa = serviceAccount();
        if (!sa) return res.status(200).json({ ok: false, error: 'مفيش مفتاح YSR_SA_JSON' });
        const at = await accessToken(sa);

        let mine = null;
        try { mine = await dbGet('users/' + me.uid, at); } catch (e) { mine = null; }
        let owner = '';
        try { const st = await dbGet('settings/platform/ownerUid', at); owner = String(st || ''); } catch (e) {}
        const isAdmin = (owner && owner === me.uid) || !!(mine && mine.isAdmin === true);
        const approved = !!(mine && mine.status === 'approved');

        if (action === 'put') {
            if (!isAdmin) return res.status(200).json({ ok: false, error: 'الرفع لصاحب المنصة بس' });
            const url = presign('PUT', key, 900);
            return res.status(200).json({ ok: true, url, method: 'PUT', expires: 900 });
        }
        if (action === 'get') {
            if (!isAdmin && !approved) return res.status(200).json({ ok: false, error: 'حسابك لسه مش متوافق عليه' });
            const url = presign('GET', key, 3600);
            return res.status(200).json({ ok: true, url, expires: 3600 });
        }
        return res.status(200).json({ ok: false, error: 'action مش معروف' });
    } catch (e) {
        return res.status(200).json({ ok: false, error: String((e && e.message) || e).slice(0, 300) });
    }
}
