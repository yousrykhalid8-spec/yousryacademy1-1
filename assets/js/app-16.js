/* =====================================================================
   تثبيت التطبيق (PWA) + إشعارات الموبايل (Firebase Cloud Messaging)
   + إرسال إشعارات لكل الطلبة (للمشرف) + سجل محادثات المساعد
   ===================================================================== */
(function () {
    'use strict';
    var VAPID_LS = 'ysr_fcm_vapid_v1';
    var VAPID_PATH = 'settings/platform/fcmVapidKey';
    var QUEUE_PATH = 'settings/platform/pushQueue';
    var LAST_SCHED = '';
    var swReg = null, installEvt = null, fgBound = false;

    function el(id) { return document.getElementById(id); }
    function toast(m, i) { try { if (typeof window.showToast === 'function') window.showToast(m, i || '🔔'); } catch (e) {} }
    function api() { return window.__ysrApi || null; }
    function me() { try { var u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; return u || window.currentUser || null; } catch (e) { return window.currentUser || null; } }
    function uid() { var u = me(); return (u && (u.uid || u.email)) || ''; }
    function devId() {
        try {
            var v = localStorage.getItem('yousry_academy_device_id_v1');
            if (v) return v;
            if (typeof CURRENT_DEVICE_ID !== 'undefined' && CURRENT_DEVICE_ID) return CURRENT_DEVICE_ID;
        } catch (e) {}
        return 'dev';
    }
    function esc(t) { return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
    function isIOS() { return /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
    function standalone() { try { return (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; } catch (e) { return false; } }

    /* ---------------- Service Worker ---------------- */
    function regSW() {
        if (!('serviceWorker' in navigator)) return Promise.resolve(null);
        return navigator.serviceWorker.register('sw.js?v=2026-12-28b', { scope: './', updateViaCache: 'none' })
            .then(function (r) {
                swReg = r; try { window.ysrSWReg = r; } catch (e) {}
                try { r.update(); } catch (e) {}
                return r;
            })
            .catch(function () { return null; });
    }
    regSW();

    /* ---------------- مفتاح Web Push ---------------- */
    function vapidLocal() { try { return localStorage.getItem(VAPID_LS) || ''; } catch (e) { return ''; } }
    function vapidKey() {
        var k = vapidLocal();
        if (k) return Promise.resolve(k);
        var a = api();
        if (!a || !a.get) return Promise.resolve('');
        return Promise.resolve(a.get(a.ref(a.db, VAPID_PATH))).then(function (snap) {
            if (snap && snap.exists && snap.exists()) return String(snap.val() || '').trim();
            return '';
        }).catch(function () { return ''; });
    }

    /* ---------------- إشعارات من الصفحة نفسها ---------------- */
    function showLocal(title, body) {
        try {
            if (navigator.serviceWorker && navigator.serviceWorker.ready) {
                navigator.serviceWorker.ready.then(function (r) {
                    try { r.showNotification(title, { body: body || '', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar', tag: 'ysr-fg' }); } catch (e) {}
                });
                return;
            }
        } catch (e) {}
        toast(body || title, '🔔');
    }

    function pushBtnState(on) {
        var b = el('ysr-push-btn');
        if (b) b.textContent = on ? '🔔 الإشعارات مفعّلة' : '🔔 الإشعارات';
        var lb = el('ysr-bell-label');
        if (lb) lb.textContent = on ? 'الإشعارات مفعّلة' : 'الإشعارات';
        var dot = el('ysr-bell-dot');
        if (dot) dot.classList.toggle('hidden', !!on);
        var bell = el('ysr-bell-btn');
        if (bell) bell.title = on ? 'الإشعارات مفعّلة على الجهاز ده ✅' : 'دوس لتفعيل إشعارات المنصة 🔔';
    }

    window.ysrPushRegister = async function (silent) {
        try {
            var a = api();
            if (!a || !a.db || !a.set) return false;
            var u = uid();
            if (!u) return false;
            var key = await vapidKey();
            if (!key) { if (!silent) toast('الإشعارات لسه مش متظبطة من إعدادات المشرف', '⚠️'); return false; }
            var appMod = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-app.js');
            var msgMod = await import('https://www.gstatic.com/firebasejs/11.6.1/firebase-messaging.js');
            var app = appMod.getApps()[0];
            if (!app) return false;
            var supported = false;
            try { supported = await msgMod.isSupported(); } catch (e) { supported = false; }
            if (!supported) { if (!silent) toast('المتصفح ده مش بيدعم إشعارات الويب', '⚠️'); return false; }
            var reg = swReg || await regSW();
            var messaging = msgMod.getMessaging(app);
            if (silent === false) { try { await msgMod.deleteToken(messaging); } catch (e) {} }
            var token = await msgMod.getToken(messaging, { vapidKey: key, serviceWorkerRegistration: reg || undefined });
            if (!token) return false;
            var uu = me() || {};
            var __room = '';
            try { __room = (typeof getSafeRoomKey === 'function') ? getSafeRoomKey() : ''; } catch (e) { __room = ''; }
            await a.set(a.ref(a.db, 'users/' + u + '/pushTokens/' + devId()), {
                token: token,
                room: __room,
                name: uu.name || '',
                email: uu.email || '',
                device: devId(),
                ua: String(navigator.userAgent || '').slice(0, 160),
                at: Date.now()
            });
            try { localStorage.setItem('ysr_push_token_v1', token); } catch (e) {}
            if (!fgBound) {
                fgBound = true;
                try {
                    msgMod.onMessage(messaging, function (p) {
                        var t = '', b = '';
                        try { t = (p.notification && p.notification.title) || (p.data && p.data.title) || ''; } catch (e) {}
                        try { b = (p.notification && p.notification.body) || (p.data && p.data.body) || ''; } catch (e) {}
                        showLocal(t || 'منظم', b);
                    });
                } catch (e) {}
            }
            pushBtnState(true);
            if (!silent) toast('الإشعارات اتفعّلت على الجهاز ده 🔔', '🔔');
            return true;
        } catch (e) {
            if (!silent) toast('مش قادر أفعّل الإشعارات: ' + ((e && e.message) || 'خطأ'), '⚠️');
            return false;
        }
    };

    window.ysrBellTap = async function () {
        try {
            if ('Notification' in window && Notification.permission === 'granted') {
                var ok = await window.ysrPushRegister(true);
                pushBtnState(!!ok);
                if (ok) {
                    showLocal('إشعارات منظم شغالة ✅', 'ده إشعار تجريبي — أول ما يحصل جديد (رسالة، تذكير، أو وقت جلسة خلص) هتلاقي إشعار هنا 🔔');
                    toast('الإشعارات شغالة على الجهاز ده ✅', '🔔');
                } else {
                    toast('الإشعارات محتاجة تتفعّل من جديد — دوس تاني', '⚠️');
                }
                return;
            }
        } catch (e) {}
        return window.ysrEnablePush();
    };

    window.ysrEnablePush = async function () {
        if (!('Notification' in window) || !('serviceWorker' in navigator) || !('PushManager' in window)) {
            toast('المتصفح ده مش بيدعم الإشعارات — جرّب كروم', '⚠️'); return;
        }
        if (isIOS() && !standalone()) {
            toast('على الآيفون: ثبّت المنصة على الشاشة الرئيسية الأول، وبعدها فعّل الإشعارات', '📲'); return;
        }
        if (!uid()) { toast('سجّل دخول الأول وبعدها فعّل الإشعارات', '⚠️'); return; }
        var perm = Notification.permission;
        if (perm !== 'granted') {
            try { perm = await Notification.requestPermission(); } catch (e) { perm = 'denied'; }
        }
        if (perm !== 'granted') { toast('الإشعارات مرفوضة — فعّلها من إعدادات المتصفح', '🔕'); return; }
        await window.ysrPushRegister(false);
    };

    function autoPush() {
        try {
            if (!('Notification' in window) || Notification.permission !== 'granted') return;
            if (!uid()) return;
            window.ysrPushRegister(true);
        } catch (e) {}
    }

    /* ---------------- تثبيت التطبيق ---------------- */
    function showInstall(on) {
        var b = el('ysr-install-btn');
        if (!b) return;
        if (on) b.classList.remove('hidden'); else b.classList.add('hidden');
    }
    window.addEventListener('beforeinstallprompt', function (e) {
        try { e.preventDefault(); } catch (x) {}
        installEvt = e; showInstall(true);
    });
    window.addEventListener('appinstalled', function () {
        installEvt = null; showInstall(false);
        toast('المنصة اتثبتت على الشاشة الرئيسية ✅', '📲');
    });
    window.ysrInstallApp = async function () {
        if (installEvt) {
            try { installEvt.prompt(); await installEvt.userChoice; } catch (e) {}
            installEvt = null; showInstall(false); return;
        }
        if (isIOS()) { toast('على الآيفون: من سفاري اضغط زرار المشاركة ⬆️ ثم «إضافة إلى الشاشة الرئيسية»', '📲'); return; }
        toast('من قايمة المتصفح (⋮) اختار «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية»', '📲');
    };

    /* ---------------- جدول الطالب للسحابة (لتذكير الدروس) ---------------- */
    var DAYS_AR = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
    function parseArTime(v) {
        var t = String(v || '');
        t = t.replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
        var m = t.match(/(\d{1,2})\s*[:.]\s*(\d{2})/);
        var h, mi = 0;
        if (m) { h = parseInt(m[1], 10); mi = parseInt(m[2], 10); }
        else {
            var m2 = t.match(/(\d{1,2})/);
            if (!m2) return '';
            h = parseInt(m2[1], 10);
        }
        if (isNaN(h) || h > 23) return '';
        if (/م|pm/i.test(t) && h < 12) h += 12;
        if (/ص|am/i.test(t) && h === 12) h = 0;
        return String(h).padStart(2, '0') + ':' + String(mi).padStart(2, '0');
    }
    async function publishSchedule() {
        try {
            var a = api(), u = uid();
            if (!a || !a.set || !u) return;
            var sched = null;
            try { sched = (typeof appState !== 'undefined' && appState) ? appState.schedule : null; } catch (e) { sched = null; }
            if (!sched) return;
            var out = {};
            DAYS_AR.forEach(function (d, i) {
                var arr = sched[d] || [];
                var list = [];
                for (var j = 0; j < arr.length; j++) {
                    var it = arr[j] || {};
                    var tt = parseArTime(it.time);
                    if (tt) list.push({ t: tt, n: String(it.title || 'درس').slice(0, 80) });
                }
                if (list.length) out[String(i)] = list;
            });
            var sig = JSON.stringify(out);
            if (sig === LAST_SCHED) return;
            LAST_SCHED = sig;
            await a.set(a.ref(a.db, 'users/' + u + '/schedule'), out);
        } catch (e) {}
    }

    /* ---------------- لوحة المشرف: المفتاح + الإرسال ---------------- */
    window.ysrPushLoadSubs = async function () {
        var box = el('ysr-push-subs');
        var a = api();
        if (!a || !a.get) return;
        try {
            var snap = await a.get(a.ref(a.db, 'users'));
            var users = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
            var rows = [];
            Object.keys(users).forEach(function (u) {
                var toks = (users[u] && users[u].pushTokens) || {};
                Object.keys(toks).forEach(function (k) {
                    var v = toks[k] || {};
                    if (v && v.token) rows.push({ name: v.name || u, device: v.device || k, at: v.at || 0 });
                });
            });
            var cnt = el('ysr-push-subs-count');
            if (cnt) cnt.textContent = rows.length + ' جهاز';
            if (!box) return;
            if (!rows.length) { box.innerHTML = '<p class="text-slate-400">مفيش أجهزة مفعّلة لسه.</p>'; return; }
            rows.sort(function (x, y) { return (y.at || 0) - (x.at || 0); });
            box.innerHTML = rows.slice(0, 40).map(function (r) {
                var when = '';
                try { when = new Date(r.at).toLocaleDateString('ar-EG'); } catch (e) {}
                return '<div class="p-1.5 rounded-lg bg-white dark:bg-midnight-800 border border-slate-200 dark:border-slate-700">' +
                    '<span class="font-black">' + esc(r.name) + '</span> <span class="text-slate-400">• ' + esc(r.device) + ' • ' + esc(when) + '</span></div>';
            }).join('');
        } catch (e) {}
    };
    /* ---------------- سجل محادثات المساعد ---------------- */
    function ensureDrawer() {
        var d = el('ysr-ai-sess');
        if (d) return d;
        d = document.createElement('div');
        d.id = 'ysr-ai-sess';
        d.className = 'hidden fixed inset-0 z-[150] bg-black/60';
        d.innerHTML = '<div class="absolute top-0 left-0 h-full w-[86%] max-w-sm bg-white dark:bg-midnight-900 border-l border-slate-200 dark:border-slate-700 p-4 overflow-y-auto" onclick="event.stopPropagation()">' +
            '<div class="flex items-center justify-between mb-3">' +
            '<h3 class="text-sm font-black">🕘 المحادثات السابقة</h3>' +
            '<button onclick="ysrAiSessionsClose()" class="w-8 h-8 rounded-xl bg-slate-200 dark:bg-midnight-800 text-slate-600 dark:text-slate-200 font-black cursor-pointer">✕</button></div>' +
            '<div id="ysr-ai-sess-list" class="space-y-2 text-xs"></div></div>';
        d.addEventListener('click', function () { window.ysrAiSessionsClose(); });
        document.body.appendChild(d);
        return d;
    }
    window.ysrAiSessionsClose = function () { var d = el('ysr-ai-sess'); if (d) d.classList.add('hidden'); };
    window.ysrAiSessionsRefresh = function () {
        var list = el('ysr-ai-sess-list');
        if (!list) return;
        var a = api(), u = uid();
        if (!a || !a.get || !u) { list.innerHTML = '<p class="text-slate-400">سجّل دخول الأول.</p>'; return; }
        list.innerHTML = '<p class="text-slate-400">بنجيب المحادثات…</p>';
        Promise.resolve(a.get(a.ref(a.db, 'users/' + u + '/aiChats'))).then(function (snap) {
            var v = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
            var ids = Object.keys(v);
            if (!ids.length) { list.innerHTML = '<p class="text-slate-400">مفيش محادثات قديمة محفوظة لسه.</p>'; return; }
            ids.sort(function (x, y) { return ((v[y] && v[y].at) || 0) - ((v[x] && v[x].at) || 0); });
            list.innerHTML = ids.slice(0, 60).map(function (id) {
                var s = v[id] || {};
                var when = '';
                try { when = new Date(s.at || Date.now()).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) {}
                var n = (s.msgs && s.msgs.length) ? s.msgs.length : 0;
                return '<button data-sid="' + esc(id) + '" class="ysr-sess-item w-full text-right p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 hover:border-brand-500 cursor-pointer">' +
                    '<div class="font-black text-slate-700 dark:text-slate-200">' + esc(s.title || 'محادثة') + '</div>' +
                    '<div class="text-[10px] text-slate-400 font-bold">' + esc(when) + ' • ' + n + ' رسالة</div></button>';
            }).join('');
            Array.prototype.forEach.call(list.querySelectorAll('.ysr-sess-item'), function (btn) {
                btn.addEventListener('click', function () {
                    var id = btn.getAttribute('data-sid');
                    var s = v[id] || {};
                    if (typeof window.ysrAiOpenSession === 'function') window.ysrAiOpenSession(s.msgs || [], id);
                });
            });
        }).catch(function () { list.innerHTML = '<p class="text-rose-500">مش قادر أجيب المحادثات.</p>'; });
    };
    window.ysrAiSessionsOpen = function () {
        var d = ensureDrawer();
        d.classList.remove('hidden');
        window.ysrAiSessionsRefresh();
    };



    /* ---------------- الإعلانات والبانر داخل التطبيق ---------------- */
    var noticeUnsubs = [];
    function stopStudentNotices() {
        noticeUnsubs.forEach(function (fn) { try { if (typeof fn === 'function') fn(); } catch (e) {} });
        noticeUnsubs = [];
    }
    function dismissed(uid, id) {
        try { return localStorage.getItem('ysr_notice_dismissed_' + uid + '_' + id) === '1'; } catch (e) { return false; }
    }
    function showStudentNotice(uid, record) {
        var rec = record || {};
        var id = String(rec.id || '');
        if (!id || dismissed(uid, id)) return;
        var wrap = el('internal-platform-wrapper');
        if (!wrap) return;
        var box = el('ysr-student-notice');
        if (!box) {
            box = document.createElement('section');
            box.id = 'ysr-student-notice';
            box.style.cssText = 'position:fixed;inset-inline:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 18px);z-index:122;max-width:620px;margin-inline:auto;padding:14px 16px;border-radius:18px;background:#fff;color:#1e293b;border:1px solid #cbd5e1;box-shadow:0 12px 30px #0003;direction:rtl;font-family:Cairo,sans-serif';
            document.body.appendChild(box);
        }
        box.replaceChildren();
        var head = document.createElement('div');
        head.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;font-weight:900';
        var title = document.createElement('strong'); title.textContent = String(rec.title || 'إعلان جديد').slice(0, 120);
        var close = document.createElement('button'); close.type = 'button'; close.textContent = 'إغلاق'; close.setAttribute('aria-label', 'إغلاق الإعلان');
        close.style.cssText = 'border:0;border-radius:10px;padding:6px 10px;background:#e2e8f0;color:#334155;font-weight:800;cursor:pointer';
        close.onclick = function () {
            try { localStorage.setItem('ysr_notice_dismissed_' + uid + '_' + id, '1'); } catch (e) {}
            try { var a = api(); if (a && a.update) a.update(a.ref(a.db, 'users/' + uid + '/notifications/' + id), { read: true }).catch(function () {}); } catch (e) {}
            box.remove();
        };
        head.appendChild(title); head.appendChild(close); box.appendChild(head);
        var body = document.createElement('p'); body.textContent = String(rec.body || '').slice(0, 400);
        body.style.cssText = 'margin:8px 0 0;line-height:1.8;font-size:13px;white-space:pre-wrap'; box.appendChild(body);
        var linkText = String(rec.link || '').trim();
        if (linkText) {
            try {
                var link = new URL(linkText, location.origin);
                if (link.protocol === 'https:' || link.origin === location.origin) {
                    var aEl = document.createElement('a'); aEl.href = link.href; aEl.textContent = 'افتح الإعلان';
                    aEl.rel = 'noopener noreferrer'; aEl.style.cssText = 'display:inline-block;margin-top:8px;color:#c2410c;font-weight:900';
                    box.appendChild(aEl);
                }
            } catch (e) {}
        }
    }
    function showPlatformBanner(uid, grade, raw) {
        var b = raw || {};
        var box = el('ysr-platform-banner');
        if (!box) {
            box = document.createElement('div'); box.id = 'ysr-platform-banner';
            box.style.cssText = 'position:sticky;top:0;z-index:118;padding:11px 16px;display:flex;gap:10px;align-items:center;justify-content:center;font-weight:900;text-align:center;direction:rtl';
            var wrap = el('internal-platform-wrapper'); if (wrap) wrap.prepend(box);
        }
        var now = Date.now();
        var visible = b.active === true && (!Number(b.from) || Number(b.from) <= now) && (!Number(b.to) || Number(b.to) >= now)
            && (b.target !== 'grade' || String(b.grade || '') === String(grade || ''));
        if (!visible || !b.id || dismissed(uid, 'banner_' + b.id)) { box.hidden = true; return; }
        box.hidden = false;
        box.replaceChildren();
        var color = ['#22D3EE', '#38BDF8', '#3DDC84', '#FFB020'].indexOf(String(b.color || '')) >= 0 ? String(b.color) : '#22D3EE';
        box.style.backgroundColor = color + '22'; box.style.borderBottom = '1px solid ' + color;
        var text = document.createElement('span'); text.textContent = String(b.text || '').slice(0, 120); box.appendChild(text);
        if (b.link) {
            try { var link = new URL(String(b.link), location.origin); if (link.protocol === 'https:' || link.origin === location.origin) {
                var aEl = document.createElement('a'); aEl.href = link.href; aEl.textContent = 'افتح'; aEl.rel = 'noopener noreferrer';
                aEl.style.cssText = 'font-weight:900;text-decoration:underline'; box.appendChild(aEl);
            } } catch (e) {}
        }
        var close = document.createElement('button'); close.type = 'button'; close.textContent = '×'; close.setAttribute('aria-label', 'إغلاق البانر');
        close.style.cssText = 'border:0;background:transparent;font-size:20px;font-weight:900;cursor:pointer';
        close.onclick = function () { try { localStorage.setItem('ysr_notice_dismissed_' + uid + '_banner_' + b.id, '1'); } catch (e) {} box.hidden = true; };
        box.appendChild(close);
    }
    function subscribeStudentNotices() {
        var a = api();
        var authUser = a && a.auth && a.auth.currentUser;
        var user = me();
        var uidValue = authUser && authUser.uid;
        if (!a || !a.onValue || !uidValue || !user) { stopStudentNotices(); return; }
        stopStudentNotices();
        var grade = user.grade || '';
        try {
            noticeUnsubs.push(a.onValue(a.ref(a.db, 'settings/platform/banner'), function (snap) {
                showPlatformBanner(uidValue, grade, snap && snap.exists && snap.exists() ? snap.val() : {});
            }, function () {}));
        } catch (e) {}
        try {
            noticeUnsubs.push(a.onValue(a.ref(a.db, 'users/' + uidValue + '/notifications'), function (snap) {
                var all = snap && snap.exists && snap.exists() ? snap.val() || {} : {};
                var unread = Object.keys(all).map(function (key) { return Object.assign({ id: key }, all[key] || {}); })
                    .filter(function (x) { return x.read !== true && !dismissed(uidValue, x.id); })
                    .sort(function (x, y) { return (Number(y.createdAt) || 0) - (Number(x.createdAt) || 0); });
                if (unread.length) showStudentNotice(uidValue, unread[0]);
            }, function () {}));
        } catch (e) {}
    }

    /* ---------------- التشغيل ---------------- */
    function boot() {
        try { if (isIOS() && !standalone()) showInstall(true); } catch (e) {}
        try {
            if (('Notification' in window) && Notification.permission === 'granted') pushBtnState(true);
        } catch (e) {}
        setTimeout(autoPush, 5000);
                setTimeout(function () { publishSchedule(); }, 8000);
        setInterval(function () { publishSchedule(); }, 120000);
        document.addEventListener('visibilitychange', function () { if (!document.hidden) publishSchedule(); });
        window.addEventListener('ysr-auth', function (e) {
            if (e && e.detail && e.detail.uid) setTimeout(subscribeStudentNotices, 250);
            else stopStudentNotices();
            setTimeout(function () { autoPush(); publishSchedule(); }, 2000);
        });
        setTimeout(subscribeStudentNotices, 1200);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
})();
