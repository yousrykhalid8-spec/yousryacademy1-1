/* =====================================================================
   منظم — لوحة الإدارة / طلبات المساعدة (بوت تليجرام)
   بيقرا: supportRequests
   بيرد عن طريق: POST /api/telegram?action=reply  (Bearer ID token)
   ===================================================================== */

import {
  $, $$, esc, fmtDate, ago, toast, icon,
  watchPath, currentUser, initial
} from "./app.js";

const S = { reqs: {}, filter: "open", q: "", openId: null };

const STATUS = {
  open: { t: "مستني رد", c: "wait" },
  answered: { t: "اترد عليه", c: "ok" }
};

function rows() {
  const list = Object.keys(S.reqs || {}).map((k) => Object.assign({ id: k }, S.reqs[k] || {}));
  list.sort((a, b) => {
    const sa = a.status === "answered" ? 1 : 0;
    const sb = b.status === "answered" ? 1 : 0;
    if (sa !== sb) return sa - sb;
    return (Number(b.lastStudentAt || b.createdAt) || 0) - (Number(a.lastStudentAt || a.createdAt) || 0);
  });
  return list;
}

function threadOf(r) {
  const th = r.thread || {};
  return Object.keys(th).map((k) => Object.assign({ key: k }, th[k] || {}))
    .sort((a, b) => (Number(a.at) || 0) - (Number(b.at) || 0));
}

export function mountSupport() {
  const box = $("#list");
  if (box) box.innerHTML = '<div class="empty">' + icon("pulse", 28) + '<b>بنجيب الطلبات…</b></div>';

  const chips = $("#chips");
  if (chips) {
    chips.innerHTML = '<button class="chip on" data-f="open">مستني رد <b id="cOpen">0</b></button>' +
      '<button class="chip" data-f="answered">اترد عليه <b id="cDone">0</b></button>' +
      '<button class="chip" data-f="all">الكل <b id="cAll">0</b></button>';
    $$("[data-f]", chips).forEach((b) => {
      b.onclick = () => {
        S.filter = b.dataset.f;
        $$("[data-f]", chips).forEach((x) => x.classList.toggle("on", x === b));
        paint();
      };
    });
  }

  const s = $("#searchInput");
  if (s) s.oninput = () => { S.q = s.value; paint(); };
  const rf = $("#refreshBtn");
  if (rf) rf.onclick = () => location.reload();

  addSetupButton();

  if (!mountSupport._w) {
    mountSupport._w = 1;
    watchPath("supportRequests", (v) => { S.reqs = v || {}; paint(); });
  }
  paint();
}

function addSetupButton() {
  const top = document.querySelector(".topbar");
  if (!top || document.getElementById("tgSetupBtn")) return;
  const b = document.createElement("button");
  b.id = "tgSetupBtn";
  b.className = "btn sm";
  b.textContent = "⚙️ ضبط البوت";
  b.title = "ضبط ويبهوك تليجرام (مرة واحدة)";
  b.onclick = openSetup;
  top.appendChild(b);
}

function openSetup() {
  const drawer = $("#drawer"), scrim = $("#scrim");
  if (!drawer) return;
  $("#drawerHead").innerHTML =
    '<div class="av brand">' + icon("gear", 18) + '</div>' +
    '<div class="id"><b>ضبط بوت تليجرام</b><span>مرة واحدة — بيسجّل الويبهوك وأوامر البوت</span></div>' +
    '<button class="icon-btn" id="drClose2">' + icon("x", 16) + '</button>';
  $("#drawerBody").innerHTML =
    '<div class="field2"><label>مفتاح الضبط (SUPPORT_SETUP_KEY)</label>' +
      '<input class="input ltr" id="setupKey" type="password" autocomplete="off" placeholder="••••••••">' +
      '<div class="hint">المفتاح اللي حطيته في متغيرات Vercel. مبيتبعتش في اللينك — بيتبعت في هيدر الطلب، وبيتستخدم مرة واحدة.</div>' +
    '</div>' +
    '<p class="form-msg" id="setupMsg"></p>';
  $("#drawerFoot").innerHTML = '<button class="btn primary" id="setupGo" style="flex:1">اضبط الويبهوك</button>';
  const close = () => { scrim.classList.remove("on"); drawer.classList.remove("on"); };
  scrim.onclick = close;
  $("#drClose2").onclick = close;
  $("#setupGo").onclick = async () => {
    const key = String(($("#setupKey") || {}).value || "").trim();
    const msg = $("#setupMsg");
    const btn = $("#setupGo");
    if (!key) { if (msg) { msg.className = "form-msg bad"; msg.textContent = "اكتب المفتاح الأول."; } return; }
    if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنضبط…'; }
    try {
      const r = await fetch("/api/telegram?action=setup", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-support-setup-key": key },
        body: "{}"
      });
      const j = await r.json().catch(() => null);
      if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || ("فشل الضبط (" + r.status + ")"));
      if (msg) { msg.className = "form-msg ok"; msg.textContent = "تم ✅ الويبهوك اتضبط على " + (j.url || "") + ""; }
      if (btn) { btn.disabled = false; btn.textContent = "تم الضبط"; }
      toast("البوت جاهز — جرّب /start على تليجرام", "ok");
    } catch (e) {
      if (msg) { msg.className = "form-msg bad"; msg.textContent = "مش قادر أضبط: " + String((e && e.message) || e); }
      if (btn) { btn.disabled = false; btn.textContent = "اضبط الويبهوك"; }
    }
  };
  scrim.classList.add("on");
  drawer.classList.add("on");
}

function paint() {
  const all = rows();
  const open = all.filter((r) => r.status !== "answered");
  const done = all.filter((r) => r.status === "answered");

  const cOpen = $("#cOpen"); if (cOpen) cOpen.textContent = open.length;
  const cDone = $("#cDone"); if (cDone) cDone.textContent = done.length;
  const cAll = $("#cAll"); if (cAll) cAll.textContent = all.length;

  const today = done.filter((r) => Number(r.answeredAt) > Date.now() - 86400000).length;
  const st = $("#stats");
  if (st) st.innerHTML =
    '<div class="stat accent"><div class="lbl"><span class="dot"></span> مستني رد</div><div class="val num">' + open.length + '</div></div>' +
    '<div class="stat"><div class="lbl">' + icon("check", 13) + ' اترد عليه النهاردة</div><div class="val num">' + today + '</div></div>' +
    '<div class="stat"><div class="lbl">إجمالي الطلبات</div><div class="val num">' + all.length + '</div></div>' +
    '<div class="stat"><div class="lbl">' + icon("clock", 13) + ' أقدم طلب مفتوح</div><div class="val num" style="font-size:15px">' +
      (open.length ? esc(ago(open[open.length - 1].createdAt)) : '—') + '</div></div>';

  let list = all;
  if (S.filter === "open") list = open;
  else if (S.filter === "answered") list = done;

  const q = S.q.trim().toLowerCase();
  if (q) {
    list = list.filter((r) => ((r.name || "") + " " + (r.tgUsername || "") + " " + (r.question || "") + " " + (r.grade || "")).toLowerCase().includes(q));
  }

  const cnt = $("#count"); if (cnt) cnt.textContent = list.length + " طلب";
  const box = $("#list");
  if (!box) return;

  if (!list.length) {
    box.innerHTML = '<div class="empty">' + icon("check", 28) + '<b>مفيش طلبات هنا</b><span>لما البوت ميلاقيش إجابة، الطلب بيظهر هنا</span></div>';
    return;
  }

  box.innerHTML = list.map((r) => {
    const stt = STATUS[r.status] || STATUS.open;
    const who = r.name || r.tgName || (r.tgUsername ? "@" + r.tgUsername : "طالب");
    const meta = [r.grade, r.tgUsername ? "@" + r.tgUsername : ""].filter(Boolean).join(" · ");
    const th = threadOf(r).length;
    const qPrev = String(r.question || "").replace(/\s+/g, " ").trim();
    return '<div class="row" data-open="' + esc(r.id) + '">' +
      '<div class="who"><div class="av brand">' + esc(initial(who)) + '</div>' +
      '<div class="nm"><b>' + esc(who) + '</b>' +
      '<span>' + esc(meta || "تليجرام") + ' · ' + esc(ago(r.createdAt)) + '</span>' +
      '<span style="direction:rtl;text-align:right;color:#9d948e;font-size:11.5px;max-width:520px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-top:2px">' + esc(qPrev || "—") + '</span></div></div>' +
      '<div class="meta">' +
      (th > 1 ? '<span class="pill wait">' + th + ' رسالة</span>' : '') +
      '<span class="pill ' + stt.c + '">' + stt.t + '</span>' +
      '<button class="btn sm" data-open="' + esc(r.id) + '">' + (r.status === "answered" ? "شوف / رد تاني" : "رد") + '</button>' +
      '</div></div>';
  }).join("");

  $$("[data-open]", box).forEach((b) => {
    b.onclick = (e) => { e.stopPropagation(); openRequest(b.dataset.open); };
  });
}

function openRequest(id) {
  const r = Object.assign({ id }, S.reqs[id] || {});
  S.openId = id;
  const drawer = $("#drawer"), scrim = $("#scrim");
  if (!drawer) return;

  const who = r.name || r.tgName || (r.tgUsername ? "@" + r.tgUsername : "طالب");
  $("#drawerHead").innerHTML =
    '<div class="av brand">' + esc(initial(who)) + '</div>' +
    '<div class="id"><b>' + esc(who) + '</b><span>' + esc([r.grade, r.tgUsername ? "@" + r.tgUsername : "", "chat " + (r.chatId || "—")].filter(Boolean).join(" · ")) + '</span></div>' +
    '<button class="icon-btn" id="drClose">' + icon("x", 16) + '</button>';

  const th = threadOf(r);
  const bubbles = th.map((m) => {
    const admin = m.role === "admin";
    return '<div style="margin:10px 0;padding:10px 12px;border-radius:12px;background:' + (admin ? "rgba(255,176,32,.10)" : "rgba(255,255,255,.04)") + ';border:1px solid ' + (admin ? "rgba(255,176,32,.35)" : "#2a2626") + '">' +
      '<div style="font-size:11px;color:#8a817b;margin-bottom:4px">' + (admin ? "المستر يسري" : "الطالب") + ' · ' + esc(fmtDate(m.at)) + '</div>' +
      '<div style="font-size:13px;line-height:1.9;white-space:pre-wrap">' + esc(m.text || "") + '</div></div>';
  }).join("");

  $("#drawerBody").innerHTML =
    '<div class="field2"><label>السؤال</label>' +
      '<div style="padding:12px;border-radius:12px;background:#1b1919;border:1px solid #2a2626;font-size:13px;line-height:1.9;white-space:pre-wrap">' + esc(r.question || "—") + '</div>' +
      '<div class="hint">' + esc(fmtDate(r.createdAt)) + ' · ' + esc(ago(r.createdAt)) + '</div>' +
    '</div>' +
    (th.length ? '<div class="field2"><label>المحادثة</label>' + bubbles + '</div>' : '') +
    (r.status === "answered" && r.reply ? '<div class="field2"><label>آخر رد</label><div style="font-size:12.5px;line-height:1.9;color:#b7afa9">' + esc(r.reply) + '</div></div>' : '') +
    '<div class="field2"><label>الرد (هيوصل للطالب على تليجرام)</label>' +
      '<textarea class="input" id="repText" rows="5" placeholder="اكتب الرد هنا…" style="height:auto;padding:10px;line-height:1.9"></textarea>' +
      '<div class="hint">الرد بيتبعت للطالب على تليجرام باسم «المستر يسري» — مش بيظهر فيه اسمك ولا إيميلك.</div>' +
    '</div>' +
    '<p class="form-msg" id="repMsg"></p>';

  $("#drawerFoot").innerHTML = '<button class="btn primary" id="repSend" style="flex:1">ابعت الرد</button>';

  const close = () => { scrim.classList.remove("on"); drawer.classList.remove("on"); S.openId = null; };
  scrim.onclick = close;
  $("#drClose").onclick = close;

  $("#repSend").onclick = () => sendReply(r.id);

  scrim.classList.add("on"); drawer.classList.add("on");
  setTimeout(() => { const t = $("#repText"); if (t) t.focus(); }, 80);
}

async function sendReply(id) {
  const btn = $("#repSend"), msg = $("#repMsg");
  const text = String(($("#repText") || {}).value || "").trim();
  if (!text) { if (msg) { msg.className = "form-msg bad"; msg.textContent = "اكتب الرد الأول."; } return; }
  const u = currentUser();
  if (!u) { if (msg) { msg.className = "form-msg bad"; msg.textContent = "الجلسة قفلت — سجّل دخول تاني."; } return; }
  if (btn) { btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنبعت…'; }
  if (msg) { msg.className = "form-msg"; msg.textContent = ""; }
  try {
    const idToken = await u.getIdToken();
    const r = await fetch("/api/telegram?action=reply", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + idToken },
      body: JSON.stringify({ id, text })
    });
    const j = await r.json().catch(() => null);
    if (!r.ok || !j || !j.ok) throw new Error((j && j.error) || ("فشل الإرسال (" + r.status + ")"));
    toast("الرد اتبعت للطالب على تليجرام", "ok");
    const scrim = $("#scrim"), drawer = $("#drawer");
    if (scrim) scrim.classList.remove("on");
    if (drawer) drawer.classList.remove("on");
    S.openId = null;
  } catch (e) {
    if (msg) { msg.className = "form-msg bad"; msg.textContent = "مش قادر أبعت: " + String((e && e.message) || e); }
    if (btn) { btn.disabled = false; btn.textContent = "ابعت الرد"; }
  }
}
