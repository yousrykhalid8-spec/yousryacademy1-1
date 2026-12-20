/* =====================================================================
   منشئ الامتحانات من كتبك — كود مستقل (مش بيلمس أي حاجة موجودة)
   ===================================================================== */
(function () {
    'use strict';

    var BOOK_CATALOG = {
        arabic: ['الامتحان', 'الأضواء', 'كيان', 'بيان'],
        physics: ['الامتحان', 'الايزو', 'التفوق', 'الوافي'],
        chemistry: ['مندليف', 'أفوجادرو', 'الامتحان', 'التفوق', 'الوافي'],
        biology: ['الوافي', 'الامتحان', 'أفوجادرو', 'التفوق'],
        english: ['جيم', 'المعاصر'],
        geology: ['الامتحان', 'الوافي', 'التفوق'],
        history: ['الامتحان', 'الوافي', 'الأضواء'],
        geography: ['الامتحان', 'الوافي', 'الأضواء'],
        philosophy: ['الامتحان', 'الوافي', 'الأضواء']
    };
    var DEFAULT_BOOKS = ['الامتحان', 'الوافي', 'التفوق'];
    var COUNTS = [30, 40, 50, 100, 200];
    var WA_LINK = 'https://wa.me/201152633486';

    var sel = { subject: null, books: [], unitName: null, lessonName: null };
    var step = 1;
    var exam = null;

    function injectStyle() {
        if (document.getElementById('eb-style')) return;
        var st = document.createElement('style');
        st.id = 'eb-style';
        st.textContent = '.eb-opt:has(input:checked){border-color:rgb(var(--brand-500));background:rgb(var(--brand-500) / 0.10);}' +
            '.eb-opt:active{transform:scale(.995);}';
        document.head.appendChild(st);
    }

    function esc(s) {
        if (s === null || s === undefined) return '';
        return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#039;');
    }

    function bankBooks() {
        var d = window.EXAM_BANK_DATA;
        return (d && Array.isArray(d.books)) ? d.books : [];
    }

    /* شعبة علمي علوم — مفيش رياضة */
    function allSubjects() {
        var out = [];
        if (typeof AI_KB !== 'undefined' && Array.isArray(AI_KB)) {
            AI_KB.forEach(function (s) {
                if (s.id === 'math') return;
                out.push({ id: s.id, name: s.name, emoji: s.emoji || '📘' });
            });
        }
        if (!out.length) {
            out = [
                { id: 'physics', name: 'الفيزياء', emoji: '⚡' },
                { id: 'chemistry', name: 'الكيمياء', emoji: '🧪' },
                { id: 'biology', name: 'الأحياء', emoji: '🧬' },
                { id: 'english', name: 'اللغة الإنجليزية', emoji: '🇬🇧' },
                { id: 'arabic', name: 'اللغة العربية', emoji: '📖' },
                { id: 'geology', name: 'الجيولوجيا', emoji: '🪨' }
            ];
        }
        return out;
    }

    function subjObj(id) {
        var found = null;
        allSubjects().forEach(function (s) { if (s.id === id) found = s; });
        return found || { id: id, name: id, emoji: '📘' };
    }

    function booksFor(subjectId) {
        var names = (BOOK_CATALOG[subjectId] || DEFAULT_BOOKS).slice();
        bankBooks().forEach(function (b) {
            if (b.subject === subjectId && names.indexOf(b.name) === -1) names.push(b.name);
        });
        return names;
    }

    function findBook(subjectId, name) {
        var found = null;
        bankBooks().forEach(function (b) { if (b.subject === subjectId && b.name === name) found = b; });
        return found;
    }

    function qCount(l) { return (l && Array.isArray(l.questions)) ? l.questions.length : 0; }
    function unitCount(u) {
        if (!u || !Array.isArray(u.lessons)) return 0;
        return u.lessons.reduce(function (a, l) { return a + qCount(l); }, 0);
    }
    function bookCount(b) {
        if (!b || !Array.isArray(b.units)) return 0;
        return b.units.reduce(function (a, u) { return a + unitCount(u); }, 0);
    }
    function subjectCount(id) {
        return bankBooks().reduce(function (a, b) { return b.subject === id ? a + bookCount(b) : a; }, 0);
    }
    function selectedCount() {
        return sel.books.reduce(function (a, n) { return a + bookCount(findBook(sel.subject, n)); }, 0);
    }

    function selectedBooksData() {
        var out = [];
        sel.books.forEach(function (n) {
            var b = findBook(sel.subject, n);
            if (b) out.push(b);
        });
        return out;
    }

    /* دمج الأبواب والدروس بين كل الكتب المختارة (بالاسم) */
    function mergedUnits() {
        var map = {}, order = [];
        selectedBooksData().forEach(function (b) {
            (b.units || []).forEach(function (u) {
                var un = u.name || '';
                if (!map[un]) { map[un] = { name: un, lessons: {}, lessonOrder: [], books: [] }; order.push(un); }
                var m = map[un];
                if (m.books.indexOf(b.name) === -1) m.books.push(b.name);
                (u.lessons || []).forEach(function (l) {
                    var ln = l.name || '';
                    if (!m.lessons[ln]) { m.lessons[ln] = { name: ln, questions: [] }; m.lessonOrder.push(ln); }
                    m.lessons[ln].questions = m.lessons[ln].questions.concat(l.questions || []);
                });
            });
        });
        return order.map(function (un) {
            var m = map[un];
            return {
                name: m.name,
                books: m.books,
                lessons: m.lessonOrder.map(function (ln) { return m.lessons[ln]; })
            };
        });
    }

    function currentUnit() {
        var found = null;
        mergedUnits().forEach(function (u) { if (u.name === sel.unitName) found = u; });
        return found;
    }

    function currentLesson() {
        var u = currentUnit();
        if (!u || !sel.lessonName || sel.lessonName === '*') return null;
        var found = null;
        u.lessons.forEach(function (l) { if (l.name === sel.lessonName) found = l; });
        return found;
    }

    function pool() {
        var u = currentUnit();
        if (!u) return [];
        if (sel.lessonName === '*') {
            var all = [];
            u.lessons.forEach(function (l) { all = all.concat(l.questions || []); });
            return all;
        }
        var l = currentLesson();
        return (l && Array.isArray(l.questions)) ? l.questions.slice() : [];
    }

    /* ---------------------- واجهة المنشئ ---------------------- */

    function openBuilder() {
        injectStyle();
        sel = { subject: null, books: [], unitName: null, lessonName: null };
        step = 1;
        var m = document.getElementById('exam-builder-modal');
        if (!m) return;
        m.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        render();
    }

    function closeBuilder(keepScrollLock) {
        var m = document.getElementById('exam-builder-modal');
        if (m) m.classList.add('hidden');
        if (!keepScrollLock) document.body.style.overflow = '';
    }

    function render() {
        var body = document.getElementById('eb-body');
        var crumbs = document.getElementById('eb-crumbs');
        var back = document.getElementById('eb-back-btn');
        var foot = document.getElementById('eb-foot');
        if (!body) return;

        var parts = [];
        if (sel.subject) parts.push(subjObj(sel.subject).name);
        if (sel.books.length) parts.push(sel.books.join(' + '));
        var u = currentUnit();
        if (u) parts.push(u.name);
        var l = currentLesson();
        if (l) parts.push(l.name);
        crumbs.textContent = parts.length ? parts.join(' › ') : 'اختار المادة';
        back.classList.toggle('hidden', step === 1);

        var html = '';
        if (step === 1) html = stepSubjects();
        else if (step === 2) html = stepBooks();
        else if (step === 3) html = stepUnits();
        else if (step === 4) html = stepLessons();
        else html = stepCount();

        body.innerHTML = html;
        body.scrollTop = 0;

        if (foot) {
            if (step === 2) {
                var n = sel.books.length;
                foot.classList.remove('hidden');
                foot.innerHTML = '<button data-eb="next" ' + (n ? '' : 'disabled') + ' class="w-full py-3 rounded-2xl text-sm font-black transition ' +
                    (n ? 'bg-brand-600 hover:bg-brand-500 text-white shadow-lg cursor-pointer' : 'bg-slate-200 dark:bg-midnight-800 text-slate-400 cursor-not-allowed') + '">' +
                    (n ? 'التالي (' + n + (n === 1 ? ' كتاب' : ' كتب') + ')' : 'اختار كتاب واحد على الأقل') + '</button>';
            } else {
                foot.classList.add('hidden');
                foot.innerHTML = '';
            }
        }
    }

    function label(txt) {
        return '<p class="text-[11px] font-black text-slate-400 pt-1">' + txt + '</p>';
    }

    function stepSubjects() {
        var subs = allSubjects();
        var h = label('١. اختار المادة');
        h += '<div class="grid grid-cols-2 gap-2.5">';
        subs.forEach(function (s) {
            var n = subjectCount(s.id);
            h += '<button data-eb="subject" data-id="' + esc(s.id) + '" class="text-right p-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 hover:border-brand-500 transition cursor-pointer">' +
                '<span class="block text-xl leading-none">' + s.emoji + '</span>' +
                '<span class="block text-[12px] font-black mt-1.5 leading-tight">' + esc(s.name) + '</span>' +
                '<span class="block text-[10px] font-bold mt-1 ' + (n ? 'text-emerald-500' : 'text-slate-400') + '">' + (n ? n + ' سؤال محمّل' : 'لسه مفيش أسئلة') + '</span>' +
                '</button>';
        });
        h += '</div>';
        return h;
    }

    function stepBooks() {
        var names = booksFor(sel.subject);
        var h = label('٢. اختار كتاب أو أكتر');
        if (subjectCount(sel.subject) === 0) {
            h += '<div class="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-600 dark:text-amber-300 leading-relaxed">' +
                'لسه مفيش أسئلة محمّلة من كتب ' + esc(subjObj(sel.subject).name) + '. المنصة مش بتألف أسئلة من عندها — لما أسئلة الكتب تتحمل، الامتحان بيتبني من الكتب نفسها.' +
                '</div>';
        }
        h += '<div class="flex items-center gap-2">' +
            '<button data-eb="booksAll" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-slate-500 dark:text-slate-300 hover:text-brand-500 transition cursor-pointer">كل الكتب</button>' +
            '<button data-eb="booksNone" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-slate-500 dark:text-slate-300 hover:text-rose-500 transition cursor-pointer">مسح</button>' +
            '<span class="text-[10px] font-bold text-slate-400 mr-auto">اختار براحتك، وتقدر تدمج أكتر من كتاب</span>' +
            '</div>';
        h += '<div class="space-y-2.5">';
        names.forEach(function (name) {
            var n = bookCount(findBook(sel.subject, name));
            var on = sel.books.indexOf(name) > -1;
            h += '<button data-eb="book" data-name="' + esc(name) + '" class="w-full text-right p-3.5 rounded-2xl border transition flex items-center justify-between gap-3 cursor-pointer ' +
                (on ? 'bg-brand-500/10 border-brand-500' : 'bg-slate-50 dark:bg-midnight-850 border-slate-200 dark:border-slate-700 hover:border-brand-500') + '">' +
                '<span class="flex items-center gap-2.5 min-w-0">' +
                '<span class="w-5 h-5 rounded-md border-2 shrink-0 flex items-center justify-center text-[11px] font-black ' +
                (on ? 'bg-brand-500 border-brand-500 text-white' : 'border-slate-300 dark:border-slate-600 text-transparent') + '">✓</span>' +
                '<span class="text-xs sm:text-sm font-black truncate">' + esc(name) + '</span>' +
                '</span>' +
                '<span class="text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ' + (n ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/10 text-slate-400') + '">' + (n ? n + ' سؤال' : 'مفيش أسئلة') + '</span>' +
                '</button>';
        });
        h += '</div>';
        return h;
    }

    function emptyCard(title, lines) {
        var h = '<div class="p-4 rounded-2xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 space-y-2.5">';
        h += '<p class="text-sm font-black">' + esc(title) + '</p>';
        lines.forEach(function (line) {
            h += '<p class="text-[12px] font-bold text-slate-500 dark:text-slate-400 leading-relaxed">' + line + '</p>';
        });
        h += '<div class="flex flex-wrap items-center gap-2 pt-0.5">';
        h += '<a href="' + WA_LINK + '" target="_blank" rel="noopener noreferrer" class="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-black transition">' +
            '📤 ابعت صور الأسئلة على واتساب</a>';
        h += '<button data-eb="demo" class="px-4 py-2.5 rounded-2xl bg-slate-100 dark:bg-midnight-800 text-slate-600 dark:text-slate-300 hover:text-brand-500 text-xs font-black transition cursor-pointer">شوف شكل الامتحان (تجريبي)</button>';
        h += '</div></div>';
        return h;
    }

    function stepUnits() {
        var units = mergedUnits();
        var h = label('٣. اختار الباب / الوحدة');
        if (!units.length) {
            h += emptyCard('مفيش أسئلة من الكتب دي لسه', [
                'مفيش أي سؤال محمّل من: ' + esc(sel.books.join('، ')) + '.',
                'ابعت صور صفحات الأسئلة أو ملف PDF، وأنا أحمّلها هنا — بعدها الامتحان يتولّد من الكتب نفسها مش من عندي.'
            ]);
            return h;
        }
        h += '<div class="space-y-2.5">';
        units.forEach(function (u) {
            var n = unitCount(u);
            h += '<button data-eb="unit" data-name="' + esc(u.name) + '" class="w-full text-right p-3.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 hover:border-brand-500 transition flex items-center justify-between gap-3 cursor-pointer">' +
                '<span class="min-w-0">' +
                '<span class="block text-xs sm:text-sm font-black leading-tight">' + esc(u.name || 'وحدة') + '</span>' +
                (sel.books.length > 1 ? '<span class="block text-[10px] font-bold text-slate-400 mt-0.5">' + esc(u.books.join(' · ')) + '</span>' : '') +
                '</span>' +
                '<span class="text-[10px] font-black px-2 py-0.5 rounded-lg bg-brand-500/15 text-brand-500 shrink-0">' + n + ' سؤال</span>' +
                '</button>';
        });
        h += '</div>';
        return h;
    }

    function stepLessons() {
        var u = currentUnit();
        var h = label('٤. اختار الدرس');
        if (!u || unitCount(u) === 0) {
            h += emptyCard('الوحدة دي مفيهاش أسئلة', ['اختار وحدة تانية أو ابعت أسئلة الوحدة دي.']);
            return h;
        }
        var total = unitCount(u);
        h += '<button data-eb="lesson" data-name="*" class="w-full text-right p-3.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white transition flex items-center justify-between gap-3 cursor-pointer">' +
            '<span class="text-xs sm:text-sm font-black">الوحدة كلها (كل الدروس)</span>' +
            '<span class="text-[10px] font-black px-2 py-0.5 rounded-lg bg-white/20 shrink-0">' + total + ' سؤال</span>' +
            '</button>';
        h += '<div class="space-y-2.5">';
        u.lessons.forEach(function (l) {
            var n = qCount(l);
            h += '<button data-eb="lesson" data-name="' + esc(l.name) + '" class="w-full text-right p-3.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 hover:border-brand-500 transition flex items-center justify-between gap-3 cursor-pointer">' +
                '<span class="text-xs sm:text-sm font-black leading-tight">' + esc(l.name || 'درس') + '</span>' +
                '<span class="text-[10px] font-black px-2 py-0.5 rounded-lg shrink-0 ' + (n ? 'bg-emerald-500/15 text-emerald-500' : 'bg-slate-500/10 text-slate-400') + '">' + (n ? n + ' سؤال' : 'فاضي') + '</span>' +
                '</button>';
        });
        h += '</div>';
        return h;
    }

    function stepCount() {
        var p = pool();
        var n = p.length;
        var h = label('٥. اكتب عدد الأسئلة');
        if (n === 0) {
            h += emptyCard('الاختيار ده مفيهوش أسئلة', ['اختار درس تاني، أو ابعت أسئلة الدرس ده.']);
            return h;
        }
        h += '<p class="text-[12px] font-bold text-slate-500 dark:text-slate-400">المتاح في الاختيار ده: <strong class="text-brand-500">' + n + '</strong> سؤال</p>';
        h += '<div class="p-4 rounded-2xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 space-y-3">' +
            '<input id="eb-count-input" type="number" inputmode="numeric" min="1" max="' + n + '" placeholder="اكتب أي رقم" ' +
            'class="w-full text-center text-2xl font-black font-en py-3 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 focus:outline-none focus:border-brand-500">' +
            '<div class="flex flex-wrap gap-1.5">';
        [30, 40, 50, 100, 200].forEach(function (c) {
            if (c > n) return;
            h += '<button data-eb="preset" data-c="' + c + '" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-slate-500 dark:text-slate-300 hover:text-brand-500 transition cursor-pointer">' + c + '</button>';
        });
        h += '<button data-eb="preset" data-c="' + n + '" class="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-[11px] font-black text-slate-500 dark:text-slate-300 hover:text-brand-500 transition cursor-pointer">كل المتاح (' + n + ')</button>';
        h += '</div></div>';
        h += '<button id="eb-start-btn" data-eb="start" disabled class="w-full py-3.5 rounded-2xl bg-slate-200 dark:bg-midnight-800 text-slate-400 text-sm font-black cursor-not-allowed">اكتب عدد الأسئلة الأول</button>';
        return h;
    }

    function updateCountUI() {
        var inp = document.getElementById('eb-count-input');
        var btn = document.getElementById('eb-start-btn');
        if (!inp || !btn) return;
        var avail = pool().length;
        var v = parseInt(inp.value, 10);
        var ok = !isNaN(v) && v >= 1 && v <= avail;
        if (ok) {
            btn.disabled = false;
            btn.className = 'w-full py-3.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white text-sm font-black shadow-lg shadow-brand-600/20 transition cursor-pointer';
            btn.textContent = 'ابدأ الامتحان (' + v + ' سؤال)';
        } else {
            btn.disabled = true;
            btn.className = 'w-full py-3.5 rounded-2xl bg-slate-200 dark:bg-midnight-800 text-slate-400 text-sm font-black cursor-not-allowed';
            if (isNaN(v) || v < 1) btn.textContent = 'اكتب عدد الأسئلة الأول';
            else btn.textContent = 'المتاح ' + avail + ' سؤال بس';
        }
    }

    /* ---------------------- تشغيل الامتحان ---------------------- */

    function shuffle(a) {
        for (var i = a.length - 1; i > 0; i--) {
            var j = Math.floor(Math.random() * (i + 1));
            var t = a[i]; a[i] = a[j]; a[j] = t;
        }
        return a;
    }

    function normalizeQ(q) {
        var opts = Array.isArray(q.options) ? q.options.slice(0, 6) : [];
        var c = parseInt(q.correct, 10);
        if (isNaN(c) || c < 0 || c >= opts.length) c = 0;
        return {
            q: q.q || q.question || '',
            options: opts,
            correct: c,
            exp: q.exp || q.explanation || '',
            page: q.page || null,
            book: q.book || ''
        };
    }

    function selectionLabel() {
        var u = currentUnit();
        var l = currentLesson();
        var name = l ? l.name : (u ? u.name : '');
        return subjObj(sel.subject).name + ' — ' + name;
    }

    function beginExam(wanted) {
        var p = pool().slice();
        if (!p.length) return;
        shuffle(p);
        var qs = (wanted && wanted < p.length) ? p.slice(0, wanted) : p;
        var booksLabel = sel.books.join(' + ');
        exam = {
            wanted: qs.length,
            qs: qs.map(normalizeQ),
            answers: qs.map(function () { return -1; }),
            submitted: false,
            demo: false,
            title: selectionLabel(),
            sub: booksLabel + ' • ' + qs.length + ' سؤال'
        };
        try {
            window.ysrCtx = {
                kind: 'exam',
                title: exam.title,
                subject: sel.subject || '',
                book: booksLabel,
                unit: sel.unitName || '',
                lesson: sel.lessonName || ''
            };
        } catch (e) {}
        openRun();
    }

    function demoPool() {
        var out = [];
        try {
            (appState.courses || []).forEach(function (c) {
                (c.lessons || []).forEach(function (l) {
                    var qz = (l.quiz && l.quiz.questions) ? l.quiz.questions : [];
                    qz.forEach(function (q) { out.push(q); });
                });
            });
        } catch (e) { }
        return out;
    }

    function beginDemo() {
        var p = demoPool();
        if (!p.length) { showToast('مفيش أسئلة تجريبية جاهزة', 'ℹ️'); return; }
        shuffle(p);
        var qs = p.slice(0, Math.min(5, p.length));
        exam = {
            qs: qs.map(normalizeQ),
            answers: qs.map(function () { return -1; }),
            submitted: false,
            demo: true,
            title: 'امتحان تجريبي',
            sub: 'أسئلة من كورسات المنصة • ' + qs.length + ' سؤال'
        };
        openRun();
    }

    function openRun() {
        closeBuilder(true);
        var m = document.getElementById('exam-run-modal');
        if (!m) return;
        m.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
        footNormal();
        renderExam();
        var b = document.getElementById('ex-body');
        if (b) b.scrollTop = 0;
    }

    function closeRun() {
        var m = document.getElementById('exam-run-modal');
        if (m) m.classList.add('hidden');
        document.body.style.overflow = '';
        exam = null;
    }

    function footNormal() {
        var f = document.getElementById('ex-foot');
        if (!f) return;
        f.innerHTML = '<span id="ex-counter" class="text-xs font-black text-slate-500 dark:text-slate-400">تم 0 من 0</span>' +
            '<button data-ex="submit" class="px-5 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer">تسليم الامتحان</button>';
    }

    function footResults() {
        var f = document.getElementById('ex-foot');
        if (!f) return;
        f.innerHTML = '<button data-ex="again" class="flex-1 py-2.5 rounded-2xl bg-brand-600 hover:bg-brand-500 text-white text-xs sm:text-sm font-black shadow-lg cursor-pointer">امتحان تاني</button>' +
            '<button data-ex="close" class="px-5 py-2.5 rounded-2xl bg-slate-200 dark:bg-midnight-800 text-slate-700 dark:text-slate-200 text-xs sm:text-sm font-black cursor-pointer">تم</button>';
    }

    function renderExam() {
        if (!exam) return;
        document.getElementById('ex-title').textContent = exam.title;
        document.getElementById('ex-sub').textContent = exam.sub;
        var h = '';
        if (exam.demo) {
            h += '<div class="p-3 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-[11px] font-bold text-amber-600 dark:text-amber-300">ده امتحان تجريبي بأسئلة من كورسات المنصة عشان تشوف الشكل — مش من الكتاب.</div>';
        }
        exam.qs.forEach(function (q, i) {
            h += '<div class="p-4 rounded-2xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 space-y-3">' +
                '<p class="text-sm font-black leading-relaxed"><span class="text-brand-500 font-en" dir="ltr">' + (i + 1) + '.</span> ' + esc(q.q) + '</p>' +
                '<div class="space-y-2">';
            q.options.forEach(function (o, oi) {
                h += '<label class="eb-opt flex items-start gap-2.5 p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs sm:text-sm font-bold cursor-pointer transition">' +
                    '<input type="radio" name="exq_' + i + '" value="' + oi + '" data-ex-q="' + i + '" class="peer sr-only">' +
                    '<span class="mt-0.5 w-5 h-5 rounded-full border-2 border-slate-300 dark:border-slate-600 shrink-0 peer-checked:border-[7px] peer-checked:border-brand-500 transition-all"></span>' +
                    '<span class="leading-relaxed">' + esc(o) + '</span></label>';
            });
            h += '</div></div>';
        });
        document.getElementById('ex-body').innerHTML = h;
        updateCounter();
    }

    function updateCounter() {
        if (!exam) return;
        var done = exam.answers.filter(function (a) { return a >= 0; }).length;
        var total = exam.qs.length;
        var c = document.getElementById('ex-counter');
        if (c) c.textContent = 'تم ' + done + ' من ' + total;
        var pr = document.getElementById('ex-progress');
        if (pr) pr.style.width = (total ? Math.round((done / total) * 100) : 0) + '%';
    }

    function submitExam() {
        if (!exam || exam.submitted) return;
        var unanswered = exam.answers.filter(function (a) { return a < 0; }).length;
        if (unanswered > 0 && !window.confirm('فيه ' + unanswered + ' سؤال مش متجاوب. تسلّم برضه؟')) return;

        exam.submitted = true;
        var correct = 0;
        exam.qs.forEach(function (q, i) { if (exam.answers[i] === q.correct) correct++; });
        var total = exam.qs.length;
        var pct = total ? Math.round((correct / total) * 100) : 0;

        /* بنك الأخطاء: كل سؤال غلط بيتسجل، والصح بيقرّب السؤال من الحذف */
        try {
            var ctx = window.ysrCtx || {};
            exam.qs.forEach(function (q, i) {
                if (exam.answers[i] === q.correct) {
                    if (window.ysrMistakeCorrect) window.ysrMistakeCorrect(q.q);
                } else if (window.ysrRecordMistake) {
                    window.ysrRecordMistake({
                        q: q.q, options: q.options, correct: q.correct, exp: q.exp,
                        subject: ctx.subject || '', book: ctx.book || '',
                        lesson: ctx.lesson || '', source: 'exam'
                    });
                }
            });
        } catch (e) {}

        renderResults(correct, total, pct);
        footResults();

        if (!exam.demo) {
            try { if (window.ysrActivityNotify) window.ysrActivityNotify('exam', exam.title || ''); } catch (e) {}
            try {
                if (!Array.isArray(appState.exams)) appState.exams = [];
                appState.exams.unshift({ id: Date.now(), name: exam.title, score: correct, total: total });
                if (typeof renderExams === 'function') renderExams();
                if (typeof addXP === 'function') addXP(15);
                else if (typeof saveState === 'function') saveState();
            } catch (e) { }
            try {
                if (window.ysrLogExam) window.ysrLogExam({ name: exam.title, correct: correct, total: total, pct: pct, kind: 'امتحان من كتب المنصة' });
            } catch (e) {}
            if (typeof showToast === 'function') {
                showToast('النتيجة: ' + correct + ' من ' + total + ' (' + pct + '%) — اتسجلت في سجل الامتحانات', pct >= 50 ? '🏆' : '📝');
            }
        }
    }

    function verdict(pct) {
        if (pct >= 85) return 'مستوى ممتاز — كمّل كده 🔥';
        if (pct >= 70) return 'كويس — بس راجع الغلطات تحت';
        if (pct >= 50) return 'نص ونص — راجع الشرح وأعد الامتحان';
        return 'الدرس محتاج مراجعة تانية قبل امتحان جديد';
    }

    function renderResults(correct, total, pct) {
        var wrong = total - correct;
        var color = pct >= 85 ? '#10b981' : (pct >= 50 ? '#f59e0b' : '#f43f5e');
        var h = '<div class="p-5 rounded-3xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 text-center space-y-3">' +
            '<div class="mx-auto rounded-full flex items-center justify-center" style="width:104px;height:104px;background:conic-gradient(' + color + ' 0 ' + pct + '%, rgba(148,163,184,.22) ' + pct + '% 100%)">' +
            '<div class="rounded-full flex flex-col items-center justify-center bg-white dark:bg-midnight-900" style="width:82px;height:82px">' +
            '<span class="text-2xl font-black font-en" dir="ltr" style="color:' + color + '">' + pct + '%</span>' +
            '<span class="text-[9px] font-black text-slate-400">النتيجة</span>' +
            '</div></div>' +
            '<p class="text-sm font-black">صح <span class="font-en" dir="ltr">' + correct + '</span> من <span class="font-en" dir="ltr">' + total + '</span> • غلط <span class="font-en" dir="ltr">' + wrong + '</span></p>' +
            '<p class="text-[12px] font-bold text-slate-500 dark:text-slate-400">' + verdict(pct) + '</p>' +
            '<button onclick="ysrCertOpen({title: exam.title, pct: ' + pct + ', correct: ' + correct + ', total: ' + total + ', kind: \'امتحان\'})" class="w-full py-3 rounded-2xl bg-amber-500 hover:bg-amber-400 text-white text-sm font-black shadow transition cursor-pointer">🎓 استلم شهادة الإنجاز</button>' +
            '</div>';

        h += '<p class="text-[11px] font-black text-slate-400 pt-2">مراجعة الأسئلة</p>';

        exam.qs.forEach(function (q, i) {
            var pick = exam.answers[i];
            var isRight = pick === q.correct;
            h += '<div class="p-4 rounded-2xl bg-white dark:bg-midnight-900 border ' + (isRight ? 'border-emerald-500/40' : 'border-rose-500/40') + ' space-y-2.5">' +
                '<p class="text-sm font-black leading-relaxed"><span class="font-en" dir="ltr">' + (i + 1) + '.</span> ' + esc(q.q) + '</p>' +
                '<div class="space-y-1.5">';
            q.options.forEach(function (o, oi) {
                var cls = 'bg-slate-50 dark:bg-midnight-850 border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300';
                var mark = '';
                if (oi === q.correct) { cls = 'bg-emerald-500/12 border-emerald-500/40 text-emerald-700 dark:text-emerald-300'; mark = '✓'; }
                else if (oi === pick) { cls = 'bg-rose-500/12 border-rose-500/40 text-rose-700 dark:text-rose-300'; mark = '✕'; }
                h += '<div class="flex items-start gap-2 p-2.5 rounded-xl border ' + cls + ' text-xs font-bold">' +
                    '<span class="w-4 shrink-0 text-center font-black">' + mark + '</span>' +
                    '<span class="leading-relaxed">' + esc(o) + '</span></div>';
            });
            h += '</div>';
            if (!isRight) {
                h += '<p class="text-[11px] font-black text-rose-500">إجابتك كانت: ' + (pick >= 0 ? esc(q.options[pick]) : 'مفيش إجابة') + '</p>';
            }
            if (q.exp) {
                h += '<p class="text-[11px] font-bold text-slate-500 dark:text-slate-400 leading-relaxed">💡 ' + esc(q.exp) + '</p>';
            }
            h += '</div>';
        });

        document.getElementById('ex-body').innerHTML = h;
        document.getElementById('ex-body').scrollTop = 0;
        var pr = document.getElementById('ex-progress');
        if (pr) pr.style.width = '100%';
    }

    /* ---------------------- الأحداث ---------------------- */

    function goBack() {
        if (step === 5) { step = 4; sel.lessonName = null; }
        else if (step === 4) { step = 3; sel.lessonName = null; }
        else if (step === 3) { step = 2; sel.unitName = null; }
        else if (step === 2) { step = 1; sel.books = []; }
        render();
    }

    function toggleBook(name) {
        var i = sel.books.indexOf(name);
        if (i > -1) sel.books.splice(i, 1);
        else sel.books.push(name);
        sel.unitName = null;
        sel.lessonName = null;
        render();
    }

    function handleEB(action, el) {
        if (action === 'close') { closeBuilder(); return; }
        if (action === 'back') { goBack(); return; }
        if (action === 'subject') {
            sel.subject = el.getAttribute('data-id');
            sel.books = []; sel.unitName = null; sel.lessonName = null;
            step = 2; render(); return;
        }
        if (action === 'book') { toggleBook(el.getAttribute('data-name')); return; }
        if (action === 'booksAll') { sel.books = booksFor(sel.subject).slice(); sel.unitName = null; sel.lessonName = null; render(); return; }
        if (action === 'booksNone') { sel.books = []; sel.unitName = null; sel.lessonName = null; render(); return; }
        if (action === 'next') { if (sel.books.length) { step = 3; render(); } return; }
        if (action === 'unit') {
            sel.unitName = el.getAttribute('data-name');
            sel.lessonName = null;
            step = 4; render(); return;
        }
        if (action === 'lesson') {
            sel.lessonName = el.getAttribute('data-name');
            step = 5; render(); return;
        }
        if (action === 'preset') {
            var inp = document.getElementById('eb-count-input');
            if (inp) { inp.value = el.getAttribute('data-c'); updateCountUI(); }
            return;
        }
        if (action === 'start') {
            var box = document.getElementById('eb-count-input');
            var v = box ? parseInt(box.value, 10) : 0;
            if (v >= 1) beginExam(v);
            return;
        }
        if (action === 'demo') { beginDemo(); return; }
    }

    function handleEX(action) {
        if (action === 'close') {
            if (exam && !exam.submitted) {
                var answered = exam.answers.filter(function (a) { return a >= 0; }).length;
                if (answered > 0 && !window.confirm('تقفل الامتحان؟ إجاباتك هتضيع.')) return;
            }
            closeRun(); return;
        }
        if (action === 'submit') { submitExam(); return; }
        if (action === 'again') {
            if (exam && exam.demo) { beginDemo(); }
            else { beginExam(exam ? exam.wanted : 0); }
            return;
        }
    }

    document.addEventListener('click', function (e) {
        var t = e.target && e.target.closest ? e.target.closest('[data-eb],[data-ex]') : null;
        if (!t) return;
        var eb = t.getAttribute('data-eb');
        if (eb) { handleEB(eb, t); return; }
        var ex = t.getAttribute('data-ex');
        if (ex) { handleEX(ex); }
    });

    document.addEventListener('input', function (e) {
        if (e.target && e.target.id === 'eb-count-input') updateCountUI();
    });

    document.addEventListener('change', function (e) {
        var t = e.target;
        if (!t || !t.getAttribute || !t.getAttribute('data-ex-q')) return;
        if (!exam) return;
        var i = parseInt(t.getAttribute('data-ex-q'), 10);
        exam.answers[i] = parseInt(t.value, 10);
        updateCounter();
    });

    window.openExamBuilder = openBuilder;
    window.closeExamBuilder = closeBuilder;
})();
