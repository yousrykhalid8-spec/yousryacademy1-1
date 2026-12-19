/* ============================================================
   منظم — لوحة الإدارة (shared module)
   Firebase: yousrychat (same project as the student platform)
   ============================================================ */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js";
import {
  getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged,
  sendPasswordResetEmail, setPersistence, browserLocalPersistence
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-auth.js";
import {
  getDatabase, ref, get, update, set, remove, onValue
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-database.js";
import {
  getStorage, ref as sRef, uploadBytesResumable, getDownloadURL, deleteObject
} from "https://www.gstatic.com/firebasejs/11.6.1/firebase-storage.js";

export const firebaseConfig = {
  apiKey: "AIzaSyD375zj4KGittFjn7YEWgnWNScHCJ05zog",
  authDomain: "yousrychat.firebaseapp.com",
  databaseURL: "https://yousrychat-default-rtdb.firebaseio.com",
  projectId: "yousrychat",
  storageBucket: "yousrychat.firebasestorage.app",
  messagingSenderId: "460132050718",
  appId: "1:460132050718:web:224eb6a88439c8fb634b0f"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getDatabase(app);
export const storage = getStorage(app);
try { setPersistence(auth, browserLocalPersistence).catch(() => {}); } catch (e) {}

/* ---------------- helpers ---------------- */
export const $ = (s, r) => (r || document).querySelector(s);
export const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

export const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) =>
  ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

export const fmtDate = (t) => {
  const n = Number(t) || 0;
  if (!n) return "—";
  const d = new Date(n);
  const p = (x) => (x < 10 ? "0" : "") + x;
  return p(d.getDate()) + "/" + p(d.getMonth() + 1) + "/" + d.getFullYear() + " · " + p(d.getHours()) + ":" + p(d.getMinutes());
};

const plural = (n, one, two, few, many) => {
  if (n === 1) return one;
  if (n === 2) return two;
  if (n >= 3 && n <= 10) return n + " " + few;
  return n + " " + many;
};

export const ago = (t) => {
  const n = Number(t) || 0;
  if (!n) return "—";
  const s = Math.max(0, Math.floor((Date.now() - n) / 1000));
  if (s < 90) return "دلوقتي";
  if (s < 3600) return plural(Math.floor(s / 60), "دقيقة", "دقيقتين", "دقايق", "دقيقة");
  if (s < 86400) return plural(Math.floor(s / 3600), "ساعة", "ساعتين", "ساعات", "ساعة");
  if (s < 2592000) return plural(Math.floor(s / 86400), "يوم", "يومين", "أيام", "يوم");
  if (s < 31536000) return plural(Math.floor(s / 2592000), "شهر", "شهرين", "شهور", "شهر");
  return plural(Math.floor(s / 31536000), "سنة", "سنتين", "سنين", "سنة");
};

export const initial = (name) => {
  const s = String(name || "").trim();
  return s ? s.charAt(0) : "؟";
};

let toastTimer = null;
export function toast(msg, kind) {
  let el = $("#toast");
  if (!el) {
    el = document.createElement("div");
    el.id = "toast";
    el.className = "toast";
    document.body.appendChild(el);
  }
  el.className = "toast" + (kind ? " " + kind : "");
  el.innerHTML = (kind === "bad" ? icon("alert", 16) : kind === "ok" ? icon("check", 16) : "") +
    "<span>" + esc(msg) + "</span>";
  requestAnimationFrame(() => el.classList.add("on"));
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove("on"), kind === "bad" ? 6000 : 3600);
}

/* small inline icon set (no emoji anywhere in the UI) */
const PATHS = {
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/>',
  device: '<rect x="5" y="2" width="14" height="20" rx="2.5"/><path d="M11 18h2"/>',
  pulse: '<path d="M3 12h4l2.5-6 4 12 2.5-6h5"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/>',
  ticket: '<path d="M3 9a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2 2 2 0 0 0 0 4 2 2 0 0 1-2 2H5a2 2 0 0 1-2-2 2 2 0 0 0 0-4z"/><path d="M13 7v2M13 13v2M13 17v2"/>',
  megaphone: '<path d="M3 11v2a1 1 0 0 0 1 1h2l4 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M16 8a4 4 0 0 1 0 8"/><path d="M19 5a8 8 0 0 1 0 14"/>',
  alert: '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4"/><path d="M12 17h.01"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 8.9 19a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 5 8.9a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9.6a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  check: '<path d="M20 6 9 17l-5-5"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  chevron: '<path d="m15 18-6-6 6-6"/>',
  refresh: '<path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  trash: '<path d="M3 6h18"/><path d="M8 6V4h8v2"/><path d="M19 6l-1 14H6L5 6"/><path d="M10 11v5M14 11v5"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  video: '<rect x="2" y="6" width="14" height="12" rx="3"/><path d="m22 8-6 4 6 4V8Z"/>',
  file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8Z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13"/><circle cx="4" cy="6" r="1"/><circle cx="4" cy="12" r="1"/><circle cx="4" cy="18" r="1"/>'
};
export function icon(name, size) {
  const s = size || 18;
  return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
    'stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
    (PATHS[name] || "") + "</svg>";
}

/* ---------------- auth ---------------- */
export function authError(e) {
  const c = (e && e.code) || "";
  const map = {
    "auth/invalid-credential": "الإيميل أو كلمة السر غلط.",
    "auth/wrong-password": "كلمة السر غلط.",
    "auth/user-not-found": "مفيش حساب بالإيميل ده.",
    "auth/invalid-email": "الإيميل مش مكتوب صح.",
    "auth/too-many-requests": "محاولات كتير — استنى دقيقتين وجرّب.",
    "auth/network-request-failed": "النت وقع — جرّب تاني.",
    "auth/user-disabled": "الحساب متوقف.",
    "auth/operation-not-allowed": "الدخول بالإيميل مش مفعّل في المشروع."
  };
  return map[c] || ((e && e.message) || "حصل خطأ") + (c ? " (" + c + ")" : "");
}

export function dbError(e) {
  const m = String((e && e.message) || e || "");
  if (/permission_denied|PERMISSION_DENIED/i.test(m)) {
    return "قاعدة البيانات رفضت الكتابة — لازم تدخل بحساب صاحب المنصة (إيميل وكلمة سر).";
  }
  return m || "حصل خطأ";
}

/* ---------------- files (Firebase Storage) ---------------- */
export const MAX_MB = { video: 200, pdf: 25 };

export function fileError(e) {
  const m = String((e && (e.code || e.message)) || e || "");
  if (/unauthorized|permission/i.test(m)) {
    return "التخزين رفض الرفع — محتاج صلاحية الكتابة في قواعد Storage للحساب ده (storage.rules).";
  }
  if (/quota/i.test(m)) return "مساحة التخزين خلصت في المشروع.";
  if (/canceled/i.test(m)) return "الرفع اتلغى.";
  if (/retry-limit|network/i.test(m)) return "النت قطع أثناء الرفع — جرّب تاني.";
  return m || "الرفع فشل";
}

export function checkFile(file, kind) {
  const isVideo = kind === "video";
  const okType = isVideo
    ? /^video\//.test(file.type) || /\.(mp4|webm|mov|m4v)$/i.test(file.name)
    : file.type === "application/pdf" || /\.pdf$/i.test(file.name);
  if (!okType) {
    return isVideo ? "الملف لازم يكون فيديو (MP4 أو WebM أو MOV)." : "الملف لازم يكون PDF.";
  }
  const mb = file.size / 1048576;
  if (mb > (isVideo ? MAX_MB.video : MAX_MB.pdf)) {
    return "الملف كبير: " + mb.toFixed(1) + " ميجا، والحد " + (isVideo ? MAX_MB.video : MAX_MB.pdf) + " ميجا.";
  }
  return "";
}

/* uploads with progress; returns {url, path, name, size, type} */
export function uploadFile(path, file, onProgress) {
  return new Promise((resolve, reject) => {
    const task = uploadBytesResumable(sRef(storage, path), file, { contentType: file.type || "application/octet-stream" });
    task.on("state_changed",
      (snap) => { if (onProgress) onProgress(Math.round((snap.bytesTransferred / snap.totalBytes) * 100)); },
      (err) => reject(err),
      async () => {
        try {
          const url = await getDownloadURL(task.snapshot.ref);
          resolve({ url, path, name: file.name, size: file.size, type: file.type });
        } catch (e) { reject(e); }
      });
    return task;
  });
}

export async function removeFile(path) {
  if (!path) return true;
  try { await deleteObject(sRef(storage, path)); return true; }
  catch (e) { return /not-found|object-not-found/i.test(String(e && e.code)); }
}

/* ---------------- CSV export (Excel-safe, UTF-8 BOM) ---------------- */
export function downloadCSV(filename, headers, rows) {
  const cell = (v) => {
    const t = String(v == null ? "" : v);
    return /[",\r\n]/.test(t) ? '"' + t.replace(/"/g, '""') + '"' : t;
  };
  const body = [headers].concat(rows).map((r) => r.map(cell).join(",")).join("\r\n");
  const blob = new Blob(["\uFEFF" + body], { type: "text/csv;charset=utf-8;" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
  toast("الملف اتنزل — " + rows.length + " صف", "ok");
}

/* ---------------- audit log ---------------- */
export async function audit(action, detail) {
  const at = Date.now();
  const by = (auth.currentUser && auth.currentUser.email) || "admin";
  try {
    await set(ref(db, "settings/platform/auditLog/" + at + "_" + Math.random().toString(36).slice(2, 6)),
      { at, action: String(action || ""), detail: String(detail || ""), by });
    return true;
  } catch (e) { return false; }
}

export const signIn = (email, pass) => signInWithEmailAndPassword(auth, email, pass);
export const signOutNow = () => signOut(auth);
export const resetPassword = (email) => sendPasswordResetEmail(auth, email);
export const currentUser = () => auth.currentUser;
export const onUser = (cb) => onAuthStateChanged(auth, cb);

export async function pinHash(v) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("ysr::" + String(v || "")));
  return Array.from(new Uint8Array(buf)).map((b) => ("0" + b.toString(16)).slice(-2)).join("");
}

export const PIN_OK_KEY = "mz_admin_pin_ok_v1";
export const PIN_TTL = 12 * 60 * 60 * 1000;

export function pinUnlocked() {
  try {
    const raw = localStorage.getItem(PIN_OK_KEY);
    if (!raw) return false;
    const o = JSON.parse(raw);
    return o && Number(o.at) && Date.now() - Number(o.at) < PIN_TTL;
  } catch (e) { return false; }
}
export function markPinOk() {
  try { localStorage.setItem(PIN_OK_KEY, JSON.stringify({ at: Date.now() })); } catch (e) {}
}
export function clearPinOk() {
  try { localStorage.removeItem(PIN_OK_KEY); } catch (e) {}
}

/* ---------------- data ---------------- */
export const PERMS = [
  { k: "addUsers", label: "موافقة ورفض الحسابات", hint: "يقدر يقبل أو يرفض طلبات التسجيل" },
  { k: "viewSchedules", label: "يشوف الجداول", hint: "جداول المذاكرة والحصص" },
  { k: "viewProgress", label: "يشوف التقدم", hint: "نسبة إنجاز كل طالب" },
  { k: "viewStudentDetails", label: "يشوف تفاصيل الطلبة", hint: "الاسم والإيميل والتليفون" },
  { k: "sendNotifs", label: "يبعت إشعارات", hint: "رسالة لكل الطلبة أو لواحد" },
  { k: "replyMessages", label: "يوافق على رسايل الغرفة", hint: "قبل ما تظهر في الشات" },
  { k: "viewNotes", label: "يشوف ملاحظات الطلبة", hint: "الملاحظات اللي الطلبة بترفعها" }
];

export async function readPath(path) {
  try {
    const s = await get(ref(db, path));
    return s.exists() ? s.val() : null;
  } catch (e) { return null; }
}

export function watchPath(path, cb) {
  try { return onValue(ref(db, path), (s) => cb(s.exists() ? s.val() : null)); } catch (e) { return () => {}; }
}

export async function writePath(path, value) {
  try {
    if (value === null) await remove(ref(db, path));
    else await set(ref(db, path), value);
    return true;
  } catch (e) { toast(dbError(e), "bad"); return false; }
}

export async function updatePath(path, patch) {
  try { await update(ref(db, path), patch); return true; }
  catch (e) { toast(dbError(e), "bad"); return false; }
}

/* ---------------- accounts screen ---------------- */
const STATE = {
  users: {}, devices: {}, enrollments: {}, courses: {}, perms: {}, assistants: {},
  settings: {}, rejected: {},
  filter: "all", q: "", openUid: null
};
const PLATFORM_OWNER_UID = "GCdFWn1rXmV0bMhdTyJYd5Hcvdm2";
function isPlatformOwner(user) {
  const u = user || currentUser();
  if (!u || !u.uid) return false;
  return String(u.uid) === PLATFORM_OWNER_UID || String((STATE.settings || {}).ownerUid || "") === String(u.uid);
}
function canModerateAccounts(user) {
  const u = user || currentUser();
  if (!u || !u.uid) return false;
  if (isPlatformOwner(u)) return true;
  return (STATE.users[u.uid] || {}).isAdmin === true && (STATE.perms[u.uid] || {}).addUsers === true;
}

export const roleOf = (uid) => {
  const owner = String((STATE.settings || {}).ownerUid || "");
  if (owner && owner === uid) return { t: "صاحب المنصة", c: "owner" };
  if ((STATE.users[uid] || {}).isAdmin === true) return { t: "مدير", c: "owner" };
  if (STATE.assistants && STATE.assistants[uid]) return { t: "مشرف", c: "role" };
  return { t: "طالب", c: "role" };
};

export const statusOf = (u) => {
  const s = (u || {}).status;
  if (s === "approved") return { k: "approved", t: "مقبول", c: "ok" };
  if (s === "rejected") return { k: "rejected", t: "مرفوض", c: "no" };
  if (s === "blocked") return { k: "blocked", t: "محظور", c: "no" };
  return { k: "pending", t: "قيد الموافقة", c: "wait" };
};

export function lastSeenOf(uid) {
  const u = STATE.users[uid] || {};
  let t = Number((u.activity || {}).lastSeen) || 0;
  Object.values(u.pushTokens || {}).forEach((d) => { t = Math.max(t, Number((d || {}).at) || 0); });
  Object.keys(STATE.devices || {}).forEach((k) => {
    const d = STATE.devices[k] || {};
    if (d.studentName && String(d.studentName) === String(u.name || "")) t = Math.max(t, Number(d.lastSeen) || 0);
  });
  return t;
}

export function userDevices(uid) {
  const u = STATE.users[uid] || {};
  const out = [];
  Object.keys(u.pushTokens || {}).forEach((k) => {
    const t = u.pushTokens[k] || {};
    out.push({ id: t.device || k, at: Number(t.at) || 0, ua: t.ua || "" });
  });
  Object.keys(STATE.devices || {}).forEach((k) => {
    const d = STATE.devices[k] || {};
    if (!out.some((x) => x.id === k) && d.studentName && String(d.studentName) === String(u.name || "")) {
      out.push({ id: k, at: Number(d.lastSeen) || 0, ua: d.deviceInfo || "", linked: true });
    }
  });
  return out;
}

function enrollmentsOf(uid) {
  const devs = userDevices(uid).map((d) => d.id);
  const out = [];
  Object.keys(STATE.enrollments || {}).forEach((dev) => {
    if (!devs.includes(dev)) return;
    Object.keys(STATE.enrollments[dev] || {}).forEach((cid) => {
      const e = Object.assign({ courseId: cid }, STATE.enrollments[dev][cid] || {});
      const c = (STATE.courses || {})[cid] || (Array.isArray(STATE.courses) ? STATE.courses.find((x) => x && String(x.id) === String(cid)) : null);
      if (!e.courseTitle && c && c.title) e.courseTitle = c.title;
      out.push(e);
    });
  });
  return out;
}

export function skeletonRows(n) {
  let h = "";
  for (let i = 0; i < n; i++) {
    h += '<div class="row" style="cursor:default">' +
      '<div class="who"><div class="av skel" style="border:0"></div>' +
      '<div style="flex:1"><div class="skel" style="width:' + (110 + i * 17 % 60) + 'px;margin-bottom:7px"></div>' +
      '<div class="skel" style="width:' + (150 + i * 23 % 70) + 'px;height:10px"></div></div></div>' +
      '<div class="skel" style="width:64px;height:20px"></div></div>';
  }
  return h;
}

function renderStats() {
  const ids = Object.keys(STATE.users || {});
  const c = { all: ids.length, pending: 0, approved: 0, rejected: 0 };
  ids.forEach((k) => { c[statusOf(STATE.users[k]).k]++; });
  const devs = Object.keys(STATE.devices || {});
  const online = devs.filter((k) => (STATE.devices[k] || {}).isOnlineNow).length;

  const el = $("#stats");
  if (el) {
    el.innerHTML =
      '<div class="stat accent"><div class="lbl">' + icon("clock", 13) + ' قيد الموافقة</div>' +
      '<div class="val num">' + c.pending + '<small>حساب</small></div></div>' +
      '<div class="stat"><div class="lbl">' + icon("users", 13) + ' إجمالي الحسابات</div>' +
      '<div class="val num">' + c.all + '</div></div>' +
      '<div class="stat"><div class="lbl">' + icon("check", 13) + ' مقبول</div>' +
      '<div class="val num">' + c.approved + '</div></div>' +
      '<div class="stat"><div class="lbl"><span class="dot"></span> أجهزة داخلة دلوقتي</div>' +
      '<div class="val num">' + online + '<small>من ' + devs.length + '</small></div></div>';
  }

  const chips = $("#chips");
  if (chips) {
    const items = [
      ["all", "الكل", c.all],
      ["pending", "قيد الموافقة", c.pending],
      ["approved", "مقبول", c.approved],
      ["deleted", "محذوفين", Object.keys(STATE.rejected || {}).length]
    ];
    chips.innerHTML = items.map(([k, t, n]) =>
      '<button class="chip' + (STATE.filter === k ? " on" : "") + '" data-f="' + k + '">' + t +
      ' <b>' + n + '</b></button>').join("");
    $$("[data-f]", chips).forEach((b) => b.onclick = () => { STATE.filter = b.dataset.f; renderStats(); renderList(); });
  }
}

function renderList() {
  const box = $("#list");
  if (!box) return;
  const q = STATE.q.trim().toLowerCase();
  if (STATE.filter === "deleted") { renderDeleted(q); return; }
  let ids = Object.keys(STATE.users || {});
  if (STATE.filter !== "all") ids = ids.filter((k) => statusOf(STATE.users[k]).k === STATE.filter);
  if (q) {
    ids = ids.filter((k) => {
      const u = STATE.users[k] || {};
      return (String(u.name || "") + " " + String(u.email || "") + " " + String(u.phone || "")).toLowerCase().includes(q);
    });
  }
  ids.sort((a, b) => (Number((STATE.users[b] || {}).createdAt) || 0) - (Number((STATE.users[a] || {}).createdAt) || 0));

  const count = $("#count");
  if (count) count.textContent = ids.length + " حساب";

  if (!ids.length) {
    box.innerHTML = '<div class="empty">' + icon("users", 30) +
      '<b>' + (q ? "مفيش نتايج للبحث ده" : "مفيش حسابات في القسم ده") + '</b>' +
      '<span>' + (q ? "جرّب اسم أو إيميل تاني" : "أول ما حد يسجّل هتلاقيه هنا") + '</span></div>';
    return;
  }

  box.innerHTML = ids.map((uid) => {
    const u = STATE.users[uid] || {};
    const st = statusOf(u);
    const r = roleOf(uid);
    const devs = userDevices(uid).length;
    const seen = lastSeenOf(uid);
    return '<div class="row" data-uid="' + esc(uid) + '">' +
      '<div class="who">' +
      '<div class="av' + (st.k === "pending" ? " brand" : "") + '">' + esc(initial(u.name)) + '</div>' +
      '<div class="nm"><b>' + esc(u.name || "بدون اسم") + '</b><span>' + esc(u.email || "—") + '</span></div>' +
      '</div>' +
      '<div class="meta">' +
      '<span class="pill ' + r.c + '">' + r.t + '</span>' +
      '<span class="pill soft hide-sm">' + devs + ' جهاز</span>' +
      '<span class="pill soft hide-sm">آخر ظهور ' + ago(seen) + '</span>' +
      '<span class="pill ' + st.c + '">' + st.t + '</span>' +
      '<span class="chev">' + icon("chevron", 16) + '</span>' +
      '</div></div>';
  }).join("");

  $$("[data-uid]", box).forEach((el) => el.onclick = () => openAccount(el.dataset.uid));
}

/* ---------------- drawer ---------------- */
/* ---- formatting helpers for the account view ---- */
const pad2 = (n) => (n < 10 ? "0" : "") + n;
const fmtTime = (ms) => { const d = new Date(Number(ms) || 0); return pad2(d.getHours()) + ":" + pad2(d.getMinutes()); };
const fmtDay = (ms) => { const d = new Date(Number(ms) || 0); return pad2(d.getDate()) + "/" + pad2(d.getMonth() + 1) + "/" + d.getFullYear(); };
const durTxt = (mins) => {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  if (m < 60) return m + " د";
  const h = Math.floor(m / 60), r = m % 60;
  return h + " س" + (r ? " " + r + " د" : "");
};
const shortDevice = (info) => {
  const s = String(info || "");
  if (/أندرويد|android/i.test(s)) return "أندرويد";
  if (/آيفون|iphone|ios/i.test(s)) return "آيفون";
  if (/ويندوز|windows/i.test(s)) return "ويندوز";
  if (/ماك|macintosh|mac os/i.test(s)) return "ماك";
  if (/تابلت|ipad/i.test(s)) return "تابلت";
  return s.trim().split(" ")[0] || "جهاز";
};
const waLink = (phone) => {
  let d = String(phone || "").replace(/\D/g, "");
  if (!d) return "";
  if (d.startsWith("00")) d = d.slice(2);
  else if (d.startsWith("0")) d = "20" + d.slice(1);
  return "https://wa.me/" + d;
};
const dayLabel = (ms) => {
  const d = new Date(Number(ms) || 0), now = new Date();
  const same = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (same(d, now)) return "النهارده";
  const y = new Date(now.getTime() - 86400000);
  if (same(d, y)) return "أمس";
  return fmtDay(ms);
};

export async function openAccount(uid) {
  STATE.openUid = uid;
  const u = STATE.users[uid] || {};
  const st = statusOf(u);
  const r = roleOf(uid);
  const actorIsOwner = isPlatformOwner();
  const actorCanModerate = canModerateAccounts();
  const devs = userDevices(uid);
  const enr = enrollmentsOf(uid);
  const act = u.activity || {};

  const sessions = (Array.isArray(act.sessions) ? act.sessions : Object.values(act.sessions || {}))
    .filter((x) => x && x.at)
    .map((x) => ({ at: Number(x.at), mins: Number(x.minutes) || 0, device: String(x.device || "") }))
    .sort((a, b) => b.at - a.at);

  const firstAt = sessions.length ? sessions[sessions.length - 1].at : (Number(u.createdAt) || 0);
  const lastAt = Math.max(lastSeenOf(uid), sessions.length ? sessions[0].at + sessions[0].mins * 60000 : 0);
  const weekMins = sessions.filter((x) => x.at >= Date.now() - 7 * 86400000).reduce((a, x) => a + x.mins, 0);
  const totalMins = sessions.reduce((a, x) => a + x.mins, 0);

  const lessons = Object.keys(act.lessons || {}).length;
  const aiQ = Number(act.aiQuestions) || Object.keys(act.ai || {}).length;
  const notes = Object.keys(u.notes || {}).length;

  const scrim = $("#scrim"), drawer = $("#drawer");
  if (!drawer) return;

  $("#drawerHead").innerHTML =
    '<div class="av' + (st.k === "pending" ? " brand" : "") + '">' + esc(initial(u.name)) + '</div>' +
    '<div class="id"><b>' + esc(u.name || "بدون اسم") + '</b><span>' + esc(u.email || "—") + '</span>' +
    '<div style="display:flex;gap:6px;margin-top:7px;flex-wrap:wrap">' +
    '<span class="pill ' + st.c + '">' + st.t + '</span>' +
    '<span class="pill ' + r.c + '">' + r.t + '</span>' +
    (devs.length ? '<span class="pill soft">' + esc(shortDevice((STATE.devices[devs[0].id] || {}).deviceInfo || devs[0].ua)) + '</span>' : '') +
    '</div></div>' +
    '<button class="icon-btn" id="dClose" aria-label="إغلاق">' + icon("x", 16) + '</button>';

  /* identity facts */
  const wa = waLink(u.phone);
  const identity =
    '<div class="sect"><h3>البيانات</h3><dl class="kv">' +
    '<dt>الواتس</dt><dd>' + (u.phone
      ? '<a href="' + wa + '" target="_blank" rel="noopener" class="wa">' + esc(u.phone) + '</a>'
      : '—') + '</dd>' +
    '<dt>الإيميل</dt><dd style="font-size:12px">' + esc(u.email || "—") + '</dd>' +
    '<dt>الصف</dt><dd class="ar">' + esc(u.grade || "—") + '</dd>' +
    '<dt>أول دخول</dt><dd>' + (firstAt ? fmtDay(firstAt) + " · " + fmtTime(firstAt) : "لسه ما دخلش") + '</dd>' +
    '<dt>آخر دخول</dt><dd>' + (lastAt ? fmtDate(lastAt) : "لسه ما دخلش") + '</dd>' +
    '<dt>وقت آخر 7 أيام</dt><dd class="ar"><b>' + durTxt(weekMins) + '</b> في ' + sessions.filter((x) => x.at >= Date.now() - 7 * 86400000).length + ' جلسة</dd>' +
    '<dt>كل الوقت</dt><dd class="ar">' + durTxt(totalMins) + ' · ' + sessions.length + ' جلسة</dd>' +
    '</dl></div>';

  /* devices */
  const deviceSection =
    '<div class="sect"><h3>الأجهزة (' + devs.length + ')</h3>' +
    (devs.length ? devs.map((d) => {
      const rec = STATE.devices[d.id] || {};
      const info = rec.deviceInfo || d.ua || "";
      return '<div class="mini-row">' +
        '<span class="grow"><b>' + esc(shortDevice(info)) + (rec.isOnlineNow ? ' · داخل دلوقتي' : '') + '</b>' +
        '<span dir="ltr" style="text-align:right">' + esc(d.id) + '</span>' +
        (info ? '<span>' + esc(String(info).slice(0, 46)) + '</span>' : '') + '</span>' +
        '<span class="tag">' + (rec.lastSeen || d.at ? ago(rec.lastSeen || d.at) : "—") + '</span></div>';
    }).join("") : '<p class="mini-row" style="justify-content:center;color:var(--mut)">مفيش أجهزة مسجلة</p>') +
    '</div>';

  /* session timeline */
  let tl = "";
  if (sessions.length) {
    const shown = sessions.slice(0, 40);
    let lastDay = "";
    tl = shown.map((x) => {
      const day = dayLabel(x.at);
      const head = day !== lastDay ? '<div class="tl-day">' + day + '</div>' : "";
      lastDay = day;
      const closeAt = x.at + x.mins * 60000;
      return head +
        '<div class="tl-row">' +
        '<span class="tl-dot"></span>' +
        '<div class="tl-time"><b>' + fmtTime(x.at) + '</b><span>→ ' + fmtTime(closeAt) + '</span></div>' +
        '<div class="tl-mid"><b>' + durTxt(x.mins) + '</b><span>' + esc(shortDevice((STATE.devices[x.device] || {}).deviceInfo || "")) + '</span></div>' +
        '</div>';
    }).join("");
    if (sessions.length > shown.length) tl += '<p class="tl-more">فيه ' + (sessions.length - shown.length) + ' جلسة أقدم مش معروضة</p>';
  } else {
    tl = '<p class="mini-row" style="justify-content:center;color:var(--mut)">مفيش جلسات مسجلة</p>';
  }

  $("#drawerBody").innerHTML =
    identity + deviceSection +
    '<div class="sect"><h3>سجل الفتح والقفل (' + sessions.length + ')</h3>' + tl +
    '<p class="tl-note">وقت القفل محسوب من مدة الجلسة اللي التطبيق بيسجلها.</p></div>' +

    '<div class="sect"><h3>النشاط</h3>' +
    '<div class="mini-row"><span class="grow"><b>' + lessons + ' درس</b><span>اتسمع</span></span>' +
    '<span class="tag">' + aiQ + ' سؤال للمساعد</span><span class="tag">' + notes + ' ملاحظة</span></div>' +
    (enr.length ? enr.map((e) =>
      '<div class="mini-row"><span class="grow"><b>' + esc(e.courseTitle || "كورس مش منشور") + '</b>' +
      '<span>' + (e.courseTitle ? "" : "معرّف " + esc(e.courseId) + " · ") + (e.expiresAt ? "ينتهي " + fmtDate(e.expiresAt) : "اشتراك مفتوح") + '</span></span>' +
      '<span class="pill ' + (e.expiresAt && Number(e.expiresAt) < Date.now() ? "no" : "ok") + '">' +
      (e.expiresAt && Number(e.expiresAt) < Date.now() ? "منتهي" : "ساري") + '</span></div>').join("")
      : '') +
    '</div>' +

    '<div class="sect"><h3>زيارة كطالب</h3>' +
    '<div class="mini-row"><span class="grow"><b>معاينة للقراءة فقط</b>' +
    '<span>شوف اللي الطالب بيشوفه من غير ما تدخل بحسابه</span></span>' +
    '<button class="btn sm ghost" id="svOpen">افتح</button></div></div>' +

    '<div class="sect"><h3>رسالة للحساب</h3>' +
    '<div class="msg-box">' +
    '<textarea class="input" id="dmText" rows="2" maxlength="400" placeholder="اكتب رسالة قصيرة توصل للحساب ده…"></textarea>' +
    '<div class="msg-actions"><span class="hint" id="dmHint">بتوصل في إشعارات الطالب</span>' +
    '<button class="btn primary sm" id="dmSend">ابعت</button></div>' +
    '<div id="dmThread" class="msg-thread"><span class="hint">بنحمّل الرسائل…</span></div>' +
    '</div></div>' +

    '<div class="sect"><h3>صلاحيات المشرف</h3>' +
    (r.t === "صاحب المنصة" || (STATE.users[uid] || {}).isAdmin === true
      ? '<div class="mini-row"><span class="grow"><b>صاحب المنصة</b><span>كل الصلاحيات مفتوحة</span></span><span class="pill owner">كامل</span></div>'
      : '<div class="toggle-row"><div class="tx"><b>مشرف مساعد</b><span>يفتح لوحة الإدارة بالصلاحيات اللي تحت</span></div>' +
        '<div class="sw' + (isAssistFlag(uid) ? " on" : "") + (actorIsOwner ? "" : " disabled") + '" data-assist="1"></div></div>' +
        PERMS.map((pp) =>
          '<div class="toggle-row"><div class="tx"><b>' + pp.label + '</b><span>' + pp.hint + '</span></div>' +
          '<div class="sw' + ((STATE.perms[uid] || {})[pp.k] ? " on" : "") + (isAssistFlag(uid) && actorIsOwner ? "" : " disabled") + '" data-perm="' + pp.k + '"></div></div>').join("")) +
    '</div>';

  $("#drawerFoot").innerHTML = actorCanModerate
    ? (st.k === "blocked"
        ? '<button class="btn ok" style="flex:1" data-act="unblock">' + icon("check", 16) + ' فك الحظر</button>'
        : '<button class="btn" data-act="block">حظر</button>') +
      (st.k !== "approved" ? '<button class="btn ok" style="flex:1" data-act="approve">' + icon("check", 16) + ' موافقة</button>' : "") +
      (st.k !== "rejected" ? '<button class="btn danger" style="flex:1" data-act="reject">' + icon("trash", 16) + ' حذف</button>' : "")
    : '<span class="hint">عرض فقط — صلاحيات إدارة الحساب لصاحب المنصة أو مشرف إضافة الحسابات.</span>';

  scrim.classList.add("on");
  drawer.classList.add("on");

  $("#dClose").onclick = closeAccount;
  scrim.onclick = closeAccount;
  $$("[data-act]").forEach((b) => b.onclick = () => accountAction(uid, b.dataset.act));
  $$("[data-perm]").forEach((sw) => sw.onclick = async () => {
    if (sw.classList.contains("disabled") || !actorIsOwner) return;
    const k = sw.dataset.perm;
    const next = !sw.classList.contains("on");
    sw.classList.toggle("on", next);
    const ok = await updatePath("settings/platform/adminPerms/" + uid, { [k]: next });
    if (!ok) sw.classList.toggle("on", !next);
    else STATE.perms[uid] = Object.assign({}, STATE.perms[uid], { [k]: next });
  });
  loadThread(uid);
  const svBtn = $("#svOpen");
  if (svBtn) svBtn.onclick = () => openStudentView(uid);
  $("#dmSend").onclick = () => sendDirectMessage(uid);

  const assistSw = $("[data-assist]");
  if (assistSw) assistSw.onclick = async () => {
    if (!actorIsOwner) return;
    const next = !assistSw.classList.contains("on");
    assistSw.classList.toggle("on", next);
    const ok = await writePath("settings/assistantAdmins/" + uid, next);
    if (!ok) { assistSw.classList.toggle("on", !next); return; }
    STATE.assistants[uid] = next;
    toast(next ? "بقى مشرف مساعد" : "اتشالت صلاحية المشرف", "ok");
    openAccount(uid);
    renderList();
  };
}

function isAssistFlag(uid) { return !!(STATE.assistants || {})[uid]; }

export function closeAccount() {
  STATE.openUid = null;
  $("#scrim").classList.remove("on");
  $("#drawer").classList.remove("on");
}

function renderDeleted(q) {
  const box = $("#list");
  const rows = Object.keys(STATE.rejected || {}).map((uid) => Object.assign({ uid }, STATE.rejected[uid] || {}));
  const list = q ? rows.filter((r) => (String(r.name || "") + " " + String(r.email || "") + " " + r.uid).toLowerCase().includes(q)) : rows;
  list.sort((a, b) => (Number(b.rejectedAt) || 0) - (Number(a.rejectedAt) || 0));
  const c = $("#count"); if (c) c.textContent = list.length + " حساب";
  if (!list.length) {
    box.innerHTML = '<div class="empty">' + icon("users", 28) + '<b>مفيش حسابات محذوفة</b><span>أي حساب تحذفه هيظهر هنا وتقدر ترجّعه</span></div>';
    return;
  }
  box.innerHTML = list.map((r) =>
    '<div class="row" style="cursor:default">' +
    '<div class="who"><div class="av">' + esc(initial(r.name)) + '</div>' +
    '<div class="nm"><b>' + esc(r.name || "بدون اسم") + '</b><span>' + esc(r.email || r.uid) + '</span></div></div>' +
    '<div class="meta"><span class="pill soft hide-sm">' + fmtDate(r.rejectedAt) + '</span>' +
    (isPlatformOwner() ? '<button class="btn sm ok" data-restore="' + esc(r.uid) + '">رجّعه</button>' : '') + '</div></div>').join("");
  $$("[data-restore]", box).forEach((b) => b.onclick = () => restoreAccount(b.dataset.restore));
}

async function restoreAccount(uid) {
  if (!isPlatformOwner()) { toast("إرجاع الحساب لصاحب المنصة فقط", "bad"); return; }
  const rec = (STATE.rejected || {})[uid] || {};
  if (!confirm("ترجّع حساب " + (rec.name || uid) + "؟")) return;
  const ok = await writePath("users/" + uid, {
    name: rec.name || "", email: rec.email || "", phone: rec.phone || "", grade: rec.grade || "",
    status: "approved", createdAt: Date.now(), restoredAt: Date.now()
  });
  if (!ok) return;
  await writePath("yousry_rejected_users/" + uid, null);
  delete STATE.rejected[uid];
  STATE.users[uid] = { name: rec.name, email: rec.email, phone: rec.phone, grade: rec.grade, status: "approved", createdAt: Date.now() };
  toast("الحساب رجع", "ok");
  renderStats(); renderList();
}

async function setBlocked(uid, on) {
  const u = STATE.users[uid] || {};
  const ok = await writePath("users/" + uid + "/status", on ? "blocked" : "approved");
  if (!ok) return;
  await writePath("users/" + uid + "/blockedAt", on ? Date.now() : null);
  const devs = userDevices(uid).map((d) => d.id);
  for (const d of devs) {
    await updatePath("yousry_platform_devices/" + d, on ? { blocked: true } : { blocked: null });
    if (!on) await writePath("yousry_deleted_devices/" + d, null);
  }
  STATE.users[uid] = Object.assign({}, u, { status: on ? "blocked" : "approved" });
  toast(on ? "الحساب اتحظر" : "الحظر اتفك", "ok");
  renderStats(); renderList(); openAccount(uid);
}

async function accountAction(uid, act) {
  if (!canModerateAccounts()) { toast("إدارة الحسابات لصاحب المنصة أو مشرف إضافة الحسابات فقط", "bad"); return; }
  const u = STATE.users[uid] || {};
  if (act === "block") {
    if (!confirm("تحظر " + (u.name || "الحساب") + " نهائيًا؟ مش هيقدر يدخل من أي جهاز.")) return;
    await setBlocked(uid, true);
    return;
  }
  if (act === "unblock") { await setBlocked(uid, false); return; }
  if (act === "approve") {
    const ok = await writePath("users/" + uid + "/status", "approved");
    if (!ok) return;
    await writePath("users/" + uid + "/reviewedAt", Date.now());
    audit("approve", (u.name || "") + " · " + (u.email || uid));
    STATE.users[uid] = Object.assign({}, STATE.users[uid], { status: "approved" });
    toast("الحساب اتفعّل", "ok");
    closeAccount(); renderStats(); renderList();
    return;
  }
  if (act === "reject") {
    if (!confirm("ترفض " + (u.name || "الحساب") + " نهائيًا؟\nحسابه هيتشال من قايمة الطلبة ومش هيرجع يدخل المنصة.")) return;
    const ok1 = await writePath("yousry_rejected_users/" + uid, {
      name: u.name || "", email: u.email || "", phone: u.phone || "",
      grade: u.grade || "", rejectedAt: Date.now()
    });
    if (!ok1) return;
    const ok2 = await writePath("users/" + uid, null);
    if (!ok2) return;
    delete STATE.users[uid];
    audit("reject", (u.name || "") + " · " + (u.email || uid));
    toast("الحساب اترفض واتشال من القوائم", "ok");
    closeAccount(); renderStats(); renderList();
  }
}

export async function openNewStudent() {
  if (!isPlatformOwner()) { toast("إضافة حساب جديد لصاحب المنصة فقط", "bad"); return; }
  const drawer = $("#drawer"), scrim = $("#scrim");
  $("#drawerHead").innerHTML = '<div class="av brand">' + icon("users", 18) + '</div>' +
    '<div class="id"><b>طالب جديد</b><span>بيعمل حساب جاهز ومقبول على طول</span></div>' +
    '<button class="icon-btn" id="nsClose">' + icon("x", 16) + '</button>';
  $("#drawerBody").innerHTML =
    '<div class="field2"><label>الاسم</label><input class="input" id="nsName" placeholder="اسم الطالب"></div>' +
    '<div class="field2"><label>الإيميل</label><input class="input ltr" id="nsEmail" type="email" placeholder="student@example.com"></div>' +
    '<div class="row2">' +
    '<div class="field2"><label>التليفون</label><input class="input ltr" id="nsPhone" placeholder="01xxxxxxxxx"></div>' +
    '<div class="field2"><label>الصف</label><input class="input" id="nsGrade" placeholder="الثالث الثانوي"></div>' +
    '</div>' +
    '<div class="field2"><label>كلمة السر</label><input class="input ltr" id="nsPass" type="text" placeholder="6 حروف على الأقل">' +
    '<div class="hint">اديها للطالب، وهو يقدر يغيّرها بعدين من «نسيت كلمة السر».</div></div>' +
    '<div class="hint" style="margin-top:6px">الحساب بيتعمل في Firebase Auth وبيتسجل مقبول في قاعدة البيانات.</div>';
  $("#drawerFoot").innerHTML = '<button class="btn primary" id="nsSave" style="flex:1">اعمل الحساب</button>';
  scrim.classList.add("on"); drawer.classList.add("on");
  const close = () => { scrim.classList.remove("on"); drawer.classList.remove("on"); };
  scrim.onclick = close; $("#nsClose").onclick = close;

  $("#nsSave").onclick = async () => {
    const name = String($("#nsName").value || "").trim();
    const email = String($("#nsEmail").value || "").trim().toLowerCase();
    const pass = String($("#nsPass").value || "");
    const phone = String($("#nsPhone").value || "").trim();
    const grade = String($("#nsGrade").value || "").trim();
    if (!name) { toast("اكتب اسم الطالب", "bad"); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { toast("الإيميل مش صح", "bad"); return; }
    if (pass.length < 6) { toast("كلمة السر 6 حروف على الأقل", "bad"); return; }
    const btn = $("#nsSave"); btn.disabled = true; btn.innerHTML = '<span class="spin"></span> بنعمل الحساب…';
    try {
      const r = await fetch("https://identitytoolkit.googleapis.com/v1/accounts:signUp?key=" + firebaseConfig.apiKey, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password: pass, returnSecureToken: true })
      });
      const j = await r.json();
      if (!r.ok || !j.localId) {
        const code = (j && j.error && j.error.message) || "";
        const m = {
          EMAIL_EXISTS: "الإيميل ده معمول بيه حساب قبل كده.",
          OPERATION_NOT_ALLOWED: "إنشاء الحسابات بالإيميل مقفول في Firebase.",
          WEAK_PASSWORD: "كلمة السر ضعيفة — 6 حروف على الأقل."
        };
        toast(m[code] || ("مش قادر أعمل الحساب: " + code), "bad");
        btn.disabled = false; btn.textContent = "اعمل الحساب";
        return;
      }
      const uid = j.localId;
      const ok = await writePath("users/" + uid, {
        name, email, phone, grade, status: "approved", createdAt: Date.now(), createdBy: (currentUser() || {}).uid || ""
      });
      if (!ok) { btn.disabled = false; btn.textContent = "حاول تاني"; return; }
      STATE.users[uid] = { name, email, phone, grade, status: "approved", createdAt: Date.now() };
      toast("الحساب اتعمل — " + email, "ok");
      close(); renderStats(); renderList();
    } catch (e) {
      toast("النت قطع — جرّب تاني", "bad");
      btn.disabled = false; btn.textContent = "اعمل الحساب";
    }
  };
}

/* ---------------- screen mount ---------------- */
function startWatchers() {
  watchPath("users", (v) => { STATE.users = v || {}; renderStats(); renderList(); });
  watchPath("yousry_platform_devices", (v) => {
    STATE.devices = v || {};
    renderStats();
    if (STATE.openUid) openAccount(STATE.openUid);
  });
}

export async function mountAccounts(session) {
  const me = session || currentUser();
  if (me && me.email) {
    const box = $("#meMail"); if (box) box.textContent = me.email;
    const ini = $("#meAv"); if (ini) ini.textContent = initial(me.email);
  }
  $("#list").innerHTML = skeletonRows(5);

  const [users, devices, enr, courses, settings, perms, assist, legacyAssist, rejected] = await Promise.all([
    readPath("users"),
    readPath("yousry_platform_devices"),
    readPath("yousry_enrollments"),
    readPath("yousry_platform_courses"),
    readPath("settings/platform"),
    readPath("settings/platform/adminPerms"),
    readPath("settings/assistantAdmins"),
    readPath("settings/platform/assistantAdmins"),
    readPath("yousry_rejected_users")
  ]);

  STATE.users = users || {};
  STATE.devices = devices || {};
  STATE.enrollments = enr || {};
  STATE.courses = courses || {};
  STATE.settings = settings || {};
  STATE.perms = perms || {};
  STATE.assistants = Object.assign({}, legacyAssist || {}, assist || {});
  STATE.rejected = rejected || {};

  const isOwner = me && String(STATE.settings.ownerUid || "") === String(me.uid || "");
  const canAdmin = isOwner || (me && STATE.assistants[me.uid]) || canModerateAccounts(me);
  const newStudentButton = $("#newStudent");
  if (newStudentButton) newStudentButton.style.display = isOwner ? "" : "none";
  const banner = $("#banner");
  if (banner && me && !canAdmin) {
    banner.classList.remove("hide");
    banner.innerHTML = icon("alert", 16) + '<div>الحساب ده مش صاحب المنصة ومش مشرف مساعد. تقدر تشوف بس، ومش هتقدر توافق أو تعدّل.</div>';
  }

  renderStats();
  renderList();

  // live updates for the two lists that change most
  if (!mountAccounts._watching) { mountAccounts._watching = true; startWatchers(me); }

  const rf = $("#refreshBtn");
  if (rf) rf.onclick = async () => { rf.disabled = true; await mountAccounts(me); rf.disabled = false; toast("اتحدّث", "ok"); };
  const sr = $("#searchInput");
  if (sr) sr.oninput = () => { STATE.q = sr.value; renderList(); };

  document.addEventListener("keydown", (e) => { if (e.key === "Escape") closeAccount(); });
}

/* ---------------- direct message to one account ---------------- */
async function loadThread(uid) {
  const box = $("#dmThread");
  if (!box) return;
  const data = await readPath("users/" + uid + "/adminMessages");
  const list = data ? Object.entries(data).map(([id, v]) => Object.assign({ id }, v || {}))
    .sort((a, b) => (b.at || 0) - (a.at || 0)) : [];
  box.innerHTML = list.length
    ? list.slice(0, 12).map((m) =>
        '<div class="msg-row"><div class="msg-bubble">' + esc(m.text || "") + '</div>' +
        '<div class="msg-meta">' + fmtDate(m.at) + (m.read ? ' · اتقرت' : ' · لسه ما اتقرتش') + '</div></div>').join("")
    : '<span class="hint">مفيش رسائل مبعوتة للحساب ده</span>';
}

async function sendDirectMessage(uid) {
  const ta = $("#dmText");
  const text = String((ta && ta.value) || "").trim();
  if (!text) { toast("اكتب الرسالة الأول", "bad"); return; }
  const btn = $("#dmSend");
  btn.disabled = true; btn.textContent = "بيبعت…";
  const at = Date.now();
  const id = "dm_" + at;
  const okMsg = await writePath("users/" + uid + "/adminMessages/" + id,
    { text, at, by: "admin", read: false });
  const okNotif = await writePath("users/" + uid + "/notifications/" + id,
    { title: "رسالة من المنصة", body: text, type: "message", createdAt: at, read: false });
  btn.disabled = false; btn.textContent = "ابعت";
  if (!okMsg || !okNotif) return;
  ta.value = "";
  audit("message", (STATE.users[uid] || {}).name || uid);
  toast("الرسالة اتبعتت للحساب", "ok");
  loadThread(uid);
  const svBtn = $("#svOpen");
  if (svBtn) svBtn.onclick = () => openStudentView(uid);
}

/* ---------------- read-only student view ---------------- */
async function openStudentView(uid) {
  const u = (STATE.users || {})[uid] || {};
  const overlay = document.createElement("div");
  overlay.className = "sv-scrim";
  overlay.innerHTML = '<div class="sv-box"><div class="sv-head">' +
    '<div><b>' + esc(u.name || u.email || uid) + '</b><span>معاينة الطالب · للقراءة فقط</span></div>' +
    '<button class="icon-btn" id="svClose">✕</button></div><div class="sv-body">' +
    '<p class="hint">بنجمّع بياناته من قاعدة البيانات…</p></div></div>';
  document.body.appendChild(overlay);
  overlay.querySelector("#svClose").onclick = () => overlay.remove();
  overlay.onclick = (e) => { if (e.target === overlay) overlay.remove(); };

  const [courses, notifs] = await Promise.all([
    readPath("yousry_platform_courses"),
    readPath("users/" + uid + "/notifications")
  ]);
  const now = Date.now();
  const list = Object.values(courses || {}).filter((c) => !c.publishAt || Number(c.publishAt) <= now);
  const mine = Object.values(notifs || {}).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0)).slice(0, 5);
  const devIds = Array.from(new Set(Object.values((u.activity && u.activity.sessions) || {})
    .map((x) => x && x.device).filter(Boolean)));
  const body = overlay.querySelector(".sv-body");
  body.innerHTML =
    '<div class="sv-card"><span class="hint">الصف</span><b>' + esc(u.grade || "—") + '</b></div>' +
    '<div class="sv-card"><span class="hint">الكورسات الظاهرة له</span><b>' + list.length + ' كورس</b></div>' +
    '<div class="sv-card"><span class="hint">الأجهزة</span><b>' + devIds.length + '</b></div>' +
    '<h4>الكورسات المنشورة</h4>' +
    (list.length ? list.map((c) => '<div class="mini-row"><span class="grow"><b>' + esc(c.title || "") + '</b>' +
      '<span>' + esc((c.lessons || []).length + " درس") + ' · ' + esc(c.priceType === "free" ? "مجاني" : (c.priceAmount || 0) + " ج") + '</span></span></div>').join("")
      : '<p class="hint">مفيش كورسات منشورة</p>') +
    '<h4>آخر الإشعارات</h4>' +
    (mine.length ? mine.map((n) => '<div class="mini-row"><span class="grow"><b>' + esc(n.title || "") + '</b>' +
      '<span>' + esc(String(n.body || "").slice(0, 70)) + '</span></span><span class="tag">' + fmtDate(n.createdAt) + '</span></div>').join("")
      : '<p class="hint">مفيش إشعارات</p>') +
    '<p class="hint" style="margin-top:14px">دي معاينة للقراءة فقط — الدخول الفعلي بيحصل بحساب الطالب نفسه على المنصة.</p>';
}
