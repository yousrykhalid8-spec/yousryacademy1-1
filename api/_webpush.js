/* =====================================================================
   منظم — إرسال إشعارات ويب قياسي (Web Push / VAPID)
   RFC 8291 (aes128gcm) + RFC 8292 (VAPID) — بلا أي مكتبات خارجية.
   ===================================================================== */
import crypto from 'node:crypto';

const b64u = (b) => Buffer.from(b).toString('base64url');
const unb64u = (s) => Buffer.from(String(s || ''), 'base64url');

/* مفتاح VAPID جديد: عام (65 بايت) + خاص (32 بايت) بصيغة base64url */
export function generateVapidKeys() {
    const ecdh = crypto.createECDH('prime256v1');
    const pub = ecdh.generateKeys();
    return { publicKey: b64u(pub), privateKey: b64u(ecdh.getPrivateKey()) };
}

function jwk(pub65, d32) {
    const out = {
        kty: 'EC',
        crv: 'P-256',
        x: b64u(pub65.subarray(1, 33)),
        y: b64u(pub65.subarray(33, 65))
    };
    if (d32) out.d = b64u(d32);
    return out;
}

/* ترويسة التصديق: vapid t=<jwt>, k=<public key> */
export function vapidAuthHeader(endpoint, keys, subject) {
    const origin = new URL(endpoint).origin;
    const now = Math.floor(Date.now() / 1000);
    const head = b64u(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
    const claim = b64u(JSON.stringify({ aud: origin, exp: now + 12 * 3600, sub: subject || origin }));
    const input = head + '.' + claim;
    const priv = crypto.createPrivateKey({
        key: jwk(unb64u(keys.publicKey), unb64u(keys.privateKey)),
        format: 'jwk'
    });
    const sig = crypto.sign('sha256', Buffer.from(input), { key: priv, dsaEncoding: 'ieee-p1363' });
    return 'vapid t=' + input + '.' + b64u(sig) + ', k=' + keys.publicKey;
}

/* تشفير الحمولة لمشترك واحد (aes128gcm) */
export function encryptPayload(sub, plaintext) {
    const uaPub = unb64u(sub.p256dh);
    const authSecret = unb64u(sub.auth);
    if (uaPub.length !== 65 || authSecret.length !== 16) throw new Error('bad subscription keys');

    const ecdh = crypto.createECDH('prime256v1');
    const asPub = ecdh.generateKeys();
    const asPriv = crypto.createPrivateKey({ key: jwk(asPub, ecdh.getPrivateKey()), format: 'jwk' });
    const uaPubKey = crypto.createPublicKey({ key: jwk(uaPub), format: 'jwk' });
    const shared = crypto.diffieHellman({ privateKey: asPriv, publicKey: uaPubKey });

    const keyInfo = Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]);
    const ikm = Buffer.from(crypto.hkdfSync('sha256', shared, authSecret, keyInfo, 32));
    const salt = crypto.randomBytes(16);
    const cek = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: aes128gcm\0'), 16));
    const nonce = Buffer.from(crypto.hkdfSync('sha256', ikm, salt, Buffer.from('Content-Encoding: nonce\0'), 12));

    const cipher = crypto.createCipheriv('aes-128-gcm', cek, nonce);
    const padded = Buffer.concat([Buffer.from(String(plaintext), 'utf8'), Buffer.from([2])]);
    const ct = Buffer.concat([cipher.update(padded), cipher.final(), cipher.getAuthTag()]);

    const rs = Buffer.alloc(4);
    rs.writeUInt32BE(4096, 0);
    return Buffer.concat([salt, rs, Buffer.from([uaPub.length]), asPub, ct]);
}

/* إرسال إشعار لمشترك واحد. بيرجع {ok, dead} — dead يعني لازم نشيل الاشتراك. */
export async function sendWebPush(sub, keys, payload, opts) {
    const o = opts || {};
    const endpoint = String(sub.endpoint || '');
    if (!/^https:\/\//.test(endpoint)) return { ok: false, dead: true, err: 'bad endpoint' };
    let body;
    try {
        body = encryptPayload(sub, JSON.stringify(payload));
    } catch (e) {
        return { ok: false, dead: true, err: 'encrypt: ' + String((e && e.message) || e).slice(0, 120) };
    }
    let res;
    try {
        res = await fetch(endpoint, {
            method: 'POST',
            headers: {
                'Authorization': vapidAuthHeader(endpoint, keys, o.subject),
                'Content-Encoding': 'aes128gcm',
                'Content-Type': 'application/octet-stream',
                'TTL': String(o.ttl || 86400),
                'Urgency': o.urgency || 'high'
            },
            body
        });
    } catch (e) {
        return { ok: false, dead: false, err: 'net: ' + String((e && e.message) || e).slice(0, 120) };
    }
    if (res.status === 201 || res.status === 200 || res.status === 202) return { ok: true, status: res.status };
    const text = await res.text().catch(() => '');
    const dead = res.status === 404 || res.status === 410;
    return { ok: false, status: res.status, dead, err: text.slice(0, 160) };
}
