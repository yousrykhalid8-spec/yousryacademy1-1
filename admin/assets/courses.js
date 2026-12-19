/* ============================================================
   منظم — لوحة الإدارة / الكورسات والنشر
   Writes to the same RTDB path the student app reads:
   yousry_platform_courses/<id>
   ============================================================ */

import {
  $, $$, esc, fmtDate, ago, toast, icon, initial,
  readPath, watchPath, writePath, dbError
} from "./app.js";
export { onUser, signOutNow, closeAccount } from "./app.js";

const ST = { list: [], filter: "all", editing: null, lessons: [] };

const PUBLISHED = (c) => !c.publishAt || Number(c.publishAt) <= Date.now();
const stateOf = (c) => {
  if (!c.publishAt) return { t: "منشور", c: "ok" };
  if (Number(c.publishAt) <= Date.now()) return { t: "منشور", c: "ok" };
  return { t: "مجدول", c: "wait" };
};
const lessonsOf = (c) => (Array.isArray(c.lessons) ? c.lessons : Object.values(c.lessons || {}));

function toList(raw) {
  const arr = Array.isArray(raw) ? raw : Object.values(raw || {});
  return arr.filter((c) => c && typeof c === "object" && c.id !== undefined && c.title);
}

/* ---------------- list ---------------- */
function renderChips() {
  const box = $("#chips");
  if (!box) return;
  const all = ST.list;
  const c = {
    all: all.length,
    pub: all.filter(PUBLISHED).length,
    sched: all.filter((x) => !PUBLISHED(x)).length
  };
  const items = [["all", "الكل", c.all], ["pub", "منشور", c.pub], ["sched", "مجدول", c.sched]];
  box.innerHTML = items.map(([k, t, n]) =>
    '<button class="chip' + (ST.filter === k ? " on" : "") + '" data-f="' + k + '">' + t + ' <b>' + n + '</b></button>').join("");
  $$("[data-f]", box).forEach((b) => b.onclick = () => { ST.filter = b.dataset.f; renderChips(); renderGrid(); });
}

function renderGrid() {
  const grid = $("#grid");
  if (!grid) return;
  let list = ST.list.slice();
  if (ST.filter === "pub") list = list.filter(PUBLISHED);
  if (ST.filter === "sched") list = list.filter((x) => !PUBLISHED(x));
  list.sort((a, b) => (Number(b.publishAt) || Number(b.id) || 0) - (Number(a.publishAt) || Number(a.id) || 0));

  const count = $("#count");
  if (count) count.textContent = list.length + " كورس";

  if (!list.length) {
    grid.innerHTML = '<div class="panel" style="grid-column:1/-1"><div class="empty">' + icon("book", 30) +
      '<b>مفيش كورسات هنا</b><span>ابدأ بكورس جديد وحدد معاد النشر</span></div></div>';
    return;
  }

  grid.innerHTML = list.map((c) => {
    const st = stateOf(c);
    const ls = lessonsOf(c);
    const price = c.priceType === "paid" ? (Number(c.priceAmount) || 0) + " ج.م" : "مجاني";
    const cover = c.coverImage ? ' style="background-image:url(' + esc(String(c.coverImage)) + ')"' : "";
    return '<article class="course" data-cid="' + esc(c.id) + '">' +
      '<div class="cover"' + cover + '>' +
      (c.coverImage ? "" : '<span class="ph">' + esc(initial(c.title)) + '</span>') +
      '<span class="pill ' + st.c + ' state">' + st.t + '</span>' +
      '</div>' +
      '<div class="body"><h3>' + esc(c.title) + '</h3>' +
      '<div class="sub">' + esc(c.instructor || "منظم") + ' · ' + ls.length + ' درس</div>' +
      '<div class="tags"><span class="pill role">' + esc(price) + '</span>' +
      '<span class="pill soft">' + (st.t === "مجدول" ? "ينشر " + fmtDate(c.publishAt) : "متاح للطلبة دلوقتي") + '</span>' +
      '</div></div>' +
      '<div class="foot">' +
      '<button class="btn sm" data-edit="' + esc(c.id) + '">تعديل</button>' +
      '<button class="btn sm danger" data-del="' + esc(c.id) + '">حذف</button>' +
      '</div></article>';
  }).join("");

  $$("[data-edit]", grid).forEach((b) => b.onclick = () => openEditor(ST.list.find((c) => String(c.id) === String(b.dataset.edit))));
  $$("[data-del]", grid).forEach((b) => b.onclick = () => removeCourse(ST.list.find((c) => String(c.id) === String(b.dataset.del))));
}

/* ---------------- editor ---------------- */
function dtLocal(ms) {
  const d = new Date(Number(ms) || Date.now());
  const p = (x) => (x < 10 ? "0" : "") + x;
  return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + "T" + p(d.getHours()) + ":" + p(d.getMinutes());
}

function lessonRow(l, i) {
  return '<div class="lesson-item" data-li="' + i + '">' +
    '<div class="lh"><span class="n">' + (i + 1) + '</span>' +
    '<b>' + esc(l.title || "درس جديد") + '</b>' +
    '<button class="del" data-ldel="' + i + '" title="حذف الدرس">' + icon("trash", 15) + '</button></div>' +
    '<div class="grid">' +
    '<input class="input" data-lf="title" data-li="' + i + '" placeholder="عنوان الدرس" value="' + esc(l.title || "") + '">' +
    '<div class="row2">' +
    '<input class="input" data-lf="weekLabel" data-li="' + i + '" placeholder="الأسبوع الأول" value="' + esc(l.weekLabel || "") + '">' +
    '<input class="input ltr" data-lf="youtubeUrl" data-li="' + i + '" placeholder="رابط يوتيوب" value="' + esc(l.youtubeUrl || "") + '">' +
    '</div></div></div>';
}

function paintLessons() {
  const box = $("#lessonList");
  if (!box) return;
  box.innerHTML = ST.lessons.length
    ? ST.lessons.map(lessonRow).join("")
    : '<p class="mini-row" style="justify-content:center;color:var(--mut)">مفيش دروس — دوس «إضافة درس»</p>';
  $$("[data-ldel]", box).forEach((b) => b.onclick = () => {
    ST.lessons.splice(Number(b.dataset.ldel), 1);
    paintLessons();
  });
  $$("[data-lf]", box).forEach((inp) => inp.oninput = () => {
    const l = ST.lessons[Number(inp.dataset.li)];
    if (l) l[inp.dataset.lf] = inp.value;
  });
}

export function closeEditor() {
  $("#scrim").classList.remove("on");
  $("#drawer").classList.remove("on");
  ST.editing = null;
}

function openEditor(course) {
  const c = course ? JSON.parse(JSON.stringify(course)) : {
    id: Date.now(), title: "", desc: "", instructor: "منظم", priceType: "free", priceAmount: 0,
    passScore: 70, dripEnabled: false, publishAt: Date.now(), coverImage: "", lessons: []
  };
  ST.editing = c;
  ST.lessons = lessonsOf(c).map((l) => Object.assign({}, l));
  if (!ST.lessons.length) ST.lessons.push({ id: "les_" + Date.now() + "_0", title: "", weekLabel: "الأسبوع الأول", youtubeUrl: "" });

  const isNew = !course;
  const sched = c.publishAt && Number(c.publishAt) > Date.now();

  $("#drawerHead").innerHTML =
    '<div class="av brand">' + icon("book", 18) + '</div>' +
    '<div class="id"><b>' + (isNew ? "كورس جديد" : "تعديل الكورس") + '</b>' +
    '<span>' + esc(c.title || "لسه من غير عنوان") + '</span></div>' +
    '<button class="icon-btn" id="edClose" aria-label="إغلاق">' + icon("x", 16) + '</button>';

  $("#drawerBody").innerHTML =
    '<div class="field2"><label>اسم الكورس</label>' +
    '<input class="input" id="fTitle" placeholder="مثال: كورس الامتحان التأسيسي" value="' + esc(c.title || "") + '"></div>' +

    '<div class="field2"><label>وصف قصير</label>' +
    '<textarea class="input" id="fDesc" placeholder="تأسيس شامل + ملازم + كويزات">' + esc(c.desc || "") + '</textarea></div>' +

    '<div class="row2">' +
    '<div class="field2"><label>المدرّس</label><input class="input" id="fInstructor" value="' + esc(c.instructor || "منظم") + '"></div>' +
    '<div class="field2"><label>درجة النجاح %</label><input class="input ltr" id="fPass" type="number" min="0" max="100" value="' + (Number(c.passScore) || 70) + '"></div>' +
    '</div>' +

    '<div class="row2">' +
    '<div class="field2"><label>السعر</label><select class="input" id="fPriceType">' +
    '<option value="free"' + (c.priceType !== "paid" ? " selected" : "") + '>مجاني</option>' +
    '<option value="paid"' + (c.priceType === "paid" ? " selected" : "") + '>مدفوع</option></select></div>' +
    '<div class="field2"><label>المبلغ (ج.م)</label><input class="input ltr" id="fPrice" type="number" min="0" value="' + (Number(c.priceAmount) || 0) + '"></div>' +
    '</div>' +

    '<div class="field2"><label>صورة الغلاف</label>' +
    '<input class="input ltr" id="fCoverUrl" placeholder="رابط صورة (اختياري)" value="' + esc(/^https?:/.test(String(c.coverImage || "")) ? c.coverImage : "") + '">' +
    '<div style="display:flex;align-items:center;gap:8px;margin-top:7px">' +
    '<label class="btn sm" style="cursor:pointer">ارفع صورة<input type="file" id="fCoverFile" accept="image/*" style="display:none"></label>' +
    '<span class="hint" id="coverNote" style="margin:0">' + (c.coverImage ? "في صورة محفوظة" : "من غير صورة") + '</span>' +
    '</div></div>' +

    '<div class="field2"><label>النشر</label><select class="input" id="fPubMode">' +
    '<option value="now"' + (!sched ? " selected" : "") + '>ينشر فورًا</option>' +
    '<option value="later"' + (sched ? " selected" : "") + '>في معاد محدد</option></select>' +
    '<div id="pubTimeWrap" style="margin-top:8px;' + (sched ? "" : "display:none") + '">' +
    '<input class="input ltr" type="datetime-local" id="fPubTime" value="' + dtLocal(sched ? c.publishAt : Date.now() + 3600000) + '">' +
    '<div class="hint">الكورس بيفضل مخفي عن الطلبة لحد المعاد ده.</div></div></div>' +

    '<div class="editor-sec"><h4>الدروس <span class="pill soft">' + ST.lessons.length + '</span></h4>' +
    '<div id="lessonList"></div>' +
    '<button class="btn sm" id="addLesson" style="width:100%;margin-top:6px">+ إضافة درس</button>' +
    '<div class="hint" style="margin-top:8px">الفيديو بيربط من يوتيوب في النسخة دي. رفع الملفات (فيديو/ملزمة) لسه من المنصة نفسها.</div>' +
    '</div>';

  $("#drawerFoot").innerHTML =
    '<button class="btn primary" id="saveCourse" style="flex:1">' + (isNew ? "انشر الكورس" : "حفظ التعديلات") + '</button>' +
    (isNew ? "" : '<button class="btn danger" id="delCourse">حذف</button>');

  $("#scrim").classList.add("on");
  $("#drawer").classList.add("on");
  $("#scrim").onclick = closeEditor;
  $("#edClose").onclick = closeEditor;

  paintLessons();
  $("#addLesson").onclick = () => {
    ST.lessons.push({ id: "les_" + Date.now() + "_" + ST.lessons.length, title: "", weekLabel: "الأسبوع " + (ST.lessons.length + 1), youtubeUrl: "" });
    paintLessons();
    const box = $("#lessonList");
    const inp = box.querySelector('.lesson-item:last-child input[data-lf="title"]');
    if (inp) inp.focus();
  };
  $("#fPubMode").onchange = (e) => {
    $("#pubTimeWrap").style.display = e.target.value === "later" ? "" : "none";
  };
  $("#fCoverFile").onchange = async (e) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    $("#coverNote").textContent = "بنضغط الصورة…";
    try {
      const data = await shrinkImage(f, 900, 0.82);
      ST.editing.coverImage = data;
      $("#coverNote").textContent = "الصورة اتجهزت (" + Math.round(data.length / 1024) + " كيلو)";
    } catch (err) {
      $("#coverNote").textContent = "مش قادر أقرا الصورة";
    }
  };
  $("#saveCourse").onclick = () => save(c);
  const del = $("#delCourse");
  if (del) del.onclick = () => removeCourse(c);
}

function shrinkImage(file, maxSide, quality) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const sc = Math.min(1, maxSide / Math.max(img.width, img.height));
      const cv = document.createElement("canvas");
      cv.width = Math.round(img.width * sc);
      cv.height = Math.round(img.height * sc);
      cv.getContext("2d").drawImage(img, 0, 0, cv.width, cv.height);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL("image/jpeg", quality));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("bad image")); };
    img.src = url;
  });
}

async function save(base) {
  const c = Object.assign({}, base);
  c.title = String($("#fTitle").value || "").trim();
  c.desc = String($("#fDesc").value || "").trim();
  c.instructor = String($("#fInstructor").value || "").trim() || "منظم";
  c.passScore = Math.max(0, Math.min(100, parseInt($("#fPass").value, 10) || 70));
  c.priceType = $("#fPriceType").value === "paid" ? "paid" : "free";
  c.priceAmount = c.priceType === "paid" ? (parseFloat($("#fPrice").value) || 0) : 0;
  c.dripEnabled = !!c.dripEnabled;

  const url = String($("#fCoverUrl").value || "").trim();
  if (url) c.coverImage = url;
  if (String(c.coverImage || "").length > 250000) { toast("الصورة كبيرة — اختار صورة أصغر", "bad"); return; }

  const mode = $("#fPubMode").value;
  if (mode === "later") {
    const v = $("#fPubTime").value;
    if (!v) { toast("اختار معاد النشر", "bad"); return; }
    c.publishAt = new Date(v).getTime();
    if (!c.publishAt || c.publishAt < Date.now()) { toast("المعاد لازم يكون في المستقبل", "bad"); return; }
  } else {
    c.publishAt = Date.now();
  }

  if (!c.title) { toast("اكتب اسم الكورس", "bad"); return; }

  const lessons = [];
  ST.lessons.forEach((l, i) => {
    const title = String(l.title || "").trim();
    if (!title) return;
    const out = Object.assign({}, l, {
      id: l.id || ("les_" + Date.now() + "_" + i),
      title,
      weekLabel: String(l.weekLabel || "").trim() || ("الأسبوع " + (i + 1)),
      videoSourceType: l.videoBlobKey || l.videoUrl ? (l.videoSourceType || "storage") : "youtube",
      youtubeUrl: String(l.youtubeUrl || "").trim()
    });
    lessons.push(out);
  });
  if (!lessons.length) { toast("ضيف درس واحد على الأقل", "bad"); return; }
  c.lessons = lessons;

  const btn = $("#saveCourse");
  btn.disabled = true;
  btn.innerHTML = '<span class="spin"></span> بنحفظ…';
  const ok = await writePath("yousry_platform_courses/" + c.id, c);
  btn.disabled = false;
  if (!ok) { btn.textContent = "حاول تاني"; return; }

  toast(c.publishAt > Date.now() ? "الكورس اتجدول — هيظهر " + fmtDate(c.publishAt) : "الكورس اتنشر وظهر للطلبة", "ok");
  closeEditor();
  await loadCourses();
}

async function removeCourse(c) {
  if (!c) return;
  if (!confirm("تحذف كورس «" + (c.title || "") + "»؟ هيتمسح من عند الطلبة كلهم.")) return;
  const ok = await writePath("yousry_platform_courses/" + c.id, null);
  if (!ok) return;
  toast("الكورس اتمسح", "ok");
  closeEditor();
  await loadCourses();
}

/* ---------------- mount ---------------- */
async function loadCourses() {
  const raw = await readPath("yousry_platform_courses");
  ST.list = toList(raw);
  renderChips();
  renderGrid();
}

export async function mountCourses(session) {
  const me = session;
  if (me && me.email) {
    const box = $("#meMail"); if (box) box.textContent = me.email;
    const ini = $("#meAv"); if (ini) ini.textContent = initial(me.email);
  }
  await loadCourses();
  if (!mountCourses._watching) {
    mountCourses._watching = true;
    watchPath("yousry_platform_courses", (raw) => { ST.list = toList(raw); renderChips(); renderGrid(); });
  }
  $("#newCourse").onclick = () => openEditor(null);
  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeEditor(); });
}
