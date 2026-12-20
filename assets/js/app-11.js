/* ===== v22: أكواد اعتماد الأجهزة + تعديل معرّف الجهاز + نشاط الطلاب + لون المنصة ===== */
(function () {
    'use strict';
    function api() { return window.__ysrApi || null; }
    function dbPath(p) { return p; }
    function curUid() {
        try {
            var u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : window.currentUser;
            return (u && (u.uid || u.email)) || '';
        } catch (e) { return ''; }
    }
    function devId() {
        try { return (typeof CURRENT_DEVICE_ID !== 'undefined' && CURRENT_DEVICE_ID) || localStorage.getItem('yousry_academy_device_id_v1') || ''; } catch (e) { return ''; }
    }
    function safeKey(t) { return String(t || '').replace(/[.#$\[\]\/]/g, '_').slice(0, 60) || 'غير_محدد'; }
    function toast(m, i) { try { showToast(m, i || '✨'); } catch (e) {} }

    /* ---------- لون المنصة (للمشرف فقط) ---------- */
    window.setAccentColor = function (color) {
        if (!false) { toast('تغيير ألوان المنصة للمشرف بس 🔒', '🔒'); return; }
        var list = (typeof ACCENT_LIST !== 'undefined' && ACCENT_LIST) || ['emerald', 'crimson', 'amber', 'royal', 'violet'];
        if (list.indexOf(color) === -1) return;
        document.documentElement.setAttribute('data-accent', color);
        try {
            var st = JSON.parse(localStorage.getItem('ysr_platform_settings_v1') || '{}');
            st.accent = color;
            localStorage.setItem('ysr_platform_settings_v1', JSON.stringify(st));
        } catch (e) {}
        var a = api();
        if (a && a.db && a.ref && a.set) {
            try { a.set(a.ref(a.db, 'settings/platform/accent'), color); } catch (e) {}
        }
        toast('لون المنصة اتغير 🎨', '🎨');
    };

    /* ---------- مزامنة مفتاح المساعد للسحابة (للمشرف فقط) ---------- */
    /* ---------- حفظ مفتاح المساعد من لوحة الأدمن ورفعه للسحابة فورًا ---------- */
    /* ---------- تسجيل نشاط الطالب في RTDB ---------- */
    async function actSet(path, value) {
        var a = api(), uid = curUid();
        if (!a || !uid) return;
        try { await a.set(a.ref(a.db, 'users/' + uid + '/activity/' + path), value); } catch (e) {}
    }
    async function actBump(path) {
        var a = api(), uid = curUid();
        if (!a || !uid) return;
        try {
            var snap = await a.get(a.ref(a.db, 'users/' + uid + '/activity/' + path));
            var cur = (snap && snap.exists && snap.exists()) ? (Number(snap.val()) || 0) : 0;
            await a.set(a.ref(a.db, 'users/' + uid + '/activity/' + path), cur + 1);
        } catch (e) {}
    }
    window.ysrActivitySessionStart = async function () {
        var a = api(), uid = curUid();
        if (!a || !uid) return;
        try {
            sessionStorage.setItem('ysr_session_start', String(Date.now()));
            await actSet('lastSeen', Date.now());
            await actSet('devices/' + safeKey(devId()), Date.now());
            var snap = await a.get(a.ref(a.db, 'users/' + uid + '/activity/sessions'));
            var arr = (snap && snap.exists && snap.exists() && Array.isArray(snap.val())) ? snap.val() : [];
            arr.push({ at: Date.now(), minutes: 0, device: devId() });
            if (arr.length > 40) arr = arr.slice(-40);
            await actSet('sessions', arr);
        } catch (e) {}
    };
    window.ysrActivitySessionEnd = function () {
        var a = api(), uid = curUid();
        if (!a || !uid) return;
        var st = Number(sessionStorage.getItem('ysr_session_start') || 0);
        if (!st) return;
        var mins = Math.max(1, Math.round((Date.now() - st) / 60000));
        try {
            a.get(a.ref(a.db, 'users/' + uid + '/activity/sessions')).then(function (snap) {
                var arr = (snap && snap.exists && snap.exists() && Array.isArray(snap.val())) ? snap.val() : [];
                if (!arr.length) return;
                arr[arr.length - 1].minutes = mins;
                a.set(a.ref(a.db, 'users/' + uid + '/activity/sessions'), arr);
                a.set(a.ref(a.db, 'users/' + uid + '/activity/lastSeen'), Date.now());
            }).catch(function () {});
        } catch (e) {}
    };
    window.ysrActivityLesson = function (title, subject) {
        var a = api(), uid = curUid();
        if (!a || !uid || !title) return;
        try { if (window.ysrActivityNotify) window.ysrActivityNotify('lesson', String(title) + (subject ? ' — ' + String(subject) : '')); } catch (e) {}
        var k = safeKey(title);
        try {
            a.get(a.ref(a.db, 'users/' + uid + '/activity/lessons/' + k)).then(function (snap) {
                var cur = (snap && snap.exists && snap.exists()) ? snap.val() : null;
                a.set(a.ref(a.db, 'users/' + uid + '/activity/lessons/' + k), {
                    title: String(title).slice(0, 120), subject: subject || '', c: ((cur && cur.c) || 0) + 1, last: Date.now()
                });
            }).catch(function () {});
        } catch (e) {}
    };

    /* ---------- أسئلة المساعد + دقايق المنصة ---------- */
    window.ysrActivityAI = function (text) {
        var a = api(), uid = curUid();
        if (!a || !uid || !text) return;
        try {
            actBump('aiQuestions');
            a.set(a.ref(a.db, 'users/' + uid + '/activity/ai/' + ('q' + Date.now())), { q: String(text).slice(0, 200), at: Date.now() });
            a.set(a.ref(a.db, 'users/' + uid + '/activity/lastSeen'), Date.now());
        } catch (e) {}
    };
    /* ---------- سجل محادثات المساعد ونتايج الامتحانات (بيظهر للأدمن) ---------- */
    window.ysrLogAssistantChat = function (entry) {
        var a = api(), uid = curUid();
        if (!a || !uid || !entry || !a.set) return;
        var rec = {
            q: String(entry.q || '').slice(0, 1500),
            a: String(entry.a || '').slice(0, 6000),
            at: Date.now(),
            hasImage: !!entry.hasImage,
            hasVoice: !!entry.hasVoice,
            voiceSec: Number(entry.voiceSec) || 0
        };
        if (entry.thumb && String(entry.thumb).length < 90000) rec.thumb = entry.thumb;
        try {
            a.set(a.ref(a.db, 'users/' + uid + '/activity/aichat/c' + Date.now() + Math.random().toString(36).slice(2, 6)), rec);
            a.set(a.ref(a.db, 'users/' + uid + '/activity/lastSeen'), Date.now());
            a.get(a.ref(a.db, 'users/' + uid + '/activity/aichat')).then(function (snap) {
                var val = (snap && snap.exists && snap.exists()) ? snap.val() : null;
                if (!val) return;
                var keys = Object.keys(val).sort();
                if (keys.length <= 80) return;
                var upd = {};
                keys.slice(0, keys.length - 80).forEach(function (k) { upd['users/' + uid + '/activity/aichat/' + k] = null; });
                a.update(a.ref(a.db), upd);
            }).catch(function () {});
        } catch (e) {}
    };

    window.ysrLogExam = function (rec) {
        var a = api(), uid = curUid();
        if (!a || !uid || !rec || !a.set) return;
        var total = Number(rec.total) || 0;
        var correct = Number(rec.correct) || 0;
        var pct = (rec.pct !== undefined && rec.pct !== null) ? Number(rec.pct) : (total ? Math.round((correct / total) * 100) : 0);
        try {
            a.set(a.ref(a.db, 'users/' + uid + '/activity/exams/e' + Date.now()), {
                name: String(rec.name || 'امتحان').slice(0, 160),
                kind: String(rec.kind || 'امتحان').slice(0, 40),
                correct: correct, total: total, pct: Math.round(pct), at: Date.now()
            });
            a.get(a.ref(a.db, 'users/' + uid + '/activity/exams')).then(function (snap) {
                var val = (snap && snap.exists && snap.exists()) ? snap.val() : null;
                if (!val) return;
                var keys = Object.keys(val).sort();
                if (keys.length <= 120) return;
                var upd = {};
                keys.slice(0, keys.length - 120).forEach(function (k) { upd['users/' + uid + '/activity/exams/' + k] = null; });
                a.update(a.ref(a.db), upd);
            }).catch(function () {});
        } catch (e) {}
    };

    /* ---------- المشرف واحد بس: نشيل أي جهاز مشرف تاني ---------- */
    window.ysrActivityTick = function () {
        try { if (window.ysrActivityLog) window.ysrActivityLog.add(1); } catch (e) {}
        var a = api(), uid = curUid();
        if (!a || !uid) return;
        var st = Number(sessionStorage.getItem('ysr_session_start') || 0);
        if (!st) return;
        var mins = Math.max(1, Math.round((Date.now() - st) / 60000));
        try {
            a.get(a.ref(a.db, 'users/' + uid + '/activity/sessions')).then(function (snap) {
                var arr = (snap && snap.exists && snap.exists() && Array.isArray(snap.val())) ? snap.val() : [];
                if (!arr.length) arr.push({ at: st, minutes: 0, device: devId() });
                arr[arr.length - 1].minutes = mins;
                a.set(a.ref(a.db, 'users/' + uid + '/activity/sessions'), arr);
                a.set(a.ref(a.db, 'users/' + uid + '/activity/lastSeen'), Date.now());
                try {
                    var device = devId();
                    if (device && device !== 'DEV-LOCAL' && a.update) {
                        a.update(a.ref(a.db, 'yousry_platform_devices/' + device), { lastSeen: Date.now() });
                    }
                } catch (e) {}
            }).catch(function () {});
        } catch (e) {}
    };
    setInterval(function () { try { window.ysrActivityTick(); } catch (e) {} }, 60000);
    setTimeout(function () { try { window.ysrActivityTick(); } catch (e) {} }, 6000);

    /* ---------- ربط الدوال الموجودة ---------- */
    function wrap(name, after) {
        var fn = window[name];
        if (typeof fn !== 'function' || fn.__ysrWrapped) return;
        var w = function () {
            var r = fn.apply(this, arguments);
            try { after.apply(this, arguments); } catch (e) {}
            return r;
        };
        w.__ysrWrapped = true;
        window[name] = w;
    }
    wrap('sendRoomMessage', function () {
        try {
            var room = localStorage.getItem('yousry_room_code_display') || 'الغرفة';
            actBump('chats/' + safeKey(room));
        } catch (e) {}
    });
    window.addEventListener('beforeunload', function () { try { window.ysrActivitySessionEnd(); } catch (e) {} });

    /* ---------- كروت محادثات المساعد + الامتحانات ---------- */
    function ysrAiKindBadges(e) {
        var b = '';
        if (e && e.hasImage) b += '<span class="inline-block text-[9px] font-black px-1.5 py-0.5 rounded-md bg-brand-500/20 text-brand-500 align-middle">📷 صورة</span> ';
        if (e && e.hasVoice) b += '<span class="inline-block text-[9px] font-black px-1.5 py-0.5 rounded-md bg-emerald-500/20 text-emerald-500 align-middle">🎤 تسجيل صوتي' + (e.voiceSec ? ' ' + Math.round(e.voiceSec) + ' ث' : '') + '</span>';
        return b;
    }
    function ysrAiChatCard(e, who, at) {
        var badges = ysrAiKindBadges(e);
        var thumb = (e && e.thumb) ? '<img src="' + e.thumb + '" alt="صورة الطالب" class="mt-1.5 w-24 h-24 object-cover rounded-xl border border-slate-300 dark:border-slate-600">' : '';
        return '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-1.5">' +
            '<div class="flex items-center justify-between gap-2 flex-wrap">' +
                '<span class="text-[11px] font-black text-brand-500">👤 ' + escapeHTML(who || 'طالب') + '</span>' +
                '<span class="text-[10px] font-bold text-slate-400">' + fmtDate(at || (e && e.at)) + '</span>' +
            '</div>' +
            '<div class="text-[12px] font-black text-slate-700 dark:text-slate-100 leading-snug">❓ ' + escapeHTML((e && e.q) || '') + ' ' + badges + '</div>' +
            thumb +
            '<div class="text-[11px] font-bold text-slate-600 dark:text-slate-300 leading-snug whitespace-pre-line">🤖 ' + escapeHTML((e && e.a) || '') + '</div>' +
            '</div>';
    }
    function ysrExamCard(e, who) {
        var pct = Number(e && e.pct) || 0;
        var color = pct >= 85 ? 'text-emerald-500' : (pct >= 50 ? 'text-amber-500' : 'text-rose-500');
        return '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-1">' +
            '<div class="flex items-center justify-between gap-2 flex-wrap">' +
                '<span class="text-[11px] font-black text-brand-500">👤 ' + escapeHTML(who || 'طالب') + '</span>' +
                '<span class="text-[10px] font-bold text-slate-400">' + fmtDate(e && e.at) + '</span>' +
            '</div>' +
            '<div class="text-[12px] font-black text-slate-700 dark:text-slate-100 leading-snug">📝 ' + escapeHTML((e && e.name) || 'امتحان') + '</div>' +
            '<div class="text-[11px] font-bold text-slate-500 dark:text-slate-300">' + escapeHTML((e && e.kind) || 'امتحان') + ' • صح <span class="font-en" dir="ltr">' + (Number(e && e.correct) || 0) + '</span> من <span class="font-en" dir="ltr">' + (Number(e && e.total) || 0) + '</span> • <span class="' + color + ' font-black font-en" dir="ltr">' + pct + '%</span></div>' +
            '</div>';
    }

    window.ysrInsightsOpen = function (tab) {
        var m = document.getElementById('ysr-insights-modal');
        if (!m) return;
        if (!false) { showToast('الشاشة دي للمشرف بس 🔒', '⚠️'); return; }
        m.classList.remove('hidden');
        m.classList.add('flex');
        window.ysrInsightsTab(tab || 'ai');
    };
    window.ysrInsightsClose = function () {
        var m = document.getElementById('ysr-insights-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    };
    window.ysrInsightsTab = function (tab) {
        window.__ysrInsTab = tab;
        var a1 = document.getElementById('ysr-ins-ai'), a2 = document.getElementById('ysr-ins-exams');
        if (a1) a1.className = tab === 'ai' ? 'flex-1 py-2 rounded-xl bg-brand-600 text-white text-[11px] sm:text-xs font-black cursor-pointer' : 'flex-1 py-2 rounded-xl bg-slate-100 dark:bg-midnight-800 text-slate-500 dark:text-slate-300 text-[11px] sm:text-xs font-black cursor-pointer';
        if (a2) a2.className = tab === 'exams' ? 'flex-1 py-2 rounded-xl bg-amber-500 text-midnight-950 text-[11px] sm:text-xs font-black cursor-pointer' : 'flex-1 py-2 rounded-xl bg-slate-100 dark:bg-midnight-800 text-slate-500 dark:text-slate-300 text-[11px] sm:text-xs font-black cursor-pointer';
        var sub = document.getElementById('ysr-ins-sub');
        if (sub) sub.textContent = tab === 'ai' ? 'كل اللي الطلبة كتبوه للمساعد وردّه عليهم' : 'كل امتحان عمله الطلبة ودرجته';
        window.ysrInsightsLoad();
    };
    window.ysrInsightsLoad = async function () {
        var body = document.getElementById('ysr-ins-body');
        if (!body) return;
        body.innerHTML = '<p class="text-slate-400 font-bold text-center py-6">بنجيب البيانات…</p>';
        var a = api();
        if (!a || !a.get) { body.innerHTML = '<p class="text-rose-500 font-bold text-center py-6">الاتصال لسه بيجهز — جرب تاني</p>'; return; }
        try {
            var snap = await a.get(a.ref(a.db, 'users'));
            window.__ysrInsData = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
            window.ysrInsightsRender();
        } catch (e) {
            body.innerHTML = '<p class="text-rose-500 font-bold text-center py-6">مش قادر أجيب البيانات: ' + escapeHTML(e.message || '') + '</p>';
        }
    };
    window.ysrInsightsRender = function () {
        var body = document.getElementById('ysr-ins-body');
        if (!body) return;
        var users = window.__ysrInsData || {};
        var tab = window.__ysrInsTab || 'ai';
        var q = ((document.getElementById('ysr-ins-search') || {}).value || '').trim().toLowerCase();
        var rows = [];
        Object.keys(users).forEach(function (uid) {
            var u = users[uid] || {};
            var act = u.activity || {};
            var name = u.name || u.email || uid;
            if (q && String(name).toLowerCase().indexOf(q) === -1 && String(uid).toLowerCase().indexOf(q) === -1) return;
            var src = tab === 'ai' ? act.aichat : act.exams;
            if (!src || typeof src !== 'object') return;
            Object.keys(src).forEach(function (k) {
                var e = src[k] || {};
                rows.push({ name: name, at: Number(e.at) || 0, e: e });
            });
        });
        rows.sort(function (x, y) { return y.at - x.at; });
        if (!rows.length) {
            body.innerHTML = '<p class="text-slate-400 font-bold text-center py-8">لسه مفيش بيانات' + (q ? ' للطالب ده' : '') + ' — أول ما الطلبة تستخدم المساعد أو تعمل امتحان هتلاقيها هنا.</p>';
            return;
        }
        var shown = rows.slice(0, 200);
        var head = '<p class="text-[11px] font-black text-slate-400 text-center">' + rows.length + ' عنصر' + (rows.length > shown.length ? ' — بيظهر أحدث ٢٠٠' : '') + '</p>';
        body.innerHTML = head + shown.map(function (r) {
            return tab === 'ai' ? ysrAiChatCard(r.e, r.name, r.at) : ysrExamCard(r.e, r.name);
        }).join('');
    };

    /* ---------- لوحة نشاط الطالب للأدمن ---------- */
    function fmtDate(ts) { try { return new Date(ts).toLocaleString('ar-EG', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } }
    window.ysrOpenStudentActivity = async function (uid, name) {
        var m = document.getElementById('ysr-activity-modal');
        var body = document.getElementById('ysr-activity-body');
        if (!m || !body) return;
        m.classList.remove('hidden'); m.classList.add('flex');
        body.innerHTML = '<p class="text-slate-400 font-bold">بنجيب البيانات…</p>';
        var a = api();
        if (!a) { body.innerHTML = '<p class="text-rose-500 font-bold">الاتصال لسه بيجهز</p>'; return; }
        try {
            var uSnap = await a.get(a.ref(a.db, 'users/' + uid));
            var u = (uSnap && uSnap.exists && uSnap.exists()) ? uSnap.val() : {};
            var act = u.activity || {};
            var sessions = Array.isArray(act.sessions) ? act.sessions : [];
            var totalMin = sessions.reduce(function (x, s) { return x + (Number(s.minutes) || 0); }, 0);
            var lessons = act.lessons && typeof act.lessons === 'object' ? Object.values(act.lessons) : [];
            lessons.sort(function (x, y) { return (y.last || 0) - (x.last || 0); });
            var chats = act.chats && typeof act.chats === 'object' ? Object.entries(act.chats) : [];
            var devices = act.devices && typeof act.devices === 'object' ? Object.entries(act.devices) : [];
            var ai = Number(act.aiQuestions) || 0;
            var html = '';
            html += '<div class="p-3 rounded-2xl bg-brand-500/10 border border-brand-500/30 space-y-1">' +
                '<p class="font-black text-brand-500 text-sm">' + (u.name || name || 'طالب') + '</p>' +
                '<p class="text-[11px] font-bold text-slate-500 dark:text-slate-300" dir="ltr">' + (u.email || '—') + '</p>' +
                '<p class="text-[11px] font-bold text-slate-400">الحالة: ' + (u.status === 'approved' ? 'مقبول ✅' : u.status === 'rejected' ? 'مرفوض ❌' : 'قيد الموافقة ⏳') +
                (act.lastSeen ? ' • آخر دخول: ' + fmtDate(act.lastSeen) : '') + '</p></div>';
            html += '<div class="grid grid-cols-2 gap-2">' +
                '<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><span class="block text-[10px] text-slate-400 font-black">مدة القعود</span><strong class="text-emerald-500">' + totalMin + ' دقيقة</strong></div>' +
                '<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><span class="block text-[10px] text-slate-400 font-black">عدد الجلسات</span><strong class="text-brand-500">' + sessions.length + '</strong></div>' +
                '<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><span class="block text-[10px] text-slate-400 font-black">أسئلة المساعد</span><strong class="text-amber-500">' + ai + '</strong></div>' +
                '<div class="p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><span class="block text-[10px] text-slate-400 font-black">دروس فتحها</span><strong class="text-rose-400">' + lessons.length + '</strong></div>' +
                '</div>';
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><p class="font-black text-[11px] mb-1">📚 اللي فتحه وذاكره:</p>' +
                (lessons.length ? lessons.slice(0, 12).map(function (l) {
                    return '<p class="text-[11px] font-bold text-slate-600 dark:text-slate-300">• ' + escapeHTML(l.title || '') + (l.subject ? ' <span class="text-slate-400">(' + escapeHTML(l.subject) + ')</span>' : '') + ' <span class="text-slate-400">×' + (l.c || 1) + '</span></p>';
                }).join('') : '<p class="text-[11px] text-slate-400 font-bold">لسه مفتحش دروس</p>') + '</div>';
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><p class="font-black text-[11px] mb-1">💬 دردش في:</p>' +
                (chats.length ? chats.map(function (c) { return '<p class="text-[11px] font-bold text-slate-600 dark:text-slate-300">• ' + escapeHTML(c[0]) + ' <span class="text-slate-400">(' + c[1] + ')</span></p>'; }).join('') : '<p class="text-[11px] text-slate-400 font-bold">مفيش دردشة</p>') + '</div>';
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><p class="font-black text-[11px] mb-1">📱 الأجهزة:</p>' +
                (devices.length ? devices.map(function (d) { return '<p class="text-[11px] font-bold text-slate-600 dark:text-slate-300" dir="ltr">• ' + escapeHTML(d[0]) + '</p>'; }).join('') : '<p class="text-[11px] text-slate-400 font-bold">مفيش أجهزة مسجلة</p>') + '</div>';
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><p class="font-black text-[11px] mb-1">🕒 آخر الجلسات:</p>' +
                (sessions.length ? sessions.slice(-8).reverse().map(function (s) {
                    return '<p class="text-[11px] font-bold text-slate-600 dark:text-slate-300">• ' + fmtDate(s.at) + ' — ' + (s.minutes || 0) + ' دقيقة</p>';
                }).join('') : '<p class="text-[11px] text-slate-400 font-bold">مفيش جلسات</p>') + '</div>';
            var calls = act.calls && typeof act.calls === 'object' ? Object.values(act.calls) : [];
            calls.sort(function (x, y) { return (y.at || 0) - (x.at || 0); });
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700"><p class="font-black text-[11px] mb-1">📞 المكالمات:</p>' +
                (calls.length ? calls.slice(0, 10).map(function (c) {
                    var dur = (Number(c.talkSec) || 0) > 0
                        ? ' • المكالمة ' + Math.floor(c.talkSec / 60) + ':' + String(c.talkSec % 60).padStart(2, '0')
                        : ' • مردّش';
                    return '<p class="text-[11px] font-bold text-slate-600 dark:text-slate-300">• ' + (c.dir === 'in' ? 'من ' : 'إلى ') + escapeHTML(c.peer || '') + ' — رنّت ' + (Number(c.ringSec) || 0) + ' ثانية' + dur + ' <span class="text-slate-400">' + fmtDate(c.at) + '</span></p>';
                }).join('') : '<p class="text-[11px] text-slate-400 font-bold">مفيش مكالمات</p>') + '</div>';
            var aichat = act.aichat && typeof act.aichat === 'object' ? Object.values(act.aichat) : [];
            aichat.sort(function (x, y) { return (y.at || 0) - (x.at || 0); });
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-2"><p class="font-black text-[11px]">💬 محادثات المساعد (' + aichat.length + '):</p>' +
                (aichat.length ? aichat.slice(0, 12).map(function (e) { return ysrAiChatCard(e, u.name || name, e.at); }).join('')
                    : '<p class="text-[11px] text-slate-400 font-bold">لسه مفيش محادثات</p>') + '</div>';
            var examsList = act.exams && typeof act.exams === 'object' ? Object.values(act.exams) : [];
            examsList.sort(function (x, y) { return (y.at || 0) - (x.at || 0); });
            var avg = examsList.length ? Math.round(examsList.reduce(function (t, e) { return t + (Number(e.pct) || 0); }, 0) / examsList.length) : 0;
            html += '<div class="p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-2"><p class="font-black text-[11px]">📝 الامتحانات (' + examsList.length + (examsList.length ? ' • متوسط ' + avg + '%' : '') + '):</p>' +
                (examsList.length ? examsList.slice(0, 12).map(function (e) { return ysrExamCard(e, u.name || name); }).join('')
                    : '<p class="text-[11px] text-slate-400 font-bold">لسه معملش امتحانات</p>') + '</div>';
            body.innerHTML = html;
        } catch (e) {
            body.innerHTML = '<p class="text-rose-500 font-bold">مش قادر أجيب البيانات: ' + escapeHTML(e.message || '') + '</p>';
        }
    };
    window.ysrActivityClose = function () {
        var m = document.getElementById('ysr-activity-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    };


})();
