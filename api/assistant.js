'use strict';

import crypto from 'node:crypto';

const PROJECT = 'yousrychat';
const DB = `https://${PROJECT}-default-rtdb.firebaseio.com`;
const SCOPES = 'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email';
let cachedDbToken = { token: '', exp: 0 };
const ALLOWED_MODELS = new Set(['gemini-3-flash-preview', 'gemini-3.5-flash-lite']);
const MAX_BODY_CHARS = 4000000;
const RATE_WINDOW_MS = 60000;
const RATE_MAX = 30;
const hits = new Map();

function serviceAccount() {
  const raw = String(process.env.YSR_SA_JSON || '').trim();
  if (!raw) return null;
  try { return JSON.parse(raw); } catch (e) { return null; }
}
function b64url(value) { return Buffer.from(value).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); }
async function databaseAccessToken() {
  const now = Math.floor(Date.now() / 1000);
  if (cachedDbToken.token && cachedDbToken.exp - 60 > now) return cachedDbToken.token;
  const sa = serviceAccount();
  if (!sa || !sa.client_email || !sa.private_key) throw new Error('service account unavailable');
  const header = b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = b64url(JSON.stringify({ iss: sa.client_email, scope: SCOPES, aud: 'https://oauth2.googleapis.com/token', iat: now, exp: now + 3600 }));
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(header + '.' + claim);
  const signature = b64url(signer.sign(sa.private_key));
  const response = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: 'grant_type=urn:ietf:params:oauth:grant-type:jwt-bearer&assertion=' + header + '.' + claim + '.' + signature
  });
  const data = await response.json().catch(() => ({}));
  if (!data.access_token) throw new Error('service account token unavailable');
  cachedDbToken = { token: data.access_token, exp: now + (Number(data.expires_in) || 3600) };
  return cachedDbToken.token;
}
async function dbGet(path) {
  const token = await databaseAccessToken();
  const response = await fetch(`${DB}/${path}.json?access_token=${encodeURIComponent(token)}`);
  if (!response.ok) throw new Error('database read unavailable (' + response.status + ')');
  return response.json();
}
async function getModelKey() {
  const envKey = String(process.env.GEMINI_API_KEY || '').trim();
  if (envKey) return envKey;
  const value = await dbGet('settings/assistantKey');
  return typeof value === 'string' ? value.trim() : '';
}
async function getModelKeyStatus() {
  if (String(process.env.GEMINI_API_KEY || '').trim()) return { configured: true, source: 'environment' };
  try {
    const value = await dbGet('settings/assistantKey');
    return { configured: typeof value === 'string' && !!value.trim(), source: typeof value === 'string' && value.trim() ? 'service-account' : 'database-empty' };
  } catch (e) {
    return { configured: false, source: 'service-account-read-failed', reason: String((e && e.message) || 'read failed').slice(0, 80) };
  }
}
function internalCall(req) {
  const key = String(process.env.SUPPORT_INTERNAL_KEY || '').trim();
  if (!key) return false;
  return String(req.headers['x-ysr-internal'] || '').trim() === key;
}
function rateLimited(req) {
  const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'unknown').split(',')[0].trim();
  const now = Date.now();
  const prior = hits.get(ip) || [];
  const recent = prior.filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) return true;
  recent.push(now);
  hits.set(ip, recent);
  return false;
}
function modelError(status) {
  if (status === 429) return 'الحد المسموح خلص، استنى شوية وجرب';
  if (status === 403) return 'الموديل مش متاح للمفتاح الحالي';
  if (status === 404) return 'الموديل مش موجود بالاسم ده';
  if (status === 400) return 'الطلب للموديل غير صالح';
  return 'سيرفر الموديل واقع دلوقتي';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'GET' && String((req.query && req.query.mode) || '') === 'ping') {
    const status = await getModelKeyStatus();
    return res.status(200).json({ ok: true, ...status });
  }
  if (req.method !== 'POST') return res.status(405).json({ error: { message: 'Method not allowed' } });
  if (!internalCall(req) && rateLimited(req)) return res.status(429).json({ error: { message: 'استنى شوية وجرب تاني' } });
  const model = String((req.query && req.query.model) || 'gemini-3-flash-preview');
  if (!ALLOWED_MODELS.has(model)) return res.status(400).json({ error: { message: 'اسم الموديل غير مسموح' } });
  let body = req.body;
  if (typeof body === 'string') { try { body = JSON.parse(body); } catch (e) { body = null; } }
  if (!body || typeof body !== 'object' || !Array.isArray(body.contents)) return res.status(400).json({ error: { message: 'طلب غير صالح' } });
  let size = 0;
  try { size = JSON.stringify(body).length; } catch (e) { return res.status(400).json({ error: { message: 'طلب غير صالح' } }); }
  if (size > MAX_BODY_CHARS) return res.status(413).json({ error: { message: 'الطلب كبير جدًا' } });
  let key = '';
  try { key = await getModelKey(); } catch (e) { return res.status(503).json({ error: { message: 'المساعد مش جاهز دلوقتي' } }); }
  if (!key) return res.status(503).json({ error: { message: 'المساعد مش جاهز دلوقتي' } });
  try {
    const upstream = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(key)}`, {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
    });
    if (!upstream.ok) return res.status(upstream.status).json({ error: { message: modelError(upstream.status) } });
    const data = await upstream.json().catch(() => null);
    if (!data || typeof data !== 'object') return res.status(502).json({ error: { message: 'رد الموديل مش صالح' } });
    return res.status(200).json(data);
  } catch (e) {
    return res.status(502).json({ error: { message: 'سيرفر المساعد مش قادر يوصل للموديل' } });
  }
}
