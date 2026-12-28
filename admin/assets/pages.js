/* ============================================================
   منظم — لوحة الإدارة / الصفحات الباقية
   devices · activity · codes · announcements · errors · settings
   ============================================================ */

import {
  $, $$, esc, fmtDate, ago, toast, icon, initial,
  readPath, watchPath, writePath, updatePath, onUser, signOutNow,
  pinHash, clearPinOk, currentUser, audit, resetPassword, authError
} from "./app.js";

/* ---------------- shell ---------------- */
const NAV = [
  { grp: "الإدارة" },
  { k: "accounts", t: "الحسابات", href: "accounts.html", i: "users" },
  { k: "devices", t: "الأجهزة", href: "devices.html", i: "device" },
  { k: "activity", t: "مين دخل", href: "activity.html", i: "pulse" },
  { k: "chat", t: "سجل الرسائل الجديدة", href: "chat.html", i: "list" },
  { grp: "المحتوى" },
  { k: "courses", t: "الكورسات والنشر", href: "courses.html", i: "book" },
  { k: "questions", t: "بنك الأسئلة", href: "questions.html", i: "list" },
  { k: "codes", t: "أكواد الاشتراك", href: "codes.html", i: "ticket" },
  { k: "announce", t: "الإعلانات", href: "announcements.html", i: "megaphone" },
  { k: "recovery", t: "طلبات الاسترجاع", href: "recovery.html", i: "lock" },
  { grp: "النظام" },
  { k: "reports", t: "التقارير", href: "reports.html", i: "chart" },
  { k: "audit", t: "سجل العمليات", href: "audit.html", i: "list" },
  { k: "errors", t: "سجل الأخطاء", href: "errors.html", i: "alert" },
  { k: "support", t: "طلبات المساعدة", href: "support.html", i: "pulse" },
  { k: "settings", t: "الإعدادات", href: "settings.html", i: "gear" }
];

export function renderShell(active) {
  const side = $("#side");
  if (!side) return;
  side.innerHTML =
    '<div class="brand"><svg class="mark" viewBox="0 0 56 56" aria-hidden="true"><rect width="56" height="56" rx="15"/>' +
    '<path d="M11 39V19l8 10 8-10v20"/><path d="M34 19h13L34 39h13"/></svg>' +
    '<div class="wordmark"><span class="wm-ar">منظم</span><span class="wm-en">MONAZZEM</span></div></div>' +
    '<nav class="nav">' + NAV.map((n) => n.grp
      ? '<div class="grp">' + n.grp + '</div>'
      : '<a class="nav-item' + (n.k === active ? " on" : "") + '" href="' + n.href + '">' + icon(n.i, 18) + ' ' + n.t + '</a>'
    ).join("") + '</nav>' +
    '<div class="me"><div class="av" id="meAv">م</div>' +
    '<div class="who"><b>صاحب المنصة</b><span id="meMail">—</span></div>' +
    '<button class="icon-btn" id="outBtn" title="خروج" aria-label="خروج">' + icon("logout", 16) + '</button></div>';

  $("#outBtn").onclick = async () => { clearPinOk(); await signOutNow(); location.replace("index.html"); };
  $$("[data-refresh]").forEach((b) => b.onclick = () => location.reload());
  const mb = $("#menuBtn");
  if (mb) mb.onclick = () => {
    side.classList.toggle("on");
    $("#scrim").classList.toggle("on", side.classList.contains("on"));
    $("#scrim").onclick = () => { side.classList.remove("on"); $("#scrim").classList.remove("on"); };
  };
  onUser((u) => {
    if (!u) { location.replace("index.html"); return; }
    const m = $("#meMail"); if (m) m.textContent = u.email || u.uid;
    const a = $("#meAv"); if (a) a.textContent = initial(u.email);
  });
}

const statePill = (t, c) => '<span class="pill ' + c + '">' + t + '</span>';

export async function mountChatMetadata() {
  renderShell("chat");
  const bar = document.querySelector(".toolbar");
  if (bar && !document.getElementById("flushChat")) {
    const b = document.createElement("button");
    b.id = "flushChat";
    b.className = "btn sm";
    b.textContent = "انشر الرسائل المعلقة";
    b.title = "أي رسالة لسه مستنية موافقة بتنزل للغرفة على طول";
    b.onclick = flushPendingChat;
    bar.insertBefore(b, bar.firstChild);
  }
  const box = $("#list");
  const paint = (value) => {
    const rows = Object.keys(value || {}).map((id) => Object.assign({ id }, value[id] || {}))
      .filter((r) => Number(r.at) > 0)
      .sort((a, b) => Number(b.at) - Number(a.at));
    const stats = $("#stats");
    if (stats) stats.innerHTML = '<div class="stat accent"><div class="lbl">رسائل مسجلة من تاريخ النشر</div><div class="val num">' + rows.length + '</div></div>';
    const count = $("#count"); if (count) count.textContent = rows.length + " رسالة";
    if (!box) return;
    if (!rows.length) {
      box.innerHTML = '<div class="empty"><b>لسه مفيش رسائل جديدة مسجلة</b><span>السجل يبدأ من وقت تفعيل الميزة، ومش بيحمّل الرسايل القديمة أو نصوصها.</span></div>';
      return;
    }
    box.innerHTML = rows.slice(0, 500).map((r) =>
      '<div class="row" style="cursor:default"><div class="who"><div class="av">' + icon("list", 16) + '</div>' +
      '<div class="nm"><b>' + esc(r.sender || "طالب") + '</b><span>الغرفة: ' + esc(r.room || "—") + '</span></div></div>' +
      '<div class="meta"><span class="pill soft">' + esc(fmtDate(r.at)) + '</span></div></div>'
    ).join("");
  };
  const value = await readPath("settings/platform/chatMetadata");
  paint(value);
  watchPath("settings/platform/chatMetadata", paint);
}

async function flushPendingChat() {
  const u = currentUser();
  if (!u) { toast("لازم تدخل بحساب صاحب المنصة", "bad"); return; }
  const btn = document.getElementById("flushChat");
  if (btn) { btn.disabled = true; btn.textContent = "بننشر..."; }
  try {
    const idToken = await u.getIdToken();
    const r = await fetch("/api/push", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "chat-flush", idToken })
    });
    const j = await r.json().catch(() => null);
    if (j && j.ok) toast(j.moved ? ("اتنشرت " + j.moved + " رسالة في " + j.rooms + " غرفة") : "مفيش رسائل معلقة", "ok");
    else toast((j && j.error === "admin") ? "الحساب ده مش صاحب المنصة" : "مش قادر أنشر دلوقتي", "bad");
  } catch (e) {
    toast("حصلت مشكلة في الاتصال", "bad");
  }
  if (btn) { btn.disabled = false; btn.textContent = "انشر الرسائل المعلقة"; }
}

/* ============================================================
   الأجهزة
   ============================================================ */
const deviceOnlineNow = (d) => {
  const seen = Number((d || {}).lastSeen) || 0;
  return seen > 0 && Math.abs(Date.now() - seen) < 90000;
};
const DST = { devices: {}, users: {}, q: "", filter: "all" };

export async function mountDevices() {
  renderShell("devices");
  $("#list").innerHTML = '<div class="empty">' + icon("device", 28) + '<b>بنجيب الأجهزة…</b></div>';
  await loadDevices();
  if (!mountDevices._w) {
    mountDevices._w = 1;
    watchPath("yousry_platform_devices", (v) => { DST.devices = v || {}; paintDevices(); });
    watchPath("users", (v) => { DST.users = v || {}; paintDevices(); });
    mountDevices._timer = setInterval(paintDevices, 30000);
  }
  const s = $("#searchInput");
  if (s) s.oninput = () => { DST.q = s.value; paintDevices(); };
  $$("[data-df]").forEach((b) => b.onclick = () => {
    DST.filter = b.dataset.df;
    $$("[data-df]").forEach((x) => x.classList.toggle("on", x === b));
    paintDevices();
  });
}

async function loadDevices() {
  const [devices, users] = await Promise.all([readPath("yousry_platform_devices"), readPath("users")]);
  DST.devices = devices || {}; DST.users = users || {};
  paintDevices();
}

function deviceAccount(d) {
  d = d || {};
  const users = DST.users || {};
  const candidateId = String(d.accountUid || d.uid || d.id || '').trim();
  const byId = candidateId ? users[candidateId] : null;
  if (d.accountUid || byId) {
    return { status: 'linked', uid: String(d.accountUid || candidateId), user: byId || null, email: String(d.accountEmail || (byId && byId.email) || '') };
  }
  const name = String(d.studentName || '').trim().toLowerCase();
  if (name) {
    const matches = Object.entries(users).filter(([, u]) => u && String(u.name || '').trim().toLowerCase() === name);
    if (matches.length === 1) {
      return { status: 'linked', uid: matches[0][0], user: matches[0][1], email: String(d.accountEmail || matches[0][1].email || '') };
    }
    if (matches.length > 1) return { status: 'unknown', uid: '', user: null, email: '' };
  }
  return { status: 'none', uid: '', user: null, email: '' };
}

function deviceOwnerName(d) {
  if (d && d.studentName) return d.studentName;
  const account = deviceAccount(d);
  if (account.user && account.user.name) return account.user.name;
  return account.status === 'none' ? 'جهاز من غير حساب' : 'حساب غير محسوم';
}

function paintDevices() {
  const list = Object.keys(DST.devices || {}).map((k) => Object.assign({ id: k }, DST.devices[k] || {}));
  const online = list.filter((d) => deviceOnlineNow(d)).length;
  const admins = list.filter((d) => d.isAdminDevice).length;

  const st = $("#stats");
  if (st) st.innerHTML =
    '<div class="stat accent"><div class="lbl"><span class="dot"></span> داخلين دلوقتي</div><div class="val num">' + online + '<small>جهاز</small></div></div>' +
    '<div class="stat"><div class="lbl">' + icon("device", 13) + ' كل الأجهزة</div><div class="val num">' + list.length + '</div></div>' +
    '<div class="stat"><div class="lbl">أجهزة إشراف</div><div class="val num">' + admins + '</div></div>' +
    '<div class="stat"><div class="lbl">' + icon("clock", 13) + ' نشِطة آخر ٢٤ ساعة</div><div class="val num">' +
      list.filter((d) => Date.now() - (Number(d.lastSeen) || 0) < 86400000).length + '</div></div>' +
    '<div class="stat"><div class="lbl">أجهزة بلا حساب</div><div class="val num">' +
      '<div class="stat"><div class="lbl">أجهزة بلا حساب</div><div class="val num">' +
      list.filter((d) => deviceAccount(d).status === 'none').length + '</div></div>';

  let rows = list;
  if (DST.filter === "online") rows = rows.filter((d) => deviceOnlineNow(d));
  if (DST.filter === "admin") rows = rows.filter((d) => d.isAdminDevice);
  if (DST.filter === "noaccount") rows = rows.filter((d) => deviceAccount(d).status === 'none');
  const q = DST.q.trim().toLowerCase();
  if (q) rows = rows.filter((d) => (String(deviceOwnerName(d)) + " " + d.id + " " + (d.deviceInfo || "") + " " + String(d.accountEmail || "")).toLowerCase().includes(q));
  rows.sort((a, b) => {
    const ao = deviceOnlineNow(a) ? 1 : 0, bo = deviceOnlineNow(b) ? 1 : 0;
    if (ao !== bo) return bo - ao;
    return (Number(b.lastSeen) || 0) - (Number(a.lastSeen) || 0);
  });

  const c = $("#count"); if (c) c.textContent = rows.length + " جهاز";
  const box = $("#list");
  if (!rows.length) {
    box.innerHTML = '<div class="empty">' + icon("device", 28) + '<b>مفيش أجهزة بالفلتر ده</b><span>الجهاز بيتسجل أول ما صاحبه يدخل المنصة</span></div>';
    return;
  }

  const rowHTML = (d) => {
    const online = deviceOnlineNow(d);
    const account = deviceAccount(d);
    const who = d.studentName || (account.user && account.user.name) || (account.status === 'none' ? 'جهاز من غير حساب' : 'حساب غير محسوم');
    const mail = account.email;
    const last = Number(d.lastSeen) || 0;
    return '<div class="row" style="cursor:default">' +
      '<div class="who"><div class="av' + (online ? " brand" : "") + '">' + icon("device", 16) + '</div>' +
      '<div class="nm"><b>' + esc(who) + (online ? ' <span style="color:var(--ok)">•</span>' : '') + '</b>' +
      '<span>' + (mail ? esc(mail) + ' · ' : '') + (d.deviceInfo ? esc(String(d.deviceInfo).slice(0, 40)) + ' · ' : '') +
      (last ? ago(last) : 'لسه مادخلش') + '</span>' +
      '<span dir="ltr" style="opacity:.55;font-size:11px">' + esc(d.id) + '</span></div></div>' +
      '<div class="meta">' +
      (d.isAdminDevice ? statePill("إشراف", "owner") : "") +
      (account.status === 'none' ? statePill("بلا حساب", "soft") : account.status === 'unknown' ? statePill("حساب غير محسوم", "soft") : "") +
      (online ? statePill("داخل دلوقتي", "ok") : "") +
      '<button class="btn sm danger" data-kick="' + esc(d.id) + '">طرد</button>' +
      '</div></div>';
  };

  const onlineRows = rows.filter((d) => deviceOnlineNow(d));
  const otherRows = rows.filter((d) => !deviceOnlineNow(d));
  let html = "";
  if (onlineRows.length) {
    html += '<div class="panel-head" style="border-top:0"><h2>داخلين دلوقتي</h2><span class="hint">' + onlineRows.length + ' جهاز</span></div>' + onlineRows.map(rowHTML).join("");
  }
  if (otherRows.length) {
    html += '<div class="panel-head"' + (onlineRows.length ? '' : ' style="border-top:0"') + '><h2>باقي الأجهزة</h2><span class="hint">مرتبة بالأحدث</span></div>' + otherRows.map(rowHTML).join("");
  }
  box.innerHTML = html;

  $$("[data-kick]", box).forEach((b) => b.onclick = async () => {
    const id = b.dataset.kick;
    if (!confirm("تطرد الجهاز " + id + "؟ صاحبه هيطلع برّه ويقدر يسجّل تاني.")) return;
    const ok = await writePath("yousry_deleted_devices/" + id, Date.now());
    if (ok) toast("الجهاز اطّرد", "ok");
  });
}

/* ============================================================
   مين دخل
   ============================================================ */
const AST = { users: {}, devices: {}, filter: "all" };

export async function mountActivity() {
  renderShell("activity");
  await loadActivity();
  if (!mountActivity._w) {
    mountActivity._w = 1;
    watchPath("users", (v) => { AST.users = v || {}; paintActivity(); });
    watchPath("yousry_platform_devices", (v) => { AST.devices = v || {}; paintActivity(); });
    mountActivity._timer = setInterval(paintActivity, 30000);
  }
  $$("[data-af]").forEach((b) => b.onclick = () => {
    AST.filter = b.dataset.af;
    $$("[data-af]").forEach((x) => x.classList.toggle("on", x === b));
    paintActivity();
  });
}

async function loadActivity() {
  const [users, devices] = await Promise.all([readPath("users"), readPath("yousry_platform_devices")]);
  AST.users = users || {}; AST.devices = devices || {};
  paintActivity();
}

function lastSeenOfUser(uid) {
  const u = AST.users[uid] || {};
  let t = Number((u.activity || {}).lastSeen) || 0;
  Object.values(u.pushTokens || {}).forEach((d) => { t = Math.max(t, Number((d || {}).at) || 0); });
  Object.keys(AST.devices || {}).forEach((k) => {
    const d = AST.devices[k] || {};
    if (d.studentName && String(d.studentName) === String(u.name || "")) t = Math.max(t, Number(d.lastSeen) || 0);
  });
  return t;
}

function paintActivity() {
  const rows = Object.keys(AST.users || {}).map((uid) => {
    const u = AST.users[uid] || {};
    const act = u.activity || {};
    const sessions = Array.isArray(act.sessions) ? act.sessions : [];
    const mins = sessions.reduce((a, s) => a + (Number((s || {}).minutes) || 0), 0);
    const devs = Object.keys(u.pushTokens || {}).length;
    return { uid, name: u.name || "بدون اسم", email: u.email || "", seen: lastSeenOfUser(uid), mins, sessions: sessions.length, devs };
  });

  const now = Date.now();
  const online = Object.keys(AST.devices || {}).filter((k) => deviceOnlineNow(AST.devices[k])).length;
  const today = rows.filter((r) => now - r.seen < 86400000).length;
  const week = rows.filter((r) => now - r.seen < 7 * 86400000).length;

  const st = $("#stats");
  if (st) st.innerHTML =
    '<div class="stat accent"><div class="lbl"><span class="dot"></span> داخلين دلوقتي</div><div class="val num">' + online + '<small>جهاز</small></div></div>' +
    '<div class="stat"><div class="lbl">' + icon("clock", 13) + ' دخلوا النهارده</div><div class="val num">' + today + '</div></div>' +
    '<div class="stat"><div class="lbl">' + icon("pulse", 13) + ' آخر ٧ أيام</div><div class="val num">' + week + '</div></div>' +
    '<div class="stat"><div class="lbl">' + icon("users", 13) + ' كل الحسابات</div><div class="val num">' + rows.length + '</div></div>';

  let list = rows.slice();
  if (AST.filter === "today") list = list.filter((r) => now - r.seen < 86400000);
  if (AST.filter === "week") list = list.filter((r) => now - r.seen < 7 * 86400000);
  if (AST.filter === "never") list = list.filter((r) => !r.seen);
  list.sort((a, b) => b.seen - a.seen);

  const c = $("#count"); if (c) c.textContent = list.length + " حساب";
  const box = $("#list");
  if (!list.length) {
    box.innerHTML = '<div class="empty">' + icon("pulse", 28) + '<b>مفيش حد في الفلتر ده</b></div>';
    return;
  }
  box.innerHTML = list.map((r) =>
    '<div class="row" style="cursor:default">' +
    '<div class="who"><div class="av">' + esc(initial(r.name)) + '</div>' +
    '<div class="nm"><b>' + esc(r.name) + '</b><span>' + esc(r.email || "—") + '</span></div></div>' +
    '<div class="meta">' +
    '<span class="pill soft hide-sm">' + r.sessions + ' جلسة</span>' +
    '<span class="pill soft hide-sm">' + r.mins + ' دقيقة</span>' +
    '<span class="pill ' + (now - r.seen < 300000 && r.seen ? "ok" : "soft") + '">' +
      (r.seen ? (now - r.seen < 300000 ? "دلوقتي" : "آخر ظهور " + ago(r.seen)) : "لسه ما دخلش") + '</span>' +
    '</div></div>').join("");
}

/* ============================================================
   أكواد الاشتراك
   ============================================================ */
const CST = { codes: {}, courses: [] };

export async function mountCodes() {
  renderShell("codes");
  await loadCodes();
  $("#newCode").onclick = () => openCodeSheet();
  if (!mountCodes._w) {
    mountCodes._w = 1;
    watchPath("yousry_codes", (v) => { CST.codes = v || {}; paintCodes(); });
  }
}

async function loadCodes() {
  const [codes, courses] = await Promise.all([readPath("yousry_codes"), readPath("yousry_platform_courses")]);
  CST.codes = codes || {};
  CST.courses = (Array.isArray(courses) ? courses : Object.values(courses || {})).filter((c) => c && c.id !== undefined);
  paintCodes();
}

function randCode() {
  // تطبيق الطلبة بيقبل ٨ أرقام بالظبط — أي حاجة تانية مش هتتفعّل
  let c;
  do { c = String(Math.floor(Math.random() * 90000000) + 10000000); } while (CST.codes && CST.codes[c]);
  return c;
}

function paintCodes() {
  const list = Object.keys(CST.codes || {}).map((k) => Object.assign({ key: k }, CST.codes[k] || {}));
  list.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  const used = list.filter((c) => c.status === "active" || c.status === "used").length;

  const st = $("#stats");
  if (st) st.innerHTML =
    '<div class="stat accent"><div class="lbl">' + icon("ticket", 13) + ' مستخدمة</div><div class="val num">' + used + '</div></div>' +
    '<div class="stat"><div class="lbl">لسه متستخدمتش</div><div class="val num">' + (list.length - used) + '</div></div>' +
    '<div class="stat"><div class="lbl">كل الأكواد</div><div class="val num">' + list.length + '</div></div>' +
    '<div class="stat"><div class="lbl">أكواد جسم الإنسان</div><div class="val num">' + list.filter((x) => x.scope === "anatomy" || x.scope === "both").length + '</div></div>';

  const c = $("#count"); if (c) c.textContent = list.length + " كود";
  const box = $("#list");
  if (!list.length) {
    box.innerHTML = '<div class="empty">' + icon("ticket", 28) + '<b>مفيش أكواد لسه</b><span>اعمل كود وابعته للطالب يفعّل بيه كورس</span></div>';
    return;
  }
  const pending = list.filter((x) => x.status === "pending" && x.requestedBy);
  box.innerHTML = (pending.length ? '<div class="panel-head" style="border-top:0"><h2>طلبات مستنية التفعيل</h2><span class="hint">' + pending.length + ' طلب</span></div>' +
    pending.map((c3) => '<div class="row" style="cursor:default;background:rgba(255,176,32,.04)">' +
      '<div class="who"><div class="av brand">' + icon("clock", 15) + '</div>' +
      '<div class="nm"><b>' + esc(c3.code) + ' · ' + esc(c3.courseTitle || "كورس") + '</b>' +
      '<span>' + esc((c3.requestedBy || {}).name || "طالب") + ' · ' + ago((c3.requestedBy || {}).at) + '</span></div></div>' +
      '<div class="meta"><button class="btn sm ok" data-actcode="' + esc(c3.code) + '">فعّل</button>' +
      '<button class="btn sm danger" data-rejcode="' + esc(c3.code) + '">رفض</button></div></div>').join("") +
    '<div class="panel-head"><h2>كل الأكواد</h2></div>' : "") + list.map((c2) => {
    const on = c2.status === "active" || c2.status === "used";
    return '<div class="row" style="cursor:default">' +
      '<div class="who"><div class="av' + (on ? "" : " brand") + '">' + icon("ticket", 15) + '</div>' +
      '<div class="nm"><b dir="ltr" style="text-align:right;font-family:ui-monospace,monospace;font-size:13px">' + esc(c2.code || c2.key) + '</b>' +
      '<span>' + esc(c2.scope === "anatomy" ? "قسم جسم الإنسان" : c2.scope === "both" ? ((c2.courseTitle || "كورس") + " + جسم الإنسان") : (c2.courseTitle || "كورس")) +
      (c2.expiresAt ? ' · لحد ' + fmtDate(c2.expiresAt) : '') + ' · ' + fmtDate(c2.createdAt) +
      (c2.boundUid || c2.boundDevice ? '<br><span style="opacity:.75">' + esc(c2.boundName || (c2.boundUid ? c2.boundUid : 'جهاز: ' + c2.boundDevice)) + '</span>' : '') +
      '</span></div></div>' +
      '<div class="meta">' + (on ? statePill("مستخدم", "no") : statePill("متستخدمش", "wait")) +
      '<button class="btn sm" data-copy="' + esc(c2.code || c2.key) + '">نسخ</button>' +
      (on ? "" : '<button class="btn sm danger" data-delcode="' + esc(c2.key) + '">حذف</button>') +
      '</div></div>';
  }).join("");

  $$("[data-copy]", box).forEach((b) => b.onclick = async () => {
    try { await navigator.clipboard.writeText(b.dataset.copy); toast("الكود اتنسخ", "ok"); }
    catch (e) { toast("انسخه بإيدك: " + b.dataset.copy); }
  });
  $$("[data-actcode]", box).forEach((b) => b.onclick = async () => {
    const code = b.dataset.actcode;
    const c4 = (CST.codes || {})[code] || {};
    const rb = c4.requestedBy || {};
    const dd = Math.max(0, parseInt(c4.durationDays, 10) || 0);
    const expiresAt = dd > 0 ? Date.now() + dd * 86400000 : 0;
    b.disabled = true; b.textContent = "…";
    const ok1 = await updatePath("yousry_codes/" + code, { status: "active", activatedAt: Date.now(), expiresAt: expiresAt || null });
    if (!ok1) { b.disabled = false; b.textContent = "فعّل"; return; }
    const ok2 = await writePath("yousry_enrollments/" + rb.deviceId + "/" + c4.courseId, {
      code, at: Date.now(), name: rb.name || "", courseTitle: c4.courseTitle || "", durationDays: dd, expiresAt
    });
    if (ok2) toast("الكورس اتفعّل لـ " + (rb.name || "الطالب"), "ok");
    await loadCodes();
  });
  $$("[data-rejcode]", box).forEach((b) => b.onclick = async () => {
    if (!confirm("ترفض الطلب ده؟")) return;
    if (await updatePath("yousry_codes/" + b.dataset.rejcode, { status: "unused", requestedBy: null })) toast("الطلب اترفض", "ok");
    await loadCodes();
  });
  $$("[data-delcode]", box).forEach((b) => b.onclick = async () => {
    if (!confirm("تحذف الكود؟")) return;
    const ok = await writePath("yousry_codes/" + b.dataset.delcode, null);
    if (ok) toast("الكود اتمسح", "ok");
  });
}

function openCodeSheet() {
  const drawer = $("#drawer"), scrim = $("#scrim");
  $("#drawerHead").innerHTML = '<div class="av brand">' + icon("ticket", 18) + '</div>' +
    '<div class="id"><b>كود اشتراك جديد</b><span>الطالب بيدخله في المنصة عشان يفتح الكورس</span></div>' +
    '<button class="icon-btn" id="cdClose">' + icon("x", 16) + '</button>';
  $("#drawerBody").innerHTML =
    '<div class="field2"><label>الكود بيفتح إيه؟</label><select class="input" id="cdScope">' +
    '<option value="course">كورس من الكورسات</option>' +
    '<option value="anatomy">قسم جسم الإنسان 3D</option>' +
    '<option value="both">الكورس + قسم جسم الإنسان</option>' +
    '</select><div class="hint">كود قسم جسم الإنسان بيتكتب في «كورساتي» ويفتح القسم للمدة اللي تحددها.</div></div>' +
    '<div class="field2" id="cdCourseWrap"><label>الكورس</label><select class="input" id="cdCourse">' +
    CST.courses.map((c) => '<option value="' + esc(c.id) + '">' + esc(c.title) + '</option>').join("") +
    '</select>' + (CST.courses.length ? "" : '<div class="hint">مفيش كورسات — اعمل كورس الأول من صفحة الكورسات.</div>') + '</div>' +
    '<div class="field2"><label>مدة الاشتراك</label>' +
    '<div style="display:flex;gap:8px">' +
    '<input class="input ltr" id="cdDays" type="number" min="0" placeholder="0 = مفتوح" value="0" style="flex:1">' +
    '<select class="input" id="cdUnit" style="flex:1"><option value="d">يوم</option><option value="m">شهر</option><option value="y">سنة</option></select>' +
    '</div><div class="hint">سيبه ٠ لو الاشتراك مفتوح من غير تاريخ انتهاء. الشهر = ٣٠ يوم، السنة = ٣٦٥ يوم.</div></div>' +
    '<div class="field2"><label>عدد الأكواد</label><input class="input ltr" id="cdCount" type="number" min="1" max="20" value="1"></div>';
  $("#drawerFoot").innerHTML = '<button class="btn primary" id="cdSave" style="flex:1">اعمل الأكواد</button>';
  scrim.classList.add("on"); drawer.classList.add("on");
  const close = () => { scrim.classList.remove("on"); drawer.classList.remove("on"); };
  scrim.onclick = close; $("#cdClose").onclick = close;

  const scopeSel = $("#cdScope");
  if (scopeSel) scopeSel.onchange = () => {
    const needCourse = scopeSel.value !== "anatomy";
    const wrap = $("#cdCourseWrap");
    if (wrap) wrap.style.display = needCourse ? "" : "none";
  };
  $("#cdSave").onclick = async () => {
    const scope = ($("#cdScope") && $("#cdScope").value) || "course";
    const cid = $("#cdCourse") ? $("#cdCourse").value : "";
    const course = CST.courses.find((c) => String(c.id) === String(cid));
    if (scope !== "anatomy" && !course) { toast("اختار كورس", "bad"); return; }
    const unit = ($("#cdUnit") && $("#cdUnit").value) || "d";
    const unitDays = unit === "y" ? 365 : unit === "m" ? 30 : 1;
    const days = Math.max(0, parseInt($("#cdDays").value, 10) || 0) * unitDays;
    const n = Math.max(1, Math.min(20, parseInt($("#cdCount").value, 10) || 1));
    const btn = $("#cdSave"); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنعمل…';
    const made = [];
    for (let i = 0; i < n; i++) {
      const code = randCode();
      const rec = { code, scope, status: "unused", createdAt: Date.now() };
      if (scope !== "anatomy" && course) { rec.courseId = course.id; rec.courseTitle = course.title; }
      if (days) rec.durationDays = days;
      const ok = await writePath("yousry_codes/" + code, rec);
      if (ok) audit("code_gen", code + " · " + (scope === "anatomy" ? "قسم جسم الإنسان" : scope === "both" ? (rec.courseTitle + " + جسم الإنسان") : (rec.courseTitle || "")));
      if (!ok) break;
      made.push(code);
    }
    btn.disabled = false; btn.textContent = "اعمل الأكواد";
    if (made.length) { toast("اتعمل " + made.length + " كود: " + made[0], "ok"); close(); await loadCodes(); }
  };
}

/* ============================================================
   الإعلانات / الإشعارات
   Contract: users/{uid}/notifications/{id} = {title, body, type:'broadcast', createdAt, read:false}
   Push: settings/platform/pushQueue/bc-* (الطريقة اللي api/push بيقراها)
   ============================================================ */
const BST = { users: {}, log: {} };

export async function mountAnnouncements() {
  renderShell("announce");
  await loadAnnouncements();
  if (!mountAnnouncements._w) {
    mountAnnouncements._w = 1;
    watchPath("settings/platform/notifLog", (v) => { BST.log = v || {}; paintLog(); });
  }
}

async function loadAnnouncements() {
  const [users, log] = await Promise.all([readPath("users"), readPath("settings/platform/notifLog")]);
  BST.users = users || {};
  BST.log = log || {};
  paintComposer();
  paintLog();
}

const approvedUsers = () => Object.keys(BST.users || {})
  .map((uid) => Object.assign({ uid }, BST.users[uid] || {}))
  .filter((u) => u.status === "approved");

function paintComposer() {
  const box = $("#composer");
  if (!box) return;
  const grades = Array.from(new Set(approvedUsers().map((u) => String(u.grade || "").trim()).filter(Boolean))).sort();
  box.innerHTML =
    '<div class="panel-head"><h2>إعلان جديد</h2><span class="hint">بيوصل جوه التطبيق + إشعار للموبايل</span></div>' +
    '<div style="padding:16px 18px">' +
    '<div class="field2"><label>العنوان</label><input class="input" id="annTitle" maxlength="120" placeholder="مثال: امتحان الباب الأول يوم الخميس"></div>' +
    '<div class="field2"><label>النص</label><textarea class="input" id="annBody" maxlength="400" placeholder="اكتب الرسالة اللي هتوصل للطلبة"></textarea></div>' +
    '<div class="field2"><label>المستلمين</label><select class="input" id="annTarget">' +
    '<option value="all">كل الطلبة (' + approvedUsers().length + ')</option>' +
    '<option value="grade">صف معيّن</option>' +
    '<option value="one">حساب واحد</option></select></div>' +
    '<div class="field2" id="annGradeWrap" style="display:none"><label>الصف</label><select class="input" id="annGrade">' +
    grades.map((g) => '<option value="' + esc(g) + '">' + esc(g) + '</option>').join("") + '</select></div>' +
    '<div class="field2" id="annUserWrap" style="display:none"><label>الحساب</label><select class="input" id="annUser">' +
    approvedUsers().map((u) => '<option value="' + esc(u.uid) + '">' + esc(u.name || u.email || u.uid) + '</option>').join("") + '</select></div>' +
    '<div style="display:flex;align-items:center;gap:10px;margin-top:4px">' +
    '<button class="btn primary" id="sendAnn">ابعت الإعلان</button>' +
    '<span class="hint" id="annCount" style="margin:0">هيوصل لـ ' + approvedUsers().length + ' حساب</span>' +
    '</div></div>';

  const t = $("#annTarget");
  const refreshCount = () => {
    const v = t.value;
    $("#annGradeWrap").style.display = v === "grade" ? "" : "none";
    $("#annUserWrap").style.display = v === "one" ? "" : "none";
    const n = v === "all" ? approvedUsers().length
      : v === "grade" ? approvedUsers().filter((u) => String(u.grade || "") === $("#annGrade").value).length
      : 1;
    $("#annCount").textContent = "هيوصل لـ " + n + " حساب";
  };
  t.onchange = refreshCount;
  const g = $("#annGrade");
  if (g) g.onchange = refreshCount;
  $("#sendAnn").onclick = sendAnnouncement;
}

async function pushAnnounce(payload) {
  try {
    const u = currentUser();
    if (!u) return null;
    const idToken = await u.getIdToken();
    const r = await fetch("https://yousryacademy1-1.vercel.app/api/push", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify(Object.assign({}, payload, { idToken }))
    });
    return await r.json();
  } catch (e) { return null; }
}

async function sendAnnouncement() {
  const title = String($("#annTitle").value || "").trim();
  const body = String($("#annBody").value || "").trim();
  const mode = $("#annTarget").value;
  if (!title || !body) { toast("اكتب عنوان ونص الإعلان", "bad"); return; }

  let targets = approvedUsers();
  let label = "كل الطلبة";
  if (mode === "grade") {
    const g = $("#annGrade").value;
    targets = targets.filter((u) => String(u.grade || "") === g);
    label = "صف " + g;
  } else if (mode === "one") {
    const uid = $("#annUser").value;
    targets = targets.filter((u) => u.uid === uid);
    label = (targets[0] && (targets[0].name || targets[0].email)) || "حساب";
  }
  if (!targets.length) { toast("مفيش حسابات في الاختيار ده", "bad"); return; }

  const btn = $("#sendAnn"); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنبعت…';
  const me = currentUser();
  const stamp = Date.now();
  let sent = 0;

  for (const u of targets) {
    const id = "bc-" + stamp + "-" + Math.random().toString(36).slice(2, 7);
    const ok = await writePath("users/" + u.uid + "/notifications/" + id, {
      title: title.slice(0, 120), body: body.slice(0, 400),
      type: "broadcast", createdAt: stamp, read: false
    });
    if (ok) sent++;
  }

  // إشعار الموبايل: بيتبعت فورًا من السيرفر (مش مستنيين الكرون) والطابور بيفضل احتياطي
  let push = false;
  let pushKey = "";
  if (mode === "all" && sent) {
    const queued = await writePath("settings/platform/pushQueue/bc-" + stamp, {
      title: title.slice(0, 120), body: body.slice(0, 400), at: stamp,
      by: (me && me.email) || "admin"
    });
    if (queued) pushKey = "bc-" + stamp;
  }
  try {
    const res = pushKey
      ? await pushAnnounce({ event: "announce", key: pushKey })
      : await pushAnnounce({ event: "announce", title: title.slice(0, 120), body: body.slice(0, 400), uids: targets.map((t) => t.uid) });
    push = !!(res && res.ok && (Number(res.sent) || 0) > 0);
  } catch (e) {}

  audit("announce", title + " · " + target);
  await writePath("settings/platform/notifLog/" + stamp, {
    title: title.slice(0, 120), body: body.slice(0, 400), target: mode,
    targetLabel: label, count: sent, push: !!push, at: stamp, by: (me && me.email) || "admin"
  });

  btn.disabled = false; btn.textContent = "ابعت الإعلان";
  $("#annTitle").value = ""; $("#annBody").value = "";
  toast("الإعلان وصل لـ " + sent + " حساب" + (push ? " + إشعار موبايل" : ""), "ok");
  await loadAnnouncements();
}

function paintLog() {
  const list = Object.keys(BST.log || {}).map((k) => Object.assign({ key: k }, BST.log[k] || {}))
    .sort((a, b) => (Number(b.at) || 0) - (Number(a.at) || 0));
  const c = $("#count"); if (c) c.textContent = list.length + " إعلان";
  const box = $("#list");
  if (!box) return;
  if (!list.length) {
    box.innerHTML = '<div class="empty">' + icon("megaphone", 28) + '<b>مفيش إعلانات لسه</b><span>أول إعلان هيوصل للطلبة في التطبيق</span></div>';
    return;
  }
  box.innerHTML = list.map((a) =>
    '<div class="row" style="cursor:default">' +
    '<div class="who"><div class="av brand">' + icon("megaphone", 15) + '</div>' +
    '<div class="nm"><b>' + esc(a.title || "إعلان") + '</b><span>' + esc(String(a.body || "").slice(0, 90)) + '</span></div></div>' +
    '<div class="meta"><span class="pill soft hide-sm">' + esc(a.targetLabel || "") + '</span>' +
    '<span class="pill ok">' + (Number(a.count) || 0) + ' حساب</span>' +
    '<span class="pill soft hide-sm">' + fmtDate(a.at) + '</span></div></div>').join("");
}

/* ============================================================
   سجل الأخطاء
   ============================================================ */
export async function mountErrors() {
  renderShell("errors");
  const box = $("#list");
  box.innerHTML = '<div class="empty">' + icon("alert", 28) + '<b>بنجيب السجل…</b></div>';
  await loadErrors();
  const b = $("#retryErrors");
  if (b) b.onclick = loadErrors;
}

async function loadErrors() {
  const box = $("#list");
  const me = currentUser();
  let rows = null, why = "";
  try {
    const token = me ? await me.getIdToken() : "";
    const r = await fetch("https://yousryacademy1-1.vercel.app/api/push", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ event: "errors-list", idToken: token })
    });
    const j = await r.json();
    if (j && j.ok && Array.isArray(j.rows)) rows = j.rows;
    else why = "السيرفر رفض الطلب (" + ((j && j.error) || "unknown") + ").";
  } catch (e) {
    why = "المتصفح منع القراءة من سيرفر المنصة (CORS).";
  }

  const c = $("#count"); if (c) c.textContent = rows ? rows.length + " نوع خطأ" : "—";
  if (!rows) {
    box.innerHTML = '<div class="empty">' + icon("alert", 28) +
      '<b>السجل مش متاح من هنا</b>' +
      '<span>' + esc(why) + '</span>' +
      '<span style="display:block;margin-top:10px;max-width:46ch;margin-inline:auto;line-height:1.9">' +
      'سجل الأخطاء متخزّن في دالة السيرفر بتاعة المنصة، مش في قاعدة البيانات. عشان يشتغل من الموقع الإداري، لازم الدالة تتظبط تقبل الطلبات من الدومين الجديد أو تتكرر في نفس مشروع الرفع.</span></div>';
    return;
  }
  box.innerHTML = rows.length ? rows.map((e) =>
    '<div class="row" style="cursor:default">' +
    '<div class="who"><div class="av">' + icon("alert", 15) + '</div>' +
    '<div class="nm"><b>' + esc(e.kind || "خطأ") + (Number(e.count) > 1 ? " ×" + e.count : "") + '</b>' +
    '<span dir="auto">' + esc(String(e.msg || "").slice(0, 110)) + '</span></div></div>' +
    '<div class="meta"><span class="pill soft">' + fmtDate(e.lastAt) + '</span></div></div>').join("")
    : '<div class="empty">' + icon("check", 28) + '<b>مفيش أخطاء مسجلة</b></div>';
}

/* ============================================================
   الإعدادات
   ============================================================ */
const SST = { s: {} };

export async function mountSettings() {
  renderShell("settings");
  SST.s = (await readPath("settings/platform")) || {};
  const s = SST.s;
  const owner = String(s.ownerUid || "");
  const me = currentUser();

  $("#panel").innerHTML =
    '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h2>بيانات المنصة</h2></div>' +
    '<div style="padding:16px 18px">' +
    '<div class="field2"><label>اسم المنصة</label><input class="input" id="sName" value="' + esc(s.name || "") + '"></div>' +
    '<div class="field2"><label>الجملة تحت الاسم</label><input class="input" id="sTag" value="' + esc(s.tagline || "") + '"></div>' +
    '<div class="field2"><label>رسالة الترحيب في الدخول</label><input class="input" id="sGreet" value="' + esc(s.greet || "") + '"></div>' +
    '<div class="field2"><label>نص تذكير المذاكرة</label><input class="input" id="sRemind" value="' + esc(s.reminderText || "") + '"></div>' +
    '<button class="btn primary" id="saveMeta">حفظ</button>' +
    '</div></div>' +

    '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h2>الحماية</h2></div>' +
    '<div style="padding:16px 18px">' +
    '<div class="toggle-row"><div class="tx"><b>الدخول بحساب معتمد بس</b><span>الحساب لازم يكون مقبول قبل ما يدخل المنصة</span></div>' +
    '<div class="sw' + (s.strictAuthV2 ? " on" : "") + '" id="swStrict"></div></div>' +
    '<div class="field2" style="margin-top:14px"><label>رمز لوحة الإدارة (PIN)</label>' +
    '<input class="input ltr" id="sPin" type="password" inputmode="numeric" maxlength="10" placeholder="' + (s.admPinHash ? "•••• موجود — اكتب رمز جديد لتغييره" : "مفيش رمز — اكتب 4 أرقام أو أكتر") + '">' +
    '<div class="hint">الرمز بيقفل اللوحة على الجهاز بعد الدخول. مش بديل عن تسجيل الدخول.</div>' +
    '<div style="display:flex;gap:8px;margin-top:10px">' +
    '<button class="btn sm primary" id="savePin">احفظ الرمز</button>' +
    (s.admPinHash ? '<button class="btn sm danger" id="clearPin">شيل الرمز</button>' : '') +
    '</div></div></div></div>' +

    '<div class="panel"><div class="panel-head"><h2>الحساب والقاعدة</h2></div>' +
    '<div style="padding:16px 18px">' +
    '<dl class="kv">' +
    '<dt>صاحب المنصة</dt><dd style="font-size:11px">' + esc(owner || "—") + '</dd>' +
    '<dt>الحساب الداخل</dt><dd style="font-size:11px">' + esc((me && me.uid) || "—") + '</dd>' +
    '<dt>قاعدة البيانات</dt><dd style="font-size:11px">yousrychat</dd>' +
    '</dl>' +
    '<p class="hint" style="margin-top:12px">الموقع الإداري بيقرا ويكتب على نفس القاعدة دي. الطلبة بيشوفوا التغييرات على طول.</p>' +
    '</div></div>';

  $("#saveMeta").onclick = async () => {
    const patch = {
      name: $("#sName").value.trim(), tagline: $("#sTag").value.trim(),
      greet: $("#sGreet").value.trim(), reminderText: $("#sRemind").value.trim()
    };
    if (await updatePath("settings/platform", patch)) toast("اتحفظ", "ok");
  };
  $("#swStrict").onclick = async (e) => {
    const next = !e.currentTarget.classList.contains("on");
    e.currentTarget.classList.toggle("on", next);
    if (await updatePath("settings/platform", { strictAuthV2: next })) toast(next ? "اتفعّل" : "اتقفل", "ok");
    else e.currentTarget.classList.toggle("on", !next);
  };
  $("#savePin").onclick = async () => {
    const v = String($("#sPin").value || "").trim();
    if (v.length < 4) { toast("الرمز 4 أرقام على الأقل", "bad"); return; }
    if (await updatePath("settings/platform", { admPinHash: await pinHash(v) })) {
      $("#sPin").value = ""; toast("الرمز اتحفظ", "ok");
    }
  };
  const cp = $("#clearPin");
  if (cp) cp.onclick = async () => {
    if (!confirm("تشيل رمز اللوحة؟")) return;
    if (await writePath("settings/platform/admPinHash", null)) toast("الرمز اتشال", "ok");
  };
}

/* ============================================================
   بانر المنصة — settings/platform/banner
   ============================================================ */
const BANNER_COLORS = [
  { k: "#22D3EE", n: "سماوي" },
  { k: "#38BDF8", n: "أزرق" },
  { k: "#3DDC84", n: "أخضر" },
  { k: "#FFB020", n: "برتقالي" }
];

export async function mountBanner() {
  const box = $("#bannerPanel");
  if (!box) return;
  const [cur0, users0] = await Promise.all([readPath("settings/platform/banner"), readPath("users")]);
  const cur = cur0 || {};
  const GRADES = Array.from(new Set(Object.values(users0 || {}).map((u) => u && u.grade).filter(Boolean)));
  const colors = BANNER_COLORS;
  const toInput = (ms) => {
    if (!ms) return "";
    const d = new Date(Number(ms));
    const p = (x) => (x < 10 ? "0" : "") + x;
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate());
  };

  box.innerHTML =
    '<div class="panel-head"><h2>بانر المنصة</h2>' +
    '<span class="hint">' + (cur.active ? "ظاهر دلوقتي" : "مقفول") + '</span></div>' +
    '<div class="grid">' +
    '<div class="field2"><label>نص البانر</label>' +
    '<input class="input" id="bnText" maxlength="120" placeholder="مثال: الامتحانات الشهرية بتبدأ الأحد" value="' + esc(cur.text || "") + '"></div>' +
    '<div class="row2">' +
    '<div class="field2"><label>لينك (اختياري)</label>' +
    '<input class="input ltr" id="bnLink" placeholder="https://" value="' + esc(cur.link || "") + '"></div>' +
    '<div class="field2"><label>اللون</label><select class="input" id="bnColor">' +
    colors.map((c) => '<option value="' + c.k + '"' + ((cur.color || "#22D3EE") === c.k ? " selected" : "") + '>' + c.n + '</option>').join("") +
    '</select></div></div>' +
    '<div class="row2">' +
    '<div class="field2"><label>من تاريخ</label><input class="input" type="date" id="bnFrom" value="' + toInput(cur.from) + '"></div>' +
    '<div class="field2"><label>لحد تاريخ</label><input class="input" type="date" id="bnTo" value="' + toInput(cur.to) + '"></div>' +
    '</div>' +
    '<div class="field2"><label>لمين</label><select class="input" id="bnTarget">' +
    '<option value="all"' + (cur.target !== "grade" ? " selected" : "") + '>كل الطلبة</option>' +
    '<option value="grade"' + (cur.target === "grade" ? " selected" : "") + '>صف معيّن</option></select></div>' +
    '<div class="field2" id="bnGradeWrap" style="' + (cur.target === "grade" ? "" : "display:none") + '"><label>الصف</label>' +
    '<select class="input" id="bnGrade">' + gradeOptions(cur.grade, GRADES) + '</select></div>' +
    '</div>' +
    '<div class="banner-preview" id="bnPrev"></div>' +
    '<div class="msg-actions"><span class="hint">الطالب بيشوفه فوق المنصة ويقدر يقفله، والقفل بيتسجل لكل حساب لوحده.</span>' +
    '<button class="btn primary" id="bnSave">حفظ ونشر</button>' +
    '<button class="btn ghost" id="bnOff"' + (cur.active ? "" : ' disabled') + '>إيقاف البانر</button></div>';

  const paintPrev = () => {
    const t = $("#bnText").value.trim() || "نص البانر";
    const c = $("#bnColor").value;
    $("#bnPrev").innerHTML = '<div class="bn-demo" style="border-color:' + c + '33;background:linear-gradient(90deg,' + c + '1f,' + c + '0a)">' +
      '<span class="bn-dot" style="background:' + c + '"></span><span>' + esc(t) + '</span>' +
      ($("#bnLink").value.trim() ? '<span class="bn-link">افتح</span>' : '') + '</div>';
  };
  ["#bnText", "#bnColor", "#bnLink"].forEach((sel) => { $(sel).oninput = paintPrev; $(sel).onchange = paintPrev; });
  paintPrev();
  $("#bnTarget").onchange = () => {
    $("#bnGradeWrap").style.display = $("#bnTarget").value === "grade" ? "" : "none";
  };

  $("#bnSave").onclick = async () => {
    const text = $("#bnText").value.trim();
    if (!text) { toast("اكتب نص البانر", "bad"); return; }
    const from = $("#bnFrom").value ? new Date($("#bnFrom").value + "T00:00:00").getTime() : Date.now();
    const to = $("#bnTo").value ? new Date($("#bnTo").value + "T23:59:59").getTime() : 0;
    const payload = {
      id: cur.id || ("bnr_" + Date.now()),
      active: true, text, link: $("#bnLink").value.trim(),
      color: $("#bnColor").value, from, to,
      target: $("#bnTarget").value,
      grade: $("#bnTarget").value === "grade" ? $("#bnGrade").value : "",
      updatedAt: Date.now()
    };
    const btn = $("#bnSave"); btn.disabled = true; btn.textContent = "بيحفظ…";
    const ok = await writePath("settings/platform/banner", payload);
    btn.disabled = false; btn.textContent = "حفظ ونشر";
    if (ok) { audit("banner", payload.text + " · " + payload.target); toast("البانر اتنشر — هيظهر للطلبة المستهدفين", "ok"); mountBanner(); }
  };

  $("#bnOff").onclick = async () => {
    const ok = await writePath("settings/platform/banner/active", false);
    if (ok) { toast("البانر اتقفل", "ok"); mountBanner(); }
  };
}

function gradeOptions(sel, gs) {
  const all = (gs && gs.length) ? gs : ["الصف الأول الثانوي", "الصف الثاني الثانوي", "الصف الثالث الثانوي"];
  return all.map((g) => '<option value="' + esc(g) + '"' + (g === sel ? " selected" : "") + '>' + esc(g) + '</option>').join("");
}


/* ============================================================
   Recovery requests. Only the platform owner may view or act on them.
   ============================================================ */
const RST = { rows: {} };
const RECOVERY_OWNER_UID = "GCdFWn1rXmV0bMhdTyJYd5Hcvdm2";

async function waitForAdminUser() {
  return await new Promise((resolve) => {
    let settled = false;
    let unsubscribe = null;
    const finish = (user) => {
      if (settled) return;
      settled = true;
      if (unsubscribe) unsubscribe();
      resolve(user || null);
    };
    unsubscribe = onUser(finish);
    if (settled && unsubscribe) unsubscribe();
  });
}

export async function mountRecovery() {
  const user = await waitForAdminUser();
  if (!user) { location.replace("index.html"); return; }
  const configuredOwner = await readPath("settings/platform/ownerUid");
  const ownerUid = String(configuredOwner || RECOVERY_OWNER_UID);
  if (String(user.uid || "") !== ownerUid) { location.replace("index.html"); return; }

  renderShell("recovery");
  await loadRecovery();
  if (!mountRecovery._watching) {
    mountRecovery._watching = true;
    watchPath("recoveryRequests", (value) => { RST.rows = value || {}; paintRecovery(); });
  }
  const refresh = $("#refresh");
  if (refresh) refresh.onclick = () => loadRecovery();
}

async function loadRecovery() {
  RST.rows = (await readPath("recoveryRequests")) || {};
  paintRecovery();
}

function recoveryRows() {
  return Object.keys(RST.rows || {}).map((key) => ({
    key,
    row: (RST.rows || {})[key] || {}
  })).filter((item) => /^[A-Za-z0-9_-]{1,128}$/.test(item.key))
    .sort((a, b) => (Number(b.row.ts) || 0) - (Number(a.row.ts) || 0));
}

function paintRecovery() {
  const rows = recoveryRows();
  const pending = rows.filter((item) => (item.row.status || "pending") !== "done");
  const stats = $("#stats");
  if (stats) stats.innerHTML =
    '<div class="stat accent"><div class="lbl">' + icon("alert", 13) + ' مستنية رد</div><div class="val num">' + pending.length + '</div></div>' +
    '<div class="stat"><div class="lbl">اتظبطت</div><div class="val num">' + (rows.length - pending.length) + '</div></div>' +
    '<div class="stat"><div class="lbl">كل الطلبات</div><div class="val num">' + rows.length + '</div></div>';
  const count = $("#count");
  if (count) count.textContent = rows.length + " طلب";
  const box = $("#list");
  if (!box) return;
  if (!rows.length) {
    box.innerHTML = '<div class="empty">' + icon("lock", 28) +
      '<b>مفيش طلبات استرجاع</b><span>أي طالب يدوس «نسيت كلمة السر» في المنصة هيظهر هنا على طول</span></div>';
    return;
  }
  box.innerHTML = rows.map(({ key, row }) => {
    const done = (row.status || "pending") === "done";
    const contact = String(row.contact || "");
    const note = String(row.note || "");
    return '<div class="row" style="cursor:default">' +
      '<div class="who"><div class="av' + (done ? '' : ' brand') + '">' + icon("lock", 15) + '</div>' +
      '<div class="nm"><b dir="ltr" style="text-align:right">' + esc(contact || '—') + '</b>' +
      '<span>' + (note ? esc(note) + ' · ' : '') + fmtDate(row.ts) + (row.doneAt ? ' · اتقفل ' + ago(row.doneAt) : '') + '</span></div></div>' +
      '<div class="meta">' + (done ? statePill("اتظبط", "no") : statePill("مستني", "wait")) +
      '<button class="btn sm" data-recovery-action="send" data-key="' + esc(key) + '" data-mail="' + esc(contact) + '">ابعت رابط</button>' +
      (done ? '' : '<button class="btn sm ok" data-recovery-action="done" data-key="' + esc(key) + '">تم</button>') +
      '<button class="btn sm danger" data-recovery-action="delete" data-key="' + esc(key) + '">مسح</button>' +
      '</div></div>';
  }).join('');

  $$('[data-recovery-action]', box).forEach((button) => {
    button.onclick = () => recoveryAction(button.dataset.recoveryAction, button.dataset.key, button.dataset.mail || '');
  });
}

async function recoveryAction(action, key, contact) {
  if (!/^[A-Za-z0-9_-]{1,128}$/.test(String(key || ''))) return;
  const row = (RST.rows || {})[key] || {};
  if (action === "send") {
    const email = String(contact || '').trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      toast("الطلب مش فيه بريد صحيح — ابعت للطالب بنفسك", "bad");
      return;
    }
    try {
      await resetPassword(email);
      const ok = await updatePath("recoveryRequests/" + key, { status: "done", doneAt: Date.now(), via: "admin-link" });
      if (ok) {
        RST.rows[key] = Object.assign({}, row, { status: "done", doneAt: Date.now(), via: "admin-link" });
        toast("اتبعت رابط تغيير كلمة السر على " + email, "ok");
      } else {
        toast("اتبعت الرابط، لكن الطلب لسه مفتوح في القائمة", "bad");
      }
    } catch (error) { toast(authError(error), "bad"); }
    paintRecovery();
    return;
  }
  if (action === "done") {
    const doneAt = Date.now();
    if (await updatePath("recoveryRequests/" + key, { status: "done", doneAt, via: "manual" })) {
      RST.rows[key] = Object.assign({}, row, { status: "done", doneAt, via: "manual" });
      toast("اتقفل الطلب", "ok");
    }
    paintRecovery();
    return;
  }
  if (action === "delete") {
    if (!confirm("تمسح الطلب ده من القائمة؟")) return;
    if (await writePath("recoveryRequests/" + key, null)) {
      delete RST.rows[key];
      toast("اتمسح", "ok");
    }
    paintRecovery();
  }
}
