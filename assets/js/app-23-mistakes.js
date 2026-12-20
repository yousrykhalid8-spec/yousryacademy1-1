/* =====================================================================
   منظم — «أخطائي»: بنك غلطات تلقائي + صفحة تدريب على الغلط بس
   ---------------------------------------------------------------------
   الفكرة: أي سؤال الطالب يغلطه (في امتحان كتب المنصة أو اختبار درس أو
   تدريب) بيتسجل لوحده. صفحة «أخطائي» بتعرض الغلطات وبس، وبتخليه يعيد
   حلّها. السؤال بيتشال من القائمة لما يجاوبه صح مرتين متتاليتين.
   مكان التخزين: users/{uid}/mistakes  (نفس مشروع فايربيس yousrychat)
   ===================================================================== */
(function () {
    'use strict';

    var DB_PATH = 'mistakes';
    var CLEAR_AFTER = 2;              /* صح كام مرة متتالية قبل ما يتشال */
    var state = { items: {}, loaded: false, loading: false, filter: '', subject: '' };
    var drill = { list: [], idx: 0, right: 0, wrong: 0 };
    var stateUid = '';

    function el(id) { return document.getElementById(id); }
    function api() { return window.__ysrApi || null; }
    function uid() {
        try {
            var u = (window.currentUser && window.currentUser.uid) ||
                (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) || '';
            return /^[A-Za-z0-9_-]{1,128}$/.test(String(u)) ? String(u) : '';
        } catch (e) { return ''; }
    }
    function localKey() { return 'ysr_mistakes_v1_' + (uid() || 'guest'); }
    function hasMatchingAuth(api, userUid) {
        try { return !!(api && api.auth && api.auth.currentUser && String(api.auth.currentUser.uid) === String(userUid)); }
        catch (e) { return false; }
    }
    function esc(t) {
        return String(t === undefined || t === null ? '' : t)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function toast(m, e) {
        try { if (typeof window.showToast === 'function') return window.showToast(m, e || ''); } catch (x) {}
    }
    function nowLabel(ts) {
        try {
            var d = new Date(Number(ts) || Date.now());
            return d.toLocaleDateString('ar-EG', { day: '2-digit', month: '2-digit' });
        } catch (e) { return ''; }
    }
    /* مفتاح ثابت للسؤال: نفس السؤال مايتكررش في القائمة */
    function qKey(text) {
        var s = String(text || '').replace(/\s+/g, ' ').trim().toLowerCase();
        var h = 5381;
        for (var i = 0; i < s.length; i++) { h = ((h * 33) ^ s.charCodeAt(i)) >>> 0; }
        return 'q' + h.toString(36);
    }

    /* ---------------- الحفظ ---------------- */
    function activateUser() {
        var next = uid() || 'guest';
        if (next !== stateUid) {
            stateUid = next;
            state.items = {};
            state.loaded = false;
            state.loading = false;
            localLoad();
        }
    }
    function localSave() {
        try { localStorage.setItem(localKey(), JSON.stringify(state.items)); } catch (e) {}
    }
    function localLoad() {
        try {
            var raw = JSON.parse(localStorage.getItem(localKey()) || '{}');
            if (raw && typeof raw === 'object') state.items = raw;
        } catch (e) {}
    }

    function pushItem(key, item) {
        var a = api(), u = uid();
        if (!a || !a.set || !u || !hasMatchingAuth(a, u)) { localSave(); return; }
        try {
            var write = a.set(a.ref(a.db, 'users/' + u + '/' + DB_PATH + '/' + key), item);
            if (write && write.catch) write.catch(function () { localSave(); });
        } catch (e) { localSave(); }
    }
    function dropItem(key) {
        var a = api(), u = uid();
        delete state.items[key];
        localSave();
        if (!a || !a.set || !u || !hasMatchingAuth(a, u)) return;
        try {
            var write = a.set(a.ref(a.db, 'users/' + u + '/' + DB_PATH + '/' + key), null);
            if (write && write.catch) write.catch(function () {});
        } catch (e) {}
    }

    /* ---------------- التسجيل من الامتحانات ---------------- */
    window.ysrRecordMistake = function (o) {
        activateUser();
        if (!o || !o.q || !Array.isArray(o.options) || o.options.length < 2) return;
        var u = uid();
        if (!u) return;                       /* الزائر مش بيتسجل له حاجة */
        var key = qKey(o.q);
        var prev = state.items[key] || {};
        var item = {
            q: String(o.q).slice(0, 1200),
            options: o.options.slice(0, 6).map(function (x) { return String(x).slice(0, 400); }),
            correct: Math.max(0, Math.min(5, parseInt(o.correct, 10) || 0)),
            exp: String(o.exp || o.explanation || '').slice(0, 800),
            subject: String(o.subject || prev.subject || '').slice(0, 40),
            book: String(o.book || prev.book || '').slice(0, 60),
            lesson: String(o.lesson || prev.lesson || '').slice(0, 80),
            source: String(o.source || prev.source || '').slice(0, 40),
            wrongCount: (Number(prev.wrongCount) || 0) + 1,
            rightStreak: 0,
            addedAt: Number(prev.addedAt) || Date.now(),
            lastAt: Date.now()
        };
        state.items[key] = item;
        pushItem(key, item);
    };

    window.ysrMistakeCorrect = function (text) {
        activateUser();
        var u = uid();
        if (!u || !text) return;
        var key = qKey(text);
        var prev = state.items[key];
        if (!prev) return;
        var streak = (Number(prev.rightStreak) || 0) + 1;
        if (streak >= CLEAR_AFTER) { dropItem(key); return; }
        prev.rightStreak = streak;
        prev.lastAt = Date.now();
        state.items[key] = prev;
        pushItem(key, prev);
    };

    /* ---------------- القراءة والعرض ---------------- */
    function load(force) {
        activateUser();
        var a = api(), u = uid();
        if (!a || !a.get || !u || state.loading) return Promise.resolve();
        if (!hasMatchingAuth(a, u)) { localLoad(); state.loaded = true; return Promise.resolve(); }
        if (state.loaded && !force) return Promise.resolve();
        state.loading = true;
        return a.get(a.ref(a.db, 'users/' + u + '/' + DB_PATH))
            .then(function (snap) {
                var v = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
                /* لو في السحابة حاجة نستخدمها، وإلا نحتفظ بالنسخة المحلية */
                if (Object.keys(v).length) { state.items = v; localSave(); }
                state.loaded = true;
            })
            .catch(function () { localLoad(); state.loaded = true; })
            .then(function () { state.loading = false; });
    }

    function subjects() {
        var set = {};
        Object.keys(state.items).forEach(function (k) {
            var s = state.items[k] && state.items[k].subject;
            if (s) set[s] = 1;
        });
        return Object.keys(set);
    }

    function filtered() {
        var q = String(state.filter || '').trim().toLowerCase();
        return Object.keys(state.items)
            .filter(function (k) { return /^q[a-z0-9]+$/.test(k); })
            .map(function (k) { return { key: k, it: state.items[k] }; })
            .filter(function (row) {
                if (!row.it || !row.it.q) return false;
                if (state.subject && row.it.subject !== state.subject) return false;
                if (q && String(row.it.q).toLowerCase().indexOf(q) === -1) return false;
                return true;
            })
            .sort(function (a, b) { return (Number(b.it.lastAt) || 0) - (Number(a.it.lastAt) || 0); });
    }

    function badge() {
        var b = el('nav-mistakes-count');
        if (!b) return;
        var n = Object.keys(state.items).length;
        if (n > 0) { b.textContent = n > 99 ? '99+' : String(n); b.classList.remove('hidden'); }
        else b.classList.add('hidden');
    }

    function render() {
        activateUser();
        var list = el('ysr-mistakes-list');
        if (!list) return;
        badge();
        var rows = filtered();
        var total = Object.keys(state.items).length;
        var cnt = el('ysr-mistakes-count');
        if (cnt) cnt.textContent = total ? (total + ' سؤال في القائمة') : 'مفيش غلطات متسجلة';

        var sel = el('ysr-mistakes-subject');
        if (sel && !sel.dataset.filled) {
            sel.dataset.filled = '1';
            subjects().forEach(function (s) {
                var o = document.createElement('option');
                o.value = s; o.textContent = s; sel.appendChild(o);
            });
        }

        if (!rows.length) {
            list.innerHTML = '<div class="col-span-full text-center p-8 rounded-3xl bg-slate-50 dark:bg-midnight-850 border border-dashed border-slate-300 dark:border-slate-700">' +
                '<div class="text-4xl mb-2">🎯</div>' +
                '<p class="text-sm font-black">مفيش غلطات هنا</p>' +
                '<p class="text-[11px] font-bold text-slate-500 dark:text-slate-400 mt-1">أي سؤال تغلط فيه في امتحان أو اختبار درس هيتسجل هنا لوحده، وتقدر تعيده لحد ما تثبت إنك عرفته.</p>' +
                '</div>';
            return;
        }

        list.innerHTML = rows.map(function (row) {
            var it = row.it;
            var meta = [it.subject, it.book, it.lesson].filter(Boolean).join(' • ');
            return '<div class="p-4 rounded-2xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 space-y-2">' +
                '<div class="flex items-start justify-between gap-2">' +
                '<p class="text-sm font-black leading-relaxed">' + esc(it.q) + '</p>' +
                '<button onclick="ysrMistakeRemove(\'' + row.key + '\')" title="شيل من القائمة" class="shrink-0 w-7 h-7 rounded-lg bg-rose-500/10 text-rose-500 text-xs font-black cursor-pointer">✕</button>' +
                '</div>' +
                (meta ? '<p class="text-[10px] font-bold text-slate-400">' + esc(meta) + '</p>' : '') +
                '<div class="flex items-center justify-between gap-2 pt-1">' +
                '<span class="text-[10px] font-black px-2 py-1 rounded-lg bg-amber-500/15 text-amber-600 dark:text-amber-400">غلطتها ' + (Number(it.wrongCount) || 1) + ' مرة</span>' +
                '<span class="text-[10px] font-bold text-slate-400">' + (it.rightStreak ? ('صح ' + it.rightStreak + '/' + CLEAR_AFTER) : 'لسه ماجاوبتهاش صح') + ' • ' + nowLabel(it.lastAt) + '</span>' +
                '</div></div>';
        }).join('');
    }

    window.ysrMistakeRemove = function (key) {
        if (!/^q[a-z0-9]+$/.test(String(key || '')) || !state.items[key]) return;
        if (!window.confirm('تشيل السؤال ده من قائمة أخطائك؟')) return;
        dropItem(key);
        render();
    };

    window.ysrMistakesOpen = function () {
        localLoad();
        render();
        load(true).then(render);
    };

    /* ---------------- التدريب على الغلط ---------------- */
    function ensureDrillModal() {
        var m = el('ysr-drill-modal');
        if (m) return m;
        m = document.createElement('div');
        m.id = 'ysr-drill-modal';
        m.className = 'hidden fixed inset-0 z-[170] bg-black/85 backdrop-blur-md items-center justify-center p-3';
        m.innerHTML = '<div class="w-full max-w-lg max-h-[92vh] overflow-y-auto rounded-3xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 p-5 space-y-4">' +
            '<div class="flex items-center justify-between gap-2">' +
            '<p class="text-sm font-black">🎯 تدريب على الغلط</p>' +
            '<button onclick="ysrDrillClose()" class="w-8 h-8 rounded-full bg-slate-100 dark:bg-midnight-800 text-xs font-black cursor-pointer">✕</button>' +
            '</div>' +
            '<div id="ysr-drill-progress" class="text-[11px] font-black text-slate-400"></div>' +
            '<div id="ysr-drill-body" class="space-y-3"></div>' +
            '</div>';
        document.body.appendChild(m);
        return m;
    }

    window.ysrDrillStart = function () {
        var rows = filtered();
        if (!rows.length) { toast('مفيش غلطات تتدرب عليها 👌', '🎯'); return; }
        drill = { list: rows.slice(0, 20), idx: 0, right: 0, wrong: 0 };
        var m = ensureDrillModal();
        m.classList.remove('hidden'); m.classList.add('flex');
        window.ysrDrillPaint();
    };

    window.ysrDrillClose = function () {
        var m = el('ysr-drill-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
        render();
    };

    window.ysrDrillPaint = function () {
        var body = el('ysr-drill-body'), prog = el('ysr-drill-progress');
        if (!body) return;
        if (drill.idx >= drill.list.length) {
            body.innerHTML = '<div class="text-center space-y-3 py-4">' +
                '<div class="text-4xl">🏁</div>' +
                '<p class="text-sm font-black">خلصت التدريب</p>' +
                '<p class="text-[12px] font-bold text-slate-500 dark:text-slate-400">صح ' + drill.right + ' • غلط ' + drill.wrong + '</p>' +
                '<p class="text-[11px] font-bold text-slate-400">السؤال بيتشال من القائمة لما تجاوبه صح مرتين متتاليتين.</p>' +
                '<button onclick="ysrDrillClose()" class="w-full py-3 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-black cursor-pointer">تمام</button>' +
                '</div>';
            if (prog) prog.textContent = '';
            return;
        }
        var row = drill.list[drill.idx];
        var it = row.it;
        if (prog) prog.textContent = 'سؤال ' + (drill.idx + 1) + ' من ' + drill.list.length;
        body.innerHTML = '<p class="text-sm font-black leading-relaxed">' + esc(it.q) + '</p>' +
            '<div class="space-y-2">' + (it.options || []).map(function (o, i) {
                return '<button onclick="ysrDrillAnswer(' + i + ')" class="w-full text-right p-3 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 hover:border-brand-500 text-xs sm:text-sm font-bold cursor-pointer">' + esc(o) + '</button>';
            }).join('') + '</div>' +
            '<div id="ysr-drill-feedback" class="hidden p-3 rounded-xl text-xs font-bold"></div>';
    };

    window.ysrDrillAnswer = function (pick) {
        var row = drill.list[drill.idx];
        if (!row) return;
        var it = row.it;
        var right = Number(pick) === Number(it.correct);
        var fb = el('ysr-drill-feedback');
        if (right) {
            drill.right++;
            window.ysrMistakeCorrect(it.q);
            if (fb) {
                fb.className = 'p-3 rounded-xl text-xs font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-700 dark:text-emerald-300';
                fb.innerHTML = '✅ صح. ' + (it.exp ? '<br><span class="opacity-90">💡 ' + esc(it.exp) + '</span>' : '');
            }
        } else {
            drill.wrong++;
            window.ysrRecordMistake({
                q: it.q, options: it.options, correct: it.correct, exp: it.exp,
                subject: it.subject, book: it.book, lesson: it.lesson, source: 'drill'
            });
            if (fb) {
                fb.className = 'p-3 rounded-xl text-xs font-bold bg-rose-500/15 border border-rose-500/30 text-rose-700 dark:text-rose-300';
                fb.innerHTML = '❌ الإجابة الصح: <strong>' + esc((it.options || [])[it.correct] || '') + '</strong>' + (it.exp ? '<br><span class="opacity-90">💡 ' + esc(it.exp) + '</span>' : '');
            }
        }
        if (fb) fb.classList.remove('hidden');
        drill.idx++;
        setTimeout(window.ysrDrillPaint, 1400);
    };

    /* ---------------- التهيئة ---------------- */
    function bindInputs() {
        var s = el('ysr-mistakes-search');
        if (s && !s.dataset.bound) {
            s.dataset.bound = '1';
            s.addEventListener('input', function () { state.filter = s.value; render(); });
        }
        var f = el('ysr-mistakes-subject');
        if (f && !f.dataset.bound) {
            f.dataset.bound = '1';
            f.addEventListener('change', function () { state.subject = f.value; render(); });
        }
    }

    function boot() {
        bindInputs();
        activateUser();
        render();
        /* بعد ما الدخول يخلص نجيب القائمة من السحابة */
        setTimeout(function () { load(true).then(render); }, 2500);
        try { window.addEventListener('ysr-auth', function () {
            activateUser(); render();
            setTimeout(function () { load(true).then(render); }, 1500);
        }); } catch (e) {}
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
    window.addEventListener('load', function () { bindInputs(); render(); });
})();
