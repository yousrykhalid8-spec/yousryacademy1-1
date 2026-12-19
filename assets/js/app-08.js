/* =====================================================================
   أضف أسئلة من كتبك — تخزين محلي على الجهاز (localStorage)
   لا يُكتب أي سؤال في الملف المنشور. الأسئلة المحلية تُدمج مع بنك المنهج
   داخل منشئ الامتحانات، وامتحان واحد يسحب من الاثنين.
   ===================================================================== */
(function () {
    'use strict';
    var KEY = 'yousry_custom_bank_v1';
    var LETTERS = ['أ', 'ب', 'ج', 'د'];

    function el(tag, cls, txt) {
        var d = document.createElement(tag);
        if (cls) d.className = cls;
        if (txt !== undefined && txt !== null) d.textContent = txt;
        return d;
    }
    function uid(p) { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
    function esc(s) { return String(s === undefined || s === null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }

    function loadCustom() {
        try {
            var raw = localStorage.getItem(KEY);
            if (!raw) return [];
            var d = JSON.parse(raw);
            return (d && Array.isArray(d.books)) ? d.books : [];
        } catch (e) { return []; }
    }
window.ysrTomb = (function () {
    var KEY = 'yousry_tombstones_v1';
    var mem = null;
    function load() {
        if (mem) return mem;
        var d = null;
        try { d = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
        mem = { q: [], n: [], b: [] };
        if (d && typeof d === 'object') {
            ['q', 'n', 'b'].forEach(function (k) { if (Array.isArray(d[k])) mem[k] = d[k]; });
        }
        return mem;
    }
    function save() { try { localStorage.setItem(KEY, JSON.stringify(load())); } catch (e) {} }
    function mark(kind, id) {
        if (!id) return;
        var d = load(), k = kind || 'q';
        if (!d[k]) d[k] = [];
        id = String(id);
        if (d[k].indexOf(id) === -1) { d[k].push(id); save(); }
    }
    function unmark(kind, id) {
        var d = load(), k = kind || 'q';
        d[k] = (d[k] || []).filter(function (x) { return x !== String(id); });
        save();
    }
    function has(kind, id) {
        var d = load();
        return (d[kind || 'q'] || []).indexOf(String(id)) !== -1;
    }
    function list(kind) { return (load()[kind || 'q'] || []).slice(); }
    function qid(q) {
        var t = String((q && (q.q || q.question || q.text)) || '') + '|' + ((q && q.options) ? q.options.join('|') : '');
        var h = 5381;
        for (var i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0;
        return 'q' + (h >>> 0).toString(36);
    }
    return { mark: mark, unmark: unmark, has: has, list: list, qid: qid };
})();

    function saveCustom(books) {
        try {
            // أي سؤال موجود دلوقتي في البنك المحلي بيطلع من سجل المحذوفات
            if (window.ysrTomb) {
                (books || []).forEach(function (b) {
                    (b.units || []).forEach(function (u) {
                        (u.lessons || []).forEach(function (l) {
                            (l.questions || []).forEach(function (q) {
                                if (q) window.ysrTomb.unmark('q', q.id || window.ysrTomb.qid(q));
                            });
                        });
                    });
                });
            } localStorage.setItem(KEY, JSON.stringify({ books: books })); }
        catch (e) { alert('مش قادر أحفظ على الجهاز. المساحة ممتلئة؟'); return; }
        sync();
        renderList();
    }
    function prune(list) {
        var T = window.ysrTomb;
        if (!T) return list;
        (list || []).forEach(function (b) {
            if (!b) return;
            (b.units || []).forEach(function (u) {
                if (!u) return;
                (u.lessons || []).forEach(function (l) {
                    if (!l) return;
                    l.questions = (l.questions || []).filter(function (q) {
                        if (!q) return false;
                        return !T.has('q', q.id || T.qid(q));
                    });
                });
            });
        });
        return list;
    }

    function sync() {
        if (!window.EXAM_BANK_DATA || !Array.isArray(window.EXAM_BANK_DATA.books)) window.EXAM_BANK_DATA = { books: [] };
        window.EXAM_BANK_DATA.books = window.EXAM_BANK_DATA.books.filter(function (b) { return !(b && b.custom); });
        loadCustom().forEach(function (b) { window.EXAM_BANK_DATA.books.push(b); });
        prune(window.EXAM_BANK_DATA.books);
    }

    function subjects() {
        var out = [];
        if (typeof AI_KB !== 'undefined' && Array.isArray(AI_KB)) {
            AI_KB.forEach(function (s) { out.push({ id: s.id, name: s.name }); });
        }
        if (!out.length) {
            out = [{ id: 'arabic', name: 'اللغة العربية' }, { id: 'english', name: 'اللغة الإنجليزية' },
                   { id: 'physics', name: 'الفيزياء' }, { id: 'chemistry', name: 'الكيمياء' },
                   { id: 'biology', name: 'الأحياء' }];
        }
        return out;
    }

    function findOrMake(books, subject, bookName, unitName, lessonName) {
        var book = null;
        books.forEach(function (b) { if (!book && b.custom && b.subject === subject && b.name === bookName) book = b; });
        if (!book) {
            book = { id: uid('custom'), custom: true, subject: subject, name: bookName, units: [] };
            books.push(book);
        }
        var unit = null;
        book.units.forEach(function (u) { if (!unit && u.name === unitName) unit = u; });
        if (!unit) { unit = { id: uid('cu'), name: unitName, lessons: [] }; book.units.push(unit); }
        var les = null;
        unit.lessons.forEach(function (l) { if (!les && l.name === lessonName) les = l; });
        if (!les) { les = { id: uid('cl'), name: lessonName, questions: [] }; unit.lessons.push(les); }
        return les;
    }

    /* ---------- تحليل النص الملصوق ---------- */
    function parseText(text) {
        var items = [], errors = [];
        if (!text || !text.trim()) return { items: items, errors: ['مفيش نص.'] };
        var blocks = text.replace(/\r/g, '').split(/\n\s*\n+/);
        blocks.forEach(function (block, bi) {
            var lines = block.split('\n').map(function (s) { return s.trim(); }).filter(Boolean);
            if (!lines.length) return;
            if (lines.length === 1 && lines[0].indexOf('|') > -1) {
                var p = lines[0].split('|').map(function (s) { return s.trim(); });
                if (p.length < 6) { errors.push('سطر ' + (bi + 1) + ': صيغة السطر الواحد ناقصة (سؤال | 4 اختيارات | إجابة).'); return; }
                var ansIdx = answerIndex(p[5]);
                if (ansIdx < 0) { errors.push('سطر ' + (bi + 1) + ': الإجابة غير واضحة (' + p[5] + ').'); return; }
                items.push({ q: p[0], options: [p[1], p[2], p[3], p[4]], correct: ansIdx, exp: p[6] || '' });
                return;
            }
            var q = null, opts = [], ans = -1, exp = '';
            lines.forEach(function (ln) {
                var low = ln.toLowerCase();
                if (/^(الإجابة|الاجابة|answer|correct)/.test(low)) {
                    var a = ln.split(/[:：]/).slice(1).join(':').trim();
                    ans = answerIndex(a);
                    return;
                }
                if (/^(شرح|التفسير|exp|explanation)/.test(low)) {
                    exp = ln.split(/[:：]/).slice(1).join(':').trim();
                    return;
                }
                var m = ln.match(/^(?:\(?\s*([أ-يa-dA-D1-4])\s*[\)\.\-\:]\s*)(.+)$/);
                if (m && opts.length < 4 && q) { opts.push(m[2].trim()); return; }
                if (!q) { q = ln; return; }
                if (opts.length < 4) { opts.push(ln); }
            });
            if (!q) { errors.push('بلوك ' + (bi + 1) + ': مفيش نص سؤال.'); return; }
            if (opts.length < 4) { errors.push('سؤال «' + q.slice(0, 40) + '…»: عدد الاختيارات ' + opts.length + ' مش 4.'); return; }
            if (ans < 0) { errors.push('سؤال «' + q.slice(0, 40) + '…»: الإجابة الصح مش محددة.'); return; }
            items.push({ q: q, options: opts.slice(0, 4), correct: ans, exp: exp });
        });
        return { items: items, errors: errors };
    }
    function answerIndex(s) {
        if (s === undefined || s === null) return -1;
        var t = String(s).trim();
        var map = { 'أ': 0, 'ا': 0, 'a': 0, 'A': 0, '1': 0, 'أ)': 0, 'ب': 1, 'b': 1, 'B': 1, '2': 1,
                    'ج': 2, 'c': 2, 'C': 2, '3': 2, 'د': 3, 'd': 3, 'D': 3, '4': 3 };
        if (map[t] !== undefined) return map[t];
        var first = t.charAt(0);
        if (map[first] !== undefined) return map[first];
        return -1;
    }

    /* ---------- الواجهة ---------- */
    var modal = null, listBox = null, pending = [];

    function buildModal() {
        modal = el('div', 'hidden fixed inset-0 z-[150] bg-black/85 backdrop-blur-md flex items-end sm:items-center justify-center');
        modal.id = 'cq-modal';
        var card = el('div', 'w-full sm:max-w-lg max-h-[92vh] bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 rounded-t-3xl sm:rounded-3xl shadow-2xl flex flex-col overflow-hidden');
        var head = el('div', 'px-5 py-4 bg-gradient-to-l from-brand-700 to-midnight-950 text-white flex items-center justify-between gap-3 shrink-0');
        var tt = el('div', 'min-w-0');
        tt.appendChild(el('h3', 'text-base sm:text-lg font-black', '➕ أضف أسئلة من كتبك'));
        tt.appendChild(el('p', 'text-[11px] text-brand-200', 'بتتحفظ على جهازك بس — مش جوه الملف'));
        head.appendChild(tt);
        var close = el('button', 'w-8 h-8 rounded-full bg-white/15 hover:bg-rose-500 text-xs font-black', '✕');
        close.onclick = function () { modal.classList.add('hidden'); document.body.style.overflow = ''; };
        head.appendChild(close);
        card.appendChild(head);

        var body = el('div', 'p-4 sm:p-5 overflow-y-auto flex-1 space-y-3');
        body.id = 'cq-body';
        card.appendChild(body);
        modal.appendChild(card);
        document.body.appendChild(modal);
        listBox = el('div', 'space-y-2');
        renderBody();
    }

    function label(t) { var d = el('div', 'text-[11px] font-black text-slate-500 dark:text-slate-400 mt-2', t); return d; }

    function renderBody() {
        var body = document.getElementById('cq-body');
        if (!body) return;
        body.innerHTML = '';

        var subSel = el('select', 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-midnight-800 p-2.5 text-sm font-bold');
        subjects().forEach(function (s) {
            var o = el('option', '', s.name); o.value = s.id; subSel.appendChild(o);
        });
        body.appendChild(label('المادة'));
        body.appendChild(subSel);

        var bookIn = el('input', 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-midnight-800 p-2.5 text-sm font-bold');
        bookIn.placeholder = 'اسم الكتاب (مثال: كتاب الامتحان)'; bookIn.value = 'أسئلتي';
        body.appendChild(label('الكتاب'));
        body.appendChild(bookIn);

        var unitIn = el('input', 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-midnight-800 p-2.5 text-sm font-bold');
        unitIn.placeholder = 'الوحدة أو الباب'; unitIn.value = 'وحداتي';
        body.appendChild(label('الوحدة'));
        body.appendChild(unitIn);

        var lesIn = el('input', 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-midnight-800 p-2.5 text-sm font-bold');
        lesIn.placeholder = 'الدرس'; lesIn.value = 'الدرس الأول';
        body.appendChild(label('الدرس'));
        body.appendChild(lesIn);

        var ta = el('textarea', 'w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-midnight-800 p-2.5 text-sm leading-relaxed');
        ta.rows = 7;
        ta.placeholder = 'الصق الأسئلة هنا. سؤال في كل بلوك، وبين كل سؤال وسؤال سطر فاضي:\n\nنص السؤال؟\nأ) اختيار\nب) اختيار\nج) اختيار\nد) اختيار\nالإجابة: ب\nشرح: سطر قصير (اختياري)';
        body.appendChild(label('الأسئلة'));
        body.appendChild(ta);

        var status = el('div', 'text-[12px] font-bold text-slate-500 dark:text-slate-400');
        body.appendChild(status);

        var row = el('div', 'flex gap-2');
        var bCheck = el('button', 'flex-1 py-2.5 rounded-xl bg-slate-100 dark:bg-midnight-800 text-sm font-black', 'تحليل ومعاينة');
        var bSave = el('button', 'flex-1 py-2.5 rounded-xl bg-brand-600 text-white text-sm font-black', 'حفظ الأسئلة');
        bSave.disabled = true; bSave.classList.add('opacity-50');
        row.appendChild(bCheck); row.appendChild(bSave);
        body.appendChild(row);

        var bFile = el('button', 'w-full py-2.5 rounded-xl bg-slate-100 dark:bg-midnight-800 text-xs font-black', 'استيراد ملف JSON أو نص');
        var fileIn = el('input', ''); fileIn.type = 'file'; fileIn.accept = '.json,.txt,text/plain,application/json'; fileIn.className = 'hidden';
        body.appendChild(bFile); body.appendChild(fileIn);

        bFile.onclick = function () { fileIn.click(); };
        fileIn.onchange = function () {
            var f = fileIn.files && fileIn.files[0];
            if (!f) return;
            var r = new FileReader();
            r.onload = function () {
                var txt = String(r.result || '');
                if (/\.json$/i.test(f.name)) {
                    try {
                        var d = JSON.parse(txt);
                        var arr = Array.isArray(d) ? d : (d.questions || []);
                        pending = arr.map(function (q) {
                            return { q: q.q || q.question || '', options: q.options || [], correct: parseInt(q.correct, 10), exp: q.exp || q.explanation || '' };
                        }).filter(function (q) { return q.q && Array.isArray(q.options) && q.options.length >= 4 && q.correct >= 0 && q.correct < 4; });
                        status.textContent = 'اتقرأ ' + pending.length + ' سؤال من الملف.';
                        bSave.disabled = pending.length === 0; bSave.classList.toggle('opacity-50', pending.length === 0);
                    } catch (e) { status.textContent = 'الملف مش JSON صحيح.'; }
                } else {
                    ta.value = txt;
                    status.textContent = 'النص اتحمّل — اضغط تحليل ومعاينة.';
                }
            };
            r.readAsText(f);
        };

        bCheck.onclick = function () {
            var res = parseText(ta.value);
            pending = res.items;
            var msg = res.items.length ? ('جاهز ' + res.items.length + ' سؤال.') : 'مفيش أسئلة صالحة.';
            if (res.errors.length) msg += ' — ' + res.errors.length + ' سؤال/بلوك فيه مشكلة.';
            status.textContent = msg;
            if (res.errors.length) {
                var box = el('div', 'text-[11px] text-rose-500 font-bold whitespace-pre-wrap', res.errors.slice(0, 6).join('\n'));
                body.insertBefore(box, row);
            }
            bSave.disabled = res.items.length === 0;
            bSave.classList.toggle('opacity-50', res.items.length === 0);
        };

        bSave.onclick = function () {
            if (!pending.length) return;
            var books = loadCustom();
            var les = findOrMake(books, subSel.value, bookIn.value.trim() || 'أسئلتي', unitIn.value.trim() || 'وحداتي', lesIn.value.trim() || 'الدرس الأول');
            pending.forEach(function (q) {
                les.questions.push({ q: q.q, options: q.options.slice(0, 4), correct: q.correct, exp: q.exp || '', page: null });
            });
            saveCustom(books);
            ta.value = ''; pending = [];
            status.textContent = 'اتحفظ. عندك دلوقتي ' + les.questions.length + ' سؤال في الدرس ده.';
            bSave.disabled = true; bSave.classList.add('opacity-50');
        };

        body.appendChild(label('أسئلتك المحفوظة'));
        var lst = el('div', 'space-y-2');
        listBox = lst;
        body.appendChild(lst);
        renderList();
    }

    function renderList() {
        if (!listBox) return;
        listBox.innerHTML = '';
        var books = loadCustom();
        if (!books.length) {
            listBox.appendChild(el('div', 'text-[12px] font-bold text-slate-400', 'لسه مفيش أسئلة محفوظة.'));
            return;
        }
        books.forEach(function (b) {
            var subj = null;
            subjects().forEach(function (s) { if (s.id === b.subject) subj = s; });
            (b.units || []).forEach(function (u) {
                (u.lessons || []).forEach(function (l) {
                    var n = (l.questions || []).length;
                    if (!n) return;
                    var card = el('div', 'rounded-xl border border-slate-200 dark:border-slate-700 p-2.5');
                    var top = el('div', 'flex items-center justify-between gap-2');
                    var info = el('div', 'min-w-0');
                    info.appendChild(el('div', 'text-[12px] font-black truncate', (subj ? subj.name : b.subject) + ' › ' + b.name + ' › ' + u.name));
                    info.appendChild(el('div', 'text-[11px] font-bold text-slate-500 dark:text-slate-400', l.name + ' — ' + n + ' سؤال'));
                    top.appendChild(info);
                    var del = el('button', 'shrink-0 text-[11px] font-black text-rose-500 px-2 py-1 rounded-lg bg-rose-500/10', 'مسح');
                    del.onclick = function () {
                        if (!confirm('تمسح ' + n + ' سؤال من ' + l.name + '؟')) return;
                        (l.questions || []).forEach(function (q) {
                            if (q && window.ysrTomb) window.ysrTomb.mark('q', q.id || window.ysrTomb.qid(q));
                        });
                        l.questions = [];
                        saveCustom(books);
                    };
                    top.appendChild(del);
                    card.appendChild(top);

                    var qs = el('div', 'mt-2 space-y-1');
                    (l.questions || []).slice(0, 50).forEach(function (q, qi) {
                        var line = el('div', 'flex items-start gap-2');
                        var t = el('div', 'flex-1 text-[11px] font-bold text-slate-600 dark:text-slate-300 truncate', (qi + 1) + '. ' + q.q);
                        var qd = el('button', 'text-[11px] text-rose-500 font-black', '✕');
                        qd.onclick = function () {
                            var qq = l.questions[qi];
                            if (qq && window.ysrTomb) window.ysrTomb.mark('q', qq.id || window.ysrTomb.qid(qq));
                            l.questions.splice(qi, 1);
                            saveCustom(books);
                        };
                        line.appendChild(t); line.appendChild(qd);
                        qs.appendChild(line);
                    });
                    card.appendChild(qs);
                    listBox.appendChild(card);
                });
            });
        });
    }

    function openModal() {
        if (!modal) buildModal();
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        renderBody();
    }

    function injectButton() {
        var host = document.querySelector('#exam-builder-modal .px-5.py-4');
        if (host && !document.getElementById('cq-open-btn')) {
            var b = el('button', 'h-8 px-2.5 rounded-full bg-white/15 hover:bg-white/25 text-[11px] font-black', '➕ أضف أسئلة');
            b.id = 'cq-open-btn';
            b.onclick = openModal;
            var closeBtn = host.querySelector('button[data-eb="close"]');
            if (closeBtn && closeBtn.parentNode) closeBtn.parentNode.insertBefore(b, closeBtn);
            else host.appendChild(b);
        }
    }

    function boot() {
        sync();
        // أي فتح لمنشئ الامتحانات يمرّ على sync الأول، فالأسئلة المحلية تبقى موجودة دايما
        if (typeof window.openExamBuilder === 'function' && !window.openExamBuilder.__cqWrapped) {
            var orig = window.openExamBuilder;
            var wrapped = function () { sync(); return orig.apply(window, arguments); };
            wrapped.__cqWrapped = true;
            window.openExamBuilder = wrapped;
        }
        injectButton();
        var mo = new MutationObserver(function () { injectButton(); });
        mo.observe(document.body, { childList: true, subtree: true });
        window.cqOpen = openModal;
        window.cqParse = parseText;
        // المساعد الذكي بيستخدم الدالة دي عشان يضيف أسئلة مولّدة لنفس البنك المحلي
        window.cqAddQuestions = function (subject, bookName, unitName, lessonName, items) {
            if (!Array.isArray(items) || !items.length) return 0;
            var books = loadCustom();
            var les = findOrMake(books, subject || 'physics', bookName || 'أسئلة المساعد', unitName || 'أسئلة مولّدة', lessonName || 'مراجعة');
            var added = 0;
            items.forEach(function (q) {
                if (!q || !q.q || !Array.isArray(q.options) || q.options.length < 4) return;
                var c = parseInt(q.correct, 10);
                if (!(c >= 0 && c < 4)) return;
                les.questions.push({
                    q: String(q.q),
                    options: q.options.slice(0, 4).map(function (o) { return String(o); }),
                    correct: c,
                    exp: q.exp ? String(q.exp) : '',
                    page: null
                });
                added++;
            });
            if (added) saveCustom(books);
            return added;
        };
    }
})();
