/* ============================================================
   منظم — لوحة الإدارة / بنك الأسئلة
   يكتب في: yousry_question_bank/books/<bookId>
   نفس شكل EXAM_BANK_DATA اللي منشئ الامتحانات بيقرا منه:
   {id, subject, name, units:[{id,name,lessons:[{id,name,questions:[{id,q,options[4],correct,exp}]}]}]}
   ============================================================ */

import {
  $, $$, esc, toast, icon, readPath, writePath
} from "./app.js";

const ST = { books: {}, book: "", unit: "", lesson: "", q: "", editing: null, open: false };
const uid = (p) => p + "-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const bookList = () => Object.values(ST.books || {});
const curBook = () => ST.books[ST.book] || null;
const units = (b) => (b && Array.isArray(b.units) ? b.units : []);
const curUnit = () => units(curBook()).find((u) => u.id === ST.unit) || null;
const lessons = (u) => (u && Array.isArray(u.lessons) ? u.lessons : []);
const curLesson = () => lessons(curUnit()).find((l) => l.id === ST.lesson) || null;
const qs = () => (curLesson() && Array.isArray(curLesson().questions) ? curLesson().questions : []);

export async function mountQuestions(user) {
  $("#qShell").innerHTML =
    '<div class="panel" style="margin-bottom:14px"><div class="panel-head"><h2>بنك الأسئلة</h2>' +
    '<span class="hint" id="qCount">—</span></div>' +
    '<div class="grid">' +
    '<div class="row2">' +
    '<div class="field2"><label>المادة / الكتاب</label><select class="input" id="qBook"></select></div>' +
    '<div class="field2"><label>الوحدة</label><select class="input" id="qUnit"></select></div>' +
    '</div>' +
    '<div class="row2">' +
    '<div class="field2"><label>الدرس</label><select class="input" id="qLesson"></select></div>' +
    '<div class="field2"><label>بحث في الأسئلة</label><input class="input" id="qSearch" placeholder="اكتب كلمة من السؤال…"></div>' +
    '</div>' +
    '<div class="q-tools">' +
    '<button class="btn sm ghost" id="qAddBook">' + icon("plus", 15) + ' كتاب</button>' +
    '<button class="btn sm ghost" id="qAddUnit">' + icon("plus", 15) + ' وحدة</button>' +
    '<button class="btn sm ghost" id="qAddLesson">' + icon("plus", 15) + ' درس</button>' +
    '<span style="flex:1"></span>' +
    '<button class="btn primary sm" id="qNew">' + icon("plus", 15) + ' سؤال جديد</button>' +
    '</div></div></div>' +
    '<section class="panel" id="qEditorPanel" style="margin-bottom:14px;display:none"></section>' +
    '<section class="panel"><div class="panel-head"><h2>الأسئلة</h2><span class="hint" id="qListHint"></span></div>' +
    '<div id="qList"></div></section>';

  await load();
  $("#qBook").onchange = () => { ST.book = $("#qBook").value; ST.unit = ""; ST.lesson = ""; paintSelectors(); paintList(); };
  $("#qUnit").onchange = () => { ST.unit = $("#qUnit").value; ST.lesson = ""; paintSelectors(); paintList(); };
  $("#qLesson").onchange = () => { ST.lesson = $("#qLesson").value; paintList(); };
  $("#qSearch").oninput = () => { ST.q = $("#qSearch").value.trim(); paintList(); };
  $("#qNew").onclick = () => openEditor(null);
  $("#qAddBook").onclick = () => addNode("book");
  $("#qAddUnit").onclick = () => addNode("unit");
  $("#qAddLesson").onclick = () => addNode("lesson");
}

async function load() {
  const data = await readPath("yousry_question_bank/books");
  ST.books = data && typeof data === "object" ? data : {};
  const first = bookList()[0];
  if (!ST.book && first) ST.book = first.id;
  if (ST.book && !ST.books[ST.book]) ST.book = first ? first.id : "";
  paintSelectors(); paintList();
}

function paintSelectors() {
  const b = curBook();
  $("#qBook").innerHTML = bookList().length
    ? bookList().map((x) => '<option value="' + esc(x.id) + '"' + (x.id === ST.book ? " selected" : "") + '>' + esc(x.name || x.id) + '</option>').join("")
    : '<option value="">مفيش كتب لسه</option>';
  const us = units(b);
  if (!ST.unit && us[0]) ST.unit = us[0].id;
  $("#qUnit").innerHTML = us.length
    ? us.map((u) => '<option value="' + esc(u.id) + '"' + (u.id === ST.unit ? " selected" : "") + '>' + esc(u.name || "وحدة") + '</option>').join("")
    : '<option value="">—</option>';
  const ls = lessons(curUnit());
  if (!ST.lesson && ls[0]) ST.lesson = ls[0].id;
  $("#qLesson").innerHTML = ls.length
    ? ls.map((l) => '<option value="' + esc(l.id) + '"' + (l.id === ST.lesson ? " selected" : "") + '>' + esc(l.name || "درس") + '</option>').join("")
    : '<option value="">—</option>';
}

function paintList() {
  const box = $("#qList");
  if (!box) return;
  const all = qs();
  const term = ST.q.toLowerCase();
  const list = term ? all.filter((q) => String(q.q || "").toLowerCase().includes(term)) : all;
  $("#qCount").textContent = all.length + " سؤال في الدرس ده";
  $("#qListHint").textContent = term ? list.length + " نتيجة" : "";

  if (!curBook()) {
    box.innerHTML = '<p class="empty"><b>البنك فاضي</b><span>دوس «سؤال جديد» وهيتعمل «بنك المنصة» أوتوماتيك، أو «+ كتاب» لو عايز تنظمه بمادة وكتاب.</span></p>';
    return;
  }
  if (!list.length) {
    box.innerHTML = '<p class="empty"><b>مفيش أسئلة هنا</b><span>' +
      (term ? "مفيش نتيجة للبحث ده." : "دوس «سؤال جديد» وتكتب السؤال وأربع اختيارات والإجابة الصح.") + '</span></p>';
    return;
  }
  box.innerHTML = list.map((q) => {
    const i = all.indexOf(q);
    return '<div class="q-row">' +
      '<div class="q-main"><b>' + esc(q.q || "") + '</b>' +
      '<div class="q-opts">' + (q.options || []).map((o, k) =>
        '<span class="q-opt' + (k === Number(q.correct) ? " ok" : "") + '">' + esc(o) + '</span>').join("") + '</div>' +
      (q.exp ? '<p class="q-exp">' + esc(q.exp) + '</p>' : '') + '</div>' +
      '<div class="q-acts">' +
      '<button class="btn sm ghost" data-qedit="' + i + '">تعديل</button>' +
      '<button class="btn sm ghost danger" data-qdel="' + i + '">حذف</button></div>' +
      '</div>';
  }).join("");

  $$("[data-qedit]", box).forEach((b) => b.onclick = () => openEditor(Number(b.dataset.qedit)));
  $$("[data-qdel]", box).forEach((b) => b.onclick = async () => {
    const i = Number(b.dataset.qdel);
    const q = qs()[i];
    if (!q || !confirm("تحذف السؤال ده؟")) return;
    curLesson().questions.splice(i, 1);
    if (await save()) { toast("السؤال اتمسح", "ok"); paintList(); }
    else { curLesson().questions.splice(i, 0, q); }
  });
}

function openEditor(i) {
  const panel = $("#qEditorPanel");
  const q = i == null ? { q: "", options: ["", "", "", ""], correct: 0, exp: "" } : qs()[i];
  ST.editing = i == null ? "new" : i;
  panel.style.display = "";
  panel.innerHTML =
    '<div class="panel-head"><h2>' + (i == null ? "سؤال جديد" : "تعديل السؤال") + '</h2>' +
    '<span class="hint">' + esc((curLesson() || {}).name || "") + '</span></div>' +
    '<div class="grid">' +
    '<div class="field2"><label>السؤال</label><textarea class="input" id="qfQ" rows="2">' + esc(q.q || "") + '</textarea></div>' +
    [0, 1, 2, 3].map((k) =>
      '<div class="field2 q-optfield"><label>الاختيار ' + (k + 1) + '</label>' +
      '<div class="q-optrow"><input class="input" id="qfO' + k + '" value="' + esc((q.options || [])[k] || "") + '">' +
      '<label class="q-correct"><input type="radio" name="qcorrect" value="' + k + '"' + (Number(q.correct) === k ? " checked" : "") + '> صح</label></div></div>').join("") +
    '<div class="field2"><label>التعليل (اختياري)</label><textarea class="input" id="qfExp" rows="2">' + esc(q.exp || "") + '</textarea></div>' +
    '</div>' +
    '<div class="msg-actions"><button class="btn ghost" id="qfCancel">إلغاء</button>' +
    '<button class="btn primary" id="qfSave">' + (i == null ? "ضيف السؤال" : "حفظ التعديل") + '</button></div>';
  panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
  $("#qfCancel").onclick = () => { panel.style.display = "none"; ST.editing = null; };
  $("#qfSave").onclick = () => saveQuestion(i);
}

function ensurePath() {
  if (!curBook()) {
    const id = uid("bk");
    ST.books[id] = { id, subject: "general", name: "بنك المنصة", units: [] };
    ST.book = id; ST.unit = ""; ST.lesson = "";
  }
  const b = curBook();
  b.units = Array.isArray(b.units) ? b.units : [];
  if (!curUnit()) {
    const u = { id: uid("un"), name: "أسئلة عامة", lessons: [] };
    b.units.push(u); ST.unit = u.id; ST.lesson = "";
  }
  const u = curUnit();
  u.lessons = Array.isArray(u.lessons) ? u.lessons : [];
  if (!curLesson()) {
    const l = { id: uid("ls"), name: "مراجعة", questions: [] };
    u.lessons.push(l); ST.lesson = l.id;
  }
  return curLesson();
}

async function saveQuestion(i) {
  if (!curLesson()) ensurePath();
  const text = $("#qfQ").value.trim();
  const options = [0, 1, 2, 3].map((k) => $("#qfO" + k).value.trim());
  const correct = Number((document.querySelector('input[name="qcorrect"]:checked') || {}).value || 0);
  const exp = $("#qfExp").value.trim();
  if (text.length < 6) { toast("اكتب السؤال كامل", "bad"); return; }
  if (options.some((o) => !o)) { toast("لازم أربع اختيارات كلها مليانة", "bad"); return; }
  const q = { id: (i == null ? uid("q") : (qs()[i] || {}).id) || uid("q"), q: text, options, correct, exp };
  if (i == null) curLesson().questions.push(q);
  else curLesson().questions[i] = Object.assign({}, qs()[i], q);
  const btn = $("#qfSave"); btn.disabled = true; btn.textContent = "بيحفظ…";
  const ok = await save();
  btn.disabled = false; btn.textContent = i == null ? "ضيف السؤال" : "حفظ التعديل";
  if (!ok) return;
  toast(i == null ? "السؤال اتضاف" : "التعديل اتحفظ", "ok");
  $("#qEditorPanel").style.display = "none";
  ST.editing = null;
  paintSelectors(); paintList();
}

async function save() {
  const b = curBook();
  if (!b) return false;
  b.updatedAt = Date.now();
  return await writePath("yousry_question_bank/books/" + b.id, b);
}

async function addNode(kind) {
  const label = kind === "book" ? "اسم الكتاب (مثال: الكيمياء — بنك المنهج)" : kind === "unit" ? "اسم الوحدة" : "اسم الدرس";
  const name = prompt(label);
  if (!name) return;
  const b = curBook();
  if (kind === "book") {
    const subject = prompt("المادة (chemistry / physics / biology / arabic / english)") || "general";
    const id = uid("bk");
    ST.books[id] = { id, subject, name, units: [] };
    ST.book = id; ST.unit = ""; ST.lesson = "";
    await writePath("yousry_question_bank/books/" + id, ST.books[id]);
  } else if (kind === "unit") {
    if (!b) { toast("اعمل كتاب الأول", "bad"); return; }
    const u = { id: uid("un"), name, lessons: [] };
    b.units = Array.isArray(b.units) ? b.units : [];
    b.units.push(u); ST.unit = u.id; ST.lesson = "";
    await save();
  } else {
    const u = curUnit();
    if (!u) { toast("اعمل وحدة الأول", "bad"); return; }
    const l = { id: uid("ls"), name, questions: [] };
    u.lessons = Array.isArray(u.lessons) ? u.lessons : [];
    u.lessons.push(l); ST.lesson = l.id;
    await save();
  }
  paintSelectors(); paintList();
}
