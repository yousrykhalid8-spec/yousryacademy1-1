/* ============================================================
   منظم — لوحة الإدارة / التقارير
   يقرا: users (الجلسات)، yousry_codes (الاشتراكات)
   يكتب: users/<uid>/notifications (تذكير)، settings/platform/renewalLog
   ============================================================ */

import {
  $, $$, esc, toast, fmtDate, readPath, writePath, downloadCSV, audit
} from "./app.js";

const ST = { users: {}, codes: {}, log: {}, days: 30 };
const DAY = 86400000;
const dayKey = (ms) => { const d = new Date(ms); return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); };
const mins = (u) => Object.values((u && u.activity && u.activity.sessions) || {}).reduce((a, x) => a + (Number(x && x.minutes) || 0), 0);
const lastSeen = (u) => Object.values((u && u.activity && u.activity.sessions) || {}).reduce((a, x) => {
  const t = (Number(x && x.at) || 0) + (Number(x && x.minutes) || 0) * 60000;
  return t > a ? t : a;
}, 0);
const sessionsOf = (u) => Object.values((u && u.activity && u.activity.sessions) || {});
const isStudent = (u) => u && u.status === "approved";

export async function mountReports() {
  $("#rShell").innerHTML =
    '<div class="stat-row" id="rStats"></div>' +
    '<section class="panel" style="margin:14px 0"><div class="panel-head"><h2>آخر 30 يوم</h2>' +
    '<span class="hint">الطلبة النشطين في اليوم · الجلسات · الدقايق</span></div>' +
    '<div id="rChart" class="chart"></div></section>' +
    '<div class="two-col">' +
    '<section class="panel"><div class="panel-head"><h2>ما فتحوش من 7 أيام</h2><span class="hint" id="rIdleHint"></span></div><div id="rIdle"></div></section>' +
    '<section class="panel"><div class="panel-head"><h2>قربوا يخلصوا / خلصوا</h2><span class="hint" id="rExpHint"></span></div><div id="rExp"></div></section>' +
    '</div>' +
    '<section class="panel" style="margin-top:14px"><div class="panel-head"><h2>تذكيرات التجديد</h2>' +
    '<span class="hint">اللي اتبعتلهم والوقت</span></div><div id="rLog"></div></section>' +
    '<div class="msg-actions" style="margin-top:14px">' +
    '<span class="hint">تنزيل CSV بيفتح في إكسل بالعربي صح (UTF-8).</span>' +
    '<button class="btn ghost" id="rCsvAccounts">تنزيل جدول الحسابات</button>' +
    '<button class="btn ghost" id="rCsvActivity">تنزيل جدول النشاط</button>' +
    '<button class="btn ghost" id="rBackup">نسخة احتياطية (JSON)</button></div>';

  await load();
  const c = $("#count"); if (c) c.textContent = "آخر 30 يوم";
  $("#rCsvAccounts").onclick = exportAccounts;
  $("#rCsvActivity").onclick = exportActivity;
  $("#rBackup").onclick = backup;
}

async function load() {
  const [users, codes, log] = await Promise.all([
    readPath("users"), readPath("yousry_codes"), readPath("settings/platform/renewalLog")
  ]);
  ST.users = users && typeof users === "object" ? users : {};
  ST.codes = codes && typeof codes === "object" ? codes : {};
  ST.log = log && typeof log === "object" ? log : {};
  paintStats(); paintChart(); paintIdle(); paintExpiring(); paintLog();
}

function buckets() {
  const out = [];
  const today = new Date(); today.setHours(0, 0, 0, 0);
  for (let i = ST.days - 1; i >= 0; i--) {
    const start = today.getTime() - i * DAY;
    out.push({ key: dayKey(start), start, end: start + DAY, active: new Set(), sessions: 0, minutes: 0 });
  }
  const map = new Map(out.map((b) => [b.key, b]));
  Object.entries(ST.users).forEach(([uid, u]) => {
    if (!isStudent(u)) return;
    sessionsOf(u).forEach((s) => {
      const at = Number(s && s.at) || 0;
      if (!at) return;
      const b = map.get(dayKey(at));
      if (!b) return;
      b.active.add(uid);
      b.sessions += 1;
      b.minutes += Number(s.minutes) || 0;
    });
  });
  return out;
}

function paintStats() {
  const bs = buckets();
  const students = Object.values(ST.users).filter(isStudent);
  const week = bs.slice(-7).reduce((a, b) => a + b.sessions, 0);
  const totalMin = bs.reduce((a, b) => a + b.minutes, 0);
  $("#rStats").innerHTML = [
    { l: "طلبة مقبولين", v: students.length, s: "" },
    { l: "نشطين النهارده", v: bs[bs.length - 1].active.size, s: "طالب" },
    { l: "جلسات آخر 7 أيام", v: week, s: "جلسة" },
    { l: "دقايق آخر 30 يوم", v: totalMin, s: "دقيقة" }
  ].map((k) => '<div class="stat"><div class="lbl">' + k.l + '</div>' +
    '<div class="val">' + k.v + (k.s ? '<small>' + k.s + '</small>' : '') + '</div></div>').join("");
}

function paintChart() {
  const bs = buckets();
  const max = Math.max(1, ...bs.map((b) => Math.max(b.sessions, b.active.size)));
  const bars = bs.map((b, bi) => {
    const h = Math.round((b.active.size / max) * 100);
    const hs = Math.round((b.sessions / max) * 100);
    const label = b.key.slice(5).replace("-", "/");
    return '<div class="bar-col" title="' + b.key + ' · ' + b.active.size + ' طالب · ' + b.sessions + ' جلسة · ' + b.minutes + ' دقيقة">' +
      '<div class="bar-stack"><i class="bar-s" style="height:' + hs + '%"></i><i class="bar-a" style="height:' + h + '%"></i></div>' +
      '<span class="bar-x' + (bi % 3 ? ' dim' : '') + '">' + label + '</span></div>';
  }).join("");
  $("#rChart").innerHTML = '<div class="chart-bars">' + bars + '</div>' +
    '<div class="chart-key"><span><i class="k-a"></i> طلبة نشطين</span><span><i class="k-s"></i> جلسات</span>' +
    '<span class="hint">أقصى قيمة: ' + max + '</span></div>' +
    '<div class="chart-range">من ' + bs[0].key.slice(5).replace("-", "/") + ' إلى ' + bs[bs.length - 1].key.slice(5).replace("-", "/") + '</div>';
}

function paintIdle() {
  const now = Date.now();
  const rows = Object.entries(ST.users)
    .filter(([, u]) => isStudent(u))
    .map(([uid, u]) => ({ uid, u, last: lastSeen(u) }))
    .filter((x) => !x.last || now - x.last > 7 * DAY)
    .sort((a, b) => (a.last || 0) - (b.last || 0));
  $("#rIdleHint").textContent = rows.length + " حساب";
  $("#rIdle").innerHTML = rows.length ? rows.map((x) =>
    '<div class="mini-row"><span class="grow"><b>' + esc(x.u.name || x.u.email || x.uid) + '</b>' +
    '<span>' + esc(x.u.grade || "") + ' · ' + (x.last ? "آخر ظهور " + fmtDate(x.last) : "ما دخلش خالص") + '</span></span>' +
    '<span class="tag">' + (x.last ? Math.floor((now - x.last) / DAY) + ' يوم' : "ما دخلش") + '</span></div>').join("")
    : '<p class="empty"><b>كل الطلبة دخلوا آخر أسبوع</b><span>مفيش حد غايب.</span></p>';
}

function expiring() {
  const now = Date.now();
  const byEmail = {};
  Object.entries(ST.users).forEach(([uid, u]) => { if (u && u.email) byEmail[String(u.email).toLowerCase()] = { uid, u }; });
  const out = [];
  Object.entries(ST.codes).forEach(([code, c]) => {
    if (!c || !c.expiresAt) return;
    const email = String((c.requestedBy && c.requestedBy.email) || "").toLowerCase();
    const hit = byEmail[email];
    const left = Math.ceil((Number(c.expiresAt) - now) / DAY);
    if (left > 14) return;
    out.push({ code, c, left, uid: hit ? hit.uid : "", name: (hit && hit.u.name) || (c.requestedBy && c.requestedBy.name) || email, email });
  });
  return out.sort((a, b) => a.left - b.left);
}

function paintExpiring() {
  const rows = expiring();
  $("#rExpHint").textContent = rows.length + " اشتراك";
  $("#rExp").innerHTML = rows.length ? rows.map((x) =>
    '<div class="mini-row"><span class="grow"><b>' + esc(x.name) + '</b>' +
    '<span>' + esc(x.c.courseTitle || "") + ' · كود ' + esc(x.code) + '</span></span>' +
    '<span class="pill ' + (x.left < 0 ? "bad" : x.left <= 3 ? "warn" : "soft") + '">' +
    (x.left < 0 ? "خلص من " + Math.abs(x.left) + " يوم" : "فاضل " + x.left + " يوم") + '</span>' +
    '<button class="btn sm" data-remind="' + esc(x.uid || "") + '" data-code="' + esc(x.code) + '" data-name="' + esc(x.name) + '" data-left="' + x.left + '"' +
    (x.uid ? "" : " disabled") + '>ذكّر بالتجديد</button></div>').join("")
    : '<p class="empty"><b>مفيش اشتراكات قربت تخلص</b><span>محتاج الأكواد يكون فيها تاريخ انتهاء.</span></p>';
  $$("[data-remind]").forEach((b) => b.onclick = () => remind(b));
}

async function remind(btn) {
  const uid = btn.dataset.remind;
  if (!uid) return;
  btn.disabled = true; btn.textContent = "بيبعت…";
  const at = Date.now();
  const left = Number(btn.dataset.left);
  const body = left < 0
    ? "اشتراكك خلص. جدد من صفحة الاشتراك عشان تكمل الدروس."
    : "فاضل " + left + " يوم على آخر اشتراكك. جدد عشان ماتوقفش.";
  const okN = await writePath("users/" + uid + "/notifications/renewal_" + at,
    { title: "تجديد الاشتراك", body, type: "renewal", createdAt: at, read: false });
  const okL = await writePath("settings/platform/renewalLog/" + at,
    { uid, name: btn.dataset.name, code: btn.dataset.code, at, daysLeft: left });
  btn.disabled = false; btn.textContent = "ذكّر بالتجديد";
  if (!okN || !okL) return;
  audit("remind", (btn.dataset.name || uid) + " · " + (left < 0 ? "خلص" : "فاضل " + left + " يوم"));
  toast("التذكير اتبعت", "ok");
  ST.log[at] = { uid, name: btn.dataset.name, code: btn.dataset.code, at, daysLeft: left };
  paintLog();
}

function paintLog() {
  const rows = Object.values(ST.log || {}).sort((a, b) => (b.at || 0) - (a.at || 0)).slice(0, 15);
  $("#rLog").innerHTML = rows.length ? rows.map((r) =>
    '<div class="mini-row"><span class="grow"><b>' + esc(r.name || r.uid) + '</b>' +
    '<span>كود ' + esc(r.code || "—") + '</span></span>' +
    '<span class="tag">' + fmtDate(r.at) + '</span></div>').join("")
    : '<p class="empty"><b>مفيش تذكيرات لسه</b><span>أول ما تدوس «ذكّر بالتجديد» هيتسجل هنا.</span></p>';
}

function exportAccounts() {
  const rows = Object.entries(ST.users).map(([uid, u]) => [
    u.name || "", u.email || "", u.phone || "", u.grade || "", u.status || "",
    u.createdAt ? fmtDate(u.createdAt) : "", lastSeen(u) ? fmtDate(lastSeen(u)) : "",
    sessionsOf(u).length, mins(u), uid
  ]);
  downloadCSV("accounts-" + dayKey(Date.now()) + ".csv",
    ["الاسم", "الإيميل", "الواتس", "الصف", "الحالة", "تاريخ التسجيل", "آخر دخول", "عدد الجلسات", "إجمالي الدقايق", "UID"], rows);
}

function exportActivity() {
  const rows = buckets().map((b) => [b.key, b.active.size, b.sessions, b.minutes]);
  downloadCSV("activity-" + dayKey(Date.now()) + ".csv",
    ["اليوم", "طلبة نشطين", "جلسات", "دقايق"], rows);
}

async function backup() {
  const btn = $("#rBackup");
  btn.disabled = true; btn.textContent = "بيجمع…";
  const paths = ["users", "yousry_platform_courses", "yousry_codes", "yousry_enrollments",
    "yousry_platform_devices", "yousry_rejected_users", "yousry_question_bank", "settings/platform"];
  const out = { at: Date.now(), project: "yousrychat" };
  for (const p of paths) out[p] = await readPath(p);
  const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "monazzem-backup-" + dayKey(Date.now()) + ".json";
  document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  btn.disabled = false; btn.textContent = "نسخة احتياطية (JSON)";
  toast("النسخة اتنزلت", "ok");
}
