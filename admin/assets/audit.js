/* سجل العمليات — settings/platform/auditLog */
import { $, esc, fmtDate, readPath } from "./app.js";

const LABELS = {
  approve: "قبول حساب", reject: "رفض/حذف حساب", restore: "استرجاع حساب",
  block: "حظر", unblock: "فك حظر", create: "إنشاء حساب",
  course_save: "حفظ كورس", course_delete: "حذف كورس",
  code_gen: "توليد كود", code_activate: "تفعيل كود",
  announce: "إعلان", banner: "بانر", message: "رسالة لحساب",
  remind: "تذكير تجديد", settings: "إعدادات", perm: "صلاحيات"
};

export async function mountAudit() {
  $("#aShell").innerHTML =
    '<section class="panel"><div class="panel-head"><h2>سجل العمليات</h2>' +
    '<span class="hint" id="aHint">—</span></div>' +
    '<div class="row2" style="margin-bottom:10px">' +
    '<input class="input" id="aSearch" placeholder="دوّر باسم أو عملية…">' +
    '<select class="input" id="aFilter"><option value="">كل العمليات</option>' +
    Object.entries(LABELS).map(([k, v]) => '<option value="' + k + '">' + v + '</option>').join("") +
    '</select></div><div id="aList"></div></section>';

  const data = (await readPath("settings/platform/auditLog")) || {};
  const rows = Object.entries(data).map(([k, v]) => Object.assign({ id: k }, v || {}))
    .sort((a, b) => (b.at || 0) - (a.at || 0));
  const paint = () => {
    const term = $("#aSearch").value.trim().toLowerCase();
    const f = $("#aFilter").value;
    const list = rows.filter((r) =>
      (!f || r.action === f) &&
      (!term || (LABELS[r.action] || r.action || "").toLowerCase().includes(term) ||
        String(r.detail || "").toLowerCase().includes(term) || String(r.by || "").toLowerCase().includes(term)));
    $("#aHint").textContent = list.length + " عملية";
    $("#aList").innerHTML = list.length ? list.slice(0, 200).map((r) =>
      '<div class="mini-row"><span class="grow"><b>' + esc(LABELS[r.action] || r.action || "—") + '</b>' +
      '<span>' + esc(r.detail || "") + '</span></span>' +
      '<span class="tag">' + esc(r.by || "") + '</span>' +
      '<span class="tag">' + fmtDate(r.at) + '</span></div>').join("")
      : '<p class="empty"><b>مفيش عمليات مسجلة</b><span>كل قبول أو حظر أو نشر كورس بيتسجل هنا أوتوماتيك.</span></p>';
  };
  $("#aSearch").oninput = paint;
  $("#aFilter").onchange = paint;
  paint();
}
