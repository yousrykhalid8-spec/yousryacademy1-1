/* ===== اختيار مكان حفظ السؤال المولّد في بنك الأسئلة ===== */
(function () {
    'use strict';
    var pending = null;

    function names() {
        var out = {};
        try { AI_KB.forEach(function (x) { out[x.id] = x.emoji ? (x.emoji + ' ' + x.name) : x.name; }); } catch (e) {}
        return out;
    }
    function bankBooks() {
        var out = [];
        try { (window.EXAM_BANK_DATA && window.EXAM_BANK_DATA.books || []).forEach(function (b) { out.push(b); }); } catch (e) {}
        try {
            var raw = JSON.parse(localStorage.getItem('yousry_custom_bank_v1') || '{}');
            (raw.books || []).forEach(function (b) { out.push(b); });
        } catch (e) {}
        return out;
    }
    function opts(sel, list, valueKey, labelKey, emptyLabel) {
        if (!sel) return;
        var html = emptyLabel ? '<option value="">' + emptyLabel + '</option>' : '';
        list.forEach(function (o) {
            var v = typeof o === 'string' ? o : o[valueKey];
            var l = typeof o === 'string' ? o : o[labelKey];
            html += '<option value="' + String(v).replace(/"/g, '&quot;') + '">' + String(l).replace(/</g, '&lt;') + '</option>';
        });
        sel.innerHTML = html;
    }
    function curBook() {
        var books = bankBooks();
        var sub = (document.getElementById('ysr-qb-subject') || {}).value || '';
        var name = (document.getElementById('ysr-qb-book') || {}).value || '';
        var hit = null;
        books.forEach(function (b) { if (b.subject === sub && b.name === name) hit = b; });
        return hit;
    }

    window.ysrQBankFillBooks = function () {
        var sub = (document.getElementById('ysr-qb-subject') || {}).value || '';
        var books = bankBooks().filter(function (b) { return b.subject === sub; });
        opts(document.getElementById('ysr-qb-book'), books.map(function (b) { return b.name; }), 'name', 'name');
        window.ysrQBankFillUnits();
    };
    window.ysrQBankFillUnits = function () {
        var b = curBook();
        var units = (b && b.units) || [];
        opts(document.getElementById('ysr-qb-unit'), units.map(function (u) { return u.name; }), 'name', 'name');
        window.ysrQBankFillLessons();
    };
    window.ysrQBankFillLessons = function () {
        var b = curBook();
        var uname = (document.getElementById('ysr-qb-unit') || {}).value || '';
        var u = null;
        ((b && b.units) || []).forEach(function (x) { if (x.name === uname) u = x; });
        var lessons = (u && u.lessons) || [];
        opts(document.getElementById('ysr-qb-lesson'), lessons.map(function (l) { return l.name; }), 'name', 'name');
    };

    window.ysrQBankClose = function () {
        var m = document.getElementById('ysr-qbank-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
        pending = null;
    };

    window.aiAddOneQuestion = function (id, i) {
        var pack = aiQRegistry[id];
        var q = pack && Array.isArray(pack.questions) ? pack.questions[i] : null;
        if (!q) return;
        pending = { id: id, i: i, q: q, pack: pack };
        var m = document.getElementById('ysr-qbank-modal');
        if (!m) return;
        var subSel = document.getElementById('ysr-qb-subject');
        var nm = names();
        var subs = [];
        bankBooks().forEach(function (b) { if (b.subject && subs.indexOf(b.subject) === -1) subs.push(b.subject); });
        if (!subs.length) subs = ['physics'];
        subSel.innerHTML = subs.map(function (x) { return '<option value="' + x + '">' + (nm[x] || x) + '</option>'; }).join('');
        var want = pack && pack.subject ? pack.subject : '';
        if (want && subs.indexOf(want) !== -1) subSel.value = want;
        window.ysrQBankFillBooks();
        try {
            var bSel = document.getElementById('ysr-qb-book');
            if (pack && pack.book && Array.prototype.some.call(bSel.options, function (o) { return o.value === pack.book; })) bSel.value = pack.book;
            window.ysrQBankFillUnits();
            var uSel = document.getElementById('ysr-qb-unit');
            if (pack && pack.unit && Array.prototype.some.call(uSel.options, function (o) { return o.value === pack.unit; })) uSel.value = pack.unit;
            window.ysrQBankFillLessons();
            var lSel = document.getElementById('ysr-qb-lesson');
            if (pack && pack.lesson && Array.prototype.some.call(lSel.options, function (o) { return o.value === pack.lesson; })) lSel.value = pack.lesson;
        } catch (e) {}
        var msg = document.getElementById('ysr-qb-msg'); if (msg) msg.classList.add('hidden');
        var newL = document.getElementById('ysr-qb-lesson-new'); if (newL) newL.value = '';
        m.classList.remove('hidden'); m.classList.add('flex');
    };

    window.ysrQBankSave = function () {
        if (!pending) return;
        var msg = document.getElementById('ysr-qb-msg');
        var subject = (document.getElementById('ysr-qb-subject') || {}).value || '';
        var book = (document.getElementById('ysr-qb-book') || {}).value || '';
        var unit = (document.getElementById('ysr-qb-unit') || {}).value || '';
        var lesson = ((document.getElementById('ysr-qb-lesson-new') || {}).value || '').trim() || (document.getElementById('ysr-qb-lesson') || {}).value || '';
        if (!subject || !book || !unit || !lesson) {
            if (msg) { msg.textContent = 'اختار المادة والكتاب والوحدة والدرس الأول.'; msg.classList.remove('hidden'); }
            return;
        }
        if (typeof window.cqAddQuestions !== 'function') {
            if (msg) { msg.textContent = 'بنك الأسئلة مش محمّل — حدّث الصفحة.'; msg.classList.remove('hidden'); }
            return;
        }
        var n = window.cqAddQuestions(subject, book, unit, lesson, [pending.q]);
        var btn = document.getElementById('ai-q-add-one-' + pending.id + '-' + pending.i);
        if (btn) {
            btn.disabled = true;
            btn.textContent = n > 0 ? ('✅ اتحفظ في: ' + lesson) : '⚠️ مش اتضاف';
            btn.className = n > 0
                ? 'mt-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-black border border-emerald-500/30'
                : 'mt-1 px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-black border border-rose-500/30';
        }
        try { showToast(n > 0 ? ('السؤال اتحفظ في «' + lesson + '» ✅') : 'السؤال مش صالح يتضاف', n > 0 ? '✅' : '⚠️'); } catch (e) {}
        window.ysrQBankClose();
    };
})();
