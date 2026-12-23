'use strict';
/* محكمة البيت — إرسال الإشعارات (Vercel serverless + Web Push VAPID)
   POST /api/notify  { idToken, familyId, title, body, url, tag }
   بيتحقق من توكن المستخدم على Firebase، يقرأ أجهزة العيلة، ويبعت لكل الأجهزة ما عدا جهاز اللي عمل الحركة. */

const webpush = require('web-push');

const CFG = {
  apiKey: process.env.FB_API_KEY || 'AIzaSyCaFTpHfsN7pA0gGU4VHZGqzh9jqLnGGZE',
  dbUrl: String(process.env.FB_DB_URL || 'https://mahkama-bait-default-rtdb.europe-west1.firebasedatabase.app').replace(/\/+$/, ''),
  vapidPublic: process.env.VAPID_PUBLIC || 'BGlf-DYaLxqSGVx-aE8SyHGga_nDvg8YBSHbc6i05VE29VARTjVzVHHk5LEaJpnZIrwDwFg-jr8B7BXvpPz3VPE',
  vapidPrivate: process.env.VAPID_PRIVATE || 'N3Q-jnv7MbdZxQ5qtbMiBvYmswU58GvdQUXlbksL_Y0',
  subject: process.env.VAPID_SUBJECT || 'https://mahkama-bait.vercel.app'
};

let inited = false;
function init() {
  if (inited) return;
  webpush.setVapidDetails(CFG.subject, CFG.vapidPublic, CFG.vapidPrivate);
  inited = true;
}

function cleanId(s) { return String(s || '').replace(/[.#$/\[\]\s]/g, '').slice(0, 120); }

async function verifyToken(idToken) {
  const r = await fetch(
    'https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=' + encodeURIComponent(CFG.apiKey),
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ idToken: idToken }) }
  );
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j || !Array.isArray(j.users) || !j.users[0]) return null;
  return j.users[0];
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (req.method === 'OPTIONS') { res.status(204).end(); return; }
  if (req.method !== 'POST') { res.status(405).json({ error: 'method_not_allowed' }); return; }

  try {
    init();
    let body = req.body;
    if (typeof body === 'string') { try { body = JSON.parse(body); } catch (_) { body = {}; } }
    body = body || {};

    const idToken = String(body.idToken || '');
    const familyId = cleanId(body.familyId);
    if (!idToken || !familyId) { res.status(400).json({ error: 'missing_params' }); return; }

    const user = await verifyToken(idToken);
    if (!user || !user.localId) { res.status(401).json({ error: 'bad_token' }); return; }
    const uid = user.localId;

    const subsUrl = CFG.dbUrl + '/families/' + encodeURIComponent(familyId) + '/push.json?auth=' + encodeURIComponent(idToken);
    const rr = await fetch(subsUrl);
    if (!rr.ok) { res.status(403).json({ error: 'no_access', status: rr.status }); return; }
    const subs = (await rr.json()) || {};

    const payload = JSON.stringify({
      title: String(body.title || 'محكمة البيت').slice(0, 120),
      body: String(body.body || '').slice(0, 400),
      url: String(body.url || './').slice(0, 300),
      tag: String(body.tag || ('mk-' + Date.now())).slice(0, 80),
      ts: Date.now()
    });

    let sent = 0, failed = 0, dead = 0;
    const jobs = [];
    Object.keys(subs).forEach((owner) => {
      if (owner === uid) return; /* اللي عمل الحركة مش بيوصله إشعار عن نفسه */
      const bucket = subs[owner] || {};
      Object.keys(bucket).forEach((k) => {
        const sub = bucket[k];
        if (!sub || !sub.endpoint || !sub.keys) return;
        jobs.push(
          webpush.sendNotification({ endpoint: sub.endpoint, keys: sub.keys }, payload, { TTL: 3600, urgency: 'high' })
            .then(() => { sent++; })
            .catch((err) => {
              failed++;
              const sc = err && err.statusCode;
              if (sc === 404 || sc === 410) dead++;
            })
        );
      });
    });

    await Promise.all(jobs);
    res.status(200).json({ sent: sent, failed: failed, dead: dead });
  } catch (e) {
    res.status(500).json({ error: 'server_error', message: String((e && e.message) || e).slice(0, 200) });
  }
};
