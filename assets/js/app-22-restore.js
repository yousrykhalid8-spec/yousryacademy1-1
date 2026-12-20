/* =====================================================================
   منظم — استرجاع «ملاحظاتي» + «إعداداتي» + إغلاق شاشة الترحيب
   سبب الملف: في كوميت "Publish Monazzam v5 student app" اتشالت دوال
   الملاحظات والإعدادات من الـJS لكن الـHTML بتاعها فضل موجود، فكل
   الأزرار دي كانت ميتة. الملف ده بيرجّعها بنفس مسارات الداتابيز القديمة
   (users/{uid}/notes و users/{uid}/noteInbox) فمفيش أي بينات بتضيع.
   ===================================================================== */
(function () {
    'use strict';
    function el(id) { return document.getElementById(id); }
    function esc(s) {
        return String(s === undefined || s === null ? '' : s)
            .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
    }
    function noteSafeKey(value) {
        var key = String(value == null ? '' : value);
        return /^[A-Za-z0-9_-]{1,128}$/.test(key) ? key : '';
    }
    function safeNoteData(file) {
        var data = String(file && file.data || '');
        if (data.length > 6 * 1024 * 1024) return '';
        if (/^data:image\/(?:jpeg|png|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(data)) return data;
        if (/^data:application\/pdf;base64,[A-Za-z0-9+/=]+$/.test(data)) return data;
        return '';
    }
    function toast(msg, emoji) {
        try { if (typeof window.showToast === 'function') return window.showToast(msg, emoji || ''); } catch (e) {}
        try { console.log('[toast]', msg); } catch (e) {}
    }
    function setThemeMode(m) {
        try { if (typeof window.ysrSetTheme === 'function') return window.ysrSetTheme(m); } catch (e) {}
        try { document.documentElement.classList.toggle('dark', m === 'dark'); } catch (e) {}
    }

    var YSR_NOTE_SUBJECTS = ['كيمياء', 'أحياء', 'فيزياء', 'عربي', 'إنجليزي', 'جيولوجيا', 'تاريخ', 'جغرافيا', 'فلسفة', 'رياضيات', 'أخرى'];
    var ysrNotesState = { tab: 'mine', notes: {}, shares: {}, loaded: false, loading: false };
    var ysrNoteDraft = null;
    var ysrNoteUsers = null;

    function noteUid() { try { return noteSafeKey(window.currentUser && window.currentUser.uid); } catch (e) { return ''; } }
    function noteNow() { return new Date().toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); }

    function fillNoteSubjects() {
        var sel = el('ysr-note-subject');
        if (sel && !sel.dataset.filled) {
            sel.dataset.filled = '1';
            YSR_NOTE_SUBJECTS.forEach(function (x) {
                var o = document.createElement('option'); o.value = x; o.textContent = x; sel.appendChild(o);
            });
        }
        var flt = el('ysr-notes-subject-filter');
        if (flt && !flt.dataset.filled) {
            flt.dataset.filled = '1';
            YSR_NOTE_SUBJECTS.forEach(function (x) {
                var o = document.createElement('option'); o.value = x; o.textContent = x; flt.appendChild(o);
            });
        }
    }

    window.ysrNotesOpen = async function () {
        fillNoteSubjects();
        await ysrNotesLoad(true);
        window.ysrRenderNotes();
    };

    async function ysrNotesLoad(force) {
        var api = window.__ysrApi, uid = noteUid();
        if (!api || !uid || ysrNotesState.loading) return;
        if (ysrNotesState.loaded && !force) return;
        ysrNotesState.loading = true;
        try {
            var s1 = await api.get(api.ref(api.db, 'users/' + uid + '/notes'));
            ysrNotesState.notes = (s1 && s1.exists && s1.exists()) ? (s1.val() || {}) : {};
            var s2 = await api.get(api.ref(api.db, 'users/' + uid + '/noteInbox'));
            ysrNotesState.shares = (s2 && s2.exists && s2.exists()) ? (s2.val() || {}) : {};
            ysrNotesState.loaded = true;
        } catch (e) {}
        ysrNotesState.loading = false;
    }

    window.ysrNotesTab = function (t) {
        ysrNotesState.tab = (t === 'shared') ? 'shared' : 'mine';
        var on = 'px-3.5 py-1.5 rounded-xl bg-brand-600 text-white text-[11px] font-black cursor-pointer';
        var off = 'px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-midnight-800 text-slate-500 dark:text-slate-300 text-[11px] font-black cursor-pointer';
        var a = el('ysr-notes-tab-mine'), b = el('ysr-notes-tab-shared');
        if (a) a.className = ysrNotesState.tab === 'mine' ? on : off;
        if (b) b.className = ysrNotesState.tab === 'shared' ? on : off;
        window.ysrRenderNotes();
    };

    var ysrFileReg = [];
    function noteFilesHTML(files, small) {
        if (!files || !files.length) return '';
        return '<div class="flex flex-wrap gap-1.5 mt-1.5">' + files.map(function (f) {
            var data = safeNoteData(f);
            if (!data) return '';
            var gi = ysrFileReg.push(f) - 1;
            var isImg = String(f.mime || '').toLowerCase() === 'image/jpeg';
            if (isImg && small) {
                return '<img src="' + esc(data) + '" alt="' + esc(f.name) + '" class="w-16 h-16 object-cover rounded-lg border border-slate-200 dark:border-slate-700 cursor-zoom-in" onclick="ysrFileRegOpen(' + gi + ')">';
            }
            return '<button type="button" onclick="ysrFileRegOpen(' + gi + ')" class="px-2 py-1 rounded-lg bg-slate-100 dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 text-[10px] font-black cursor-pointer">' + (isImg ? '🖼️' : '📄') + ' ' + esc(String(f.name || '').slice(0, 22)) + '</button>';
        }).join('') + '</div>';
    }

    window.ysrFileRegOpen = function (gi) {
        try {
            var f = ysrFileReg[gi]; if (!f) return;
            var data = safeNoteData(f); if (!data) return;
            var w = window.open('', '_blank');
            if (!w) return;
            w.document.title = String(f.name || 'ملاحظة').slice(0, 120);
            w.document.body.style.margin = '0';
            w.document.body.style.background = '#111';
            if (String(f.mime || '').toLowerCase() === 'image/jpeg') {
                w.document.body.style.display = 'flex';
                w.document.body.style.alignItems = 'center';
                w.document.body.style.justifyContent = 'center';
                w.document.body.style.minHeight = '100vh';
                var img = w.document.createElement('img');
                img.src = data; img.alt = String(f.name || '');
                img.style.maxWidth = '100%'; img.style.maxHeight = '100vh';
                w.document.body.appendChild(img);
            } else {
                var a = w.document.createElement('a');
                a.href = data; a.download = String(f.name || 'note.pdf').replace(/[\/:*?"<>|]+/g, '_');
                a.textContent = 'تنزيل الملف';
                w.document.body.appendChild(a);
                a.click();
            }
        } catch (e) {}
    };

    function noteCard(id, n, isMine, ownerUid) {
        id = noteSafeKey(id); ownerUid = noteSafeKey(ownerUid);
        if (!id || !ownerUid) return '';
        var files = Array.isArray(n.files) ? n.files : [];
        var shared = (n.sharedWith || []).length;
        var badge = n.visibility === 'shared'
            ? '<span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-500">🤝 مشاركة (' + shared + ')</span>'
            : '<span class="text-[10px] font-black px-2 py-0.5 rounded-full bg-slate-500/15 text-slate-400">🔒 خاصة</span>';
        return '<div class="p-3.5 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-1.5">' +
            '<div class="flex items-center justify-between gap-2 flex-wrap">' +
            '<span class="text-[11px] font-black px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-500">' + esc(n.subject || 'أخرى') + '</span>' + badge + '</div>' +
            (n.text ? '<p class="text-[11px] font-semibold leading-relaxed whitespace-pre-wrap break-words">' + esc(String(n.text).slice(0, 300)) + '</p>' : '') +
            noteFilesHTML(files, true) +
            '<div class="flex items-center justify-between gap-2 pt-1">' +
            '<span class="text-[9px] font-bold text-slate-400">' + esc(noteNowOf(n.updatedAt)) + (isMine ? '' : ' • ' + esc(n.ownerName || '')) + '</span>' +
            '<div class="flex items-center gap-1.5">' +
            '<button type="button" onclick="ysrNoteView(\'' + esc(ownerUid) + '\',\'' + esc(id) + '\')" class="px-2.5 py-1 rounded-lg bg-sky-500/15 text-sky-500 text-[10px] font-black cursor-pointer">👁️ فتح</button>' +
            (isMine ? '<button type="button" onclick="ysrNoteEdit(\'' + esc(id) + '\')" class="px-2.5 py-1 rounded-lg bg-amber-500/15 text-amber-500 text-[10px] font-black cursor-pointer">✏️ تعديل</button>' : '') +
            '</div></div></div>';
    }

    function noteNowOf(ts) {
        try { return new Date(Number(ts) || Date.now()).toLocaleString('ar-EG', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; }
    }

    window.ysrRenderNotes = function () {
        var box = el('ysr-notes-list');
        if (!box) return;
        var q = String((el('ysr-notes-search') || {}).value || '').trim().toLowerCase();
        var sub = String((el('ysr-notes-subject-filter') || {}).value || '');
        var uid = noteUid();
        if (!uid) { box.innerHTML = '<p class="text-[11px] text-slate-400">سجّل دخول الأول.</p>'; return; }
        var rows = [];
        if (ysrNotesState.tab === 'mine') {
            Object.keys(ysrNotesState.notes || {}).forEach(function (id) {
                var safeId = noteSafeKey(id);
                if (!safeId) return;
                var n = ysrNotesState.notes[id] || {};
                rows.push({ id: safeId, n: n, mine: true, owner: uid });
            });
        } else {
            Object.keys(ysrNotesState.shares || {}).forEach(function (key) {
                var sh = ysrNotesState.shares[key] || {};
                var safeId = noteSafeKey(sh.noteId), safeOwner = noteSafeKey(sh.ownerUid);
                if (!safeId || !safeOwner) return;
                rows.push({ id: safeId, owner: safeOwner, mine: false, placeholder: sh });
            });
        }
        if (!rows.length) {
            box.innerHTML = '<p class="text-[11px] text-slate-400">' + (ysrNotesState.tab === 'mine' ? 'مفيش ملاحظات لسه — ابدأ بملاحظة جديدة.' : 'مفيش حد شارك معاك ملاحظة.') + '</p>';
            return;
        }
        var html = [];
        var pending = 0;
        rows.forEach(function (r) {
            if (r.placeholder) {
                pending++;
                ysrFetchSharedNote(r).then(function (n) {
                    if (n) { ysrSharedCache[r.owner + '__' + r.id] = n; }
                    ysrSharedPending = Math.max(0, ysrSharedPending - 1);
                    if (ysrSharedPending === 0) window.ysrRenderNotes();
                });
                var cached = ysrSharedCache[r.owner + '__' + r.id];
                if (cached) html.push(noteCard(r.id, cached, false, r.owner));
                return;
            }
            if (sub && String(r.n.subject || '') !== sub) return;
            if (q) {
                var hay = (String(r.n.text || '') + ' ' + String(r.n.subject || '') + ' ' + (r.n.files || []).map(function (f) { return f.name || ''; }).join(' ')).toLowerCase();
                if (hay.indexOf(q) === -1) return;
            }
            html.push(noteCard(r.id, r.n, true, uid));
        });
        box.innerHTML = html.join('') || '<p class="text-[11px] text-slate-400">' + (pending ? 'بنجيب الملاحظات…' : 'مفيش نتايج مطابقة للبحث.') + '</p>';
    };

    var ysrSharedCache = {};
    var ysrSharedPending = 0;
    async function ysrFetchSharedNote(r) {
        var api = window.__ysrApi;
        r = r || {};
        if (!api || !noteSafeKey(r.owner) || !noteSafeKey(r.id)) return null;
        ysrSharedPending++;
        try {
            var snap = await api.get(api.ref(api.db, 'users/' + r.owner + '/notes/' + r.id));
            return (snap && snap.exists && snap.exists()) ? (snap.val() || null) : null;
        } catch (e) { return null; }
    }

    /* ---------- المحرر ---------- */
    function noteDirtyFlag() { return !!ysrNoteDraft; }

    window.ysrNoteNew = function () {
        fillNoteSubjects();
        ysrNoteDraft = { id: '', subject: 'كيمياء', text: '', files: [], visibility: 'private', sharedWith: [], oldSharedWith: [], createdAt: 0 };
        var t = el('ysr-note-title'); if (t) t.textContent = '📝 ملاحظة جديدة';
        var sub = el('ysr-note-subject'); if (sub) sub.value = 'كيمياء';
        var tx = el('ysr-note-text'); if (tx) tx.value = '';
        ['ysr-note-edit-fields'].forEach(function (id) { var x = el(id); if (x) x.classList.remove('hidden'); });
        var vf = el('ysr-note-view-fields'); if (vf) { vf.classList.add('hidden'); vf.innerHTML = ''; }
        var sb = el('ysr-note-save-btn'); if (sb) sb.classList.remove('hidden');
        var db = el('ysr-note-del-btn'); if (db) db.classList.add('hidden');
        window.ysrNoteSetVis('private');
        window.ysrNoteRenderFiles();
        var m = el('ysr-note-modal'); if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    };

    window.ysrNoteEdit = function (id) {
        id = noteSafeKey(id);
        if (!id) return;
        var n = (ysrNotesState.notes || {})[id];
        if (!n) return;
        fillNoteSubjects();
        ysrNoteDraft = {
            id: id, subject: n.subject || 'أخرى', text: n.text || '',
            files: Array.isArray(n.files) ? n.files.slice() : [],
            visibility: n.visibility === 'shared' ? 'shared' : 'private',
            sharedWith: Array.isArray(n.sharedWith) ? n.sharedWith.slice() : [],
            oldSharedWith: Array.isArray(n.sharedWith) ? n.sharedWith.slice() : [],
            createdAt: n.createdAt || Date.now()
        };
        var t = el('ysr-note-title'); if (t) t.textContent = '✏️ تعديل الملاحظة';
        var sub = el('ysr-note-subject'); if (sub) sub.value = ysrNoteDraft.subject;
        var tx = el('ysr-note-text'); if (tx) tx.value = ysrNoteDraft.text;
        var ef = el('ysr-note-edit-fields'); if (ef) ef.classList.remove('hidden');
        var vf = el('ysr-note-view-fields'); if (vf) { vf.classList.add('hidden'); vf.innerHTML = ''; }
        var sb = el('ysr-note-save-btn'); if (sb) sb.classList.remove('hidden');
        var db = el('ysr-note-del-btn'); if (db) db.classList.remove('hidden');
        window.ysrNoteSetVis(ysrNoteDraft.visibility);
        window.ysrNoteRenderFiles();
        var m = el('ysr-note-modal'); if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    };

    window.ysrNoteView = async function (ownerUid, id) {
        ownerUid = noteSafeKey(ownerUid); id = noteSafeKey(id);
        if (!ownerUid || !id) return;
        var api = window.__ysrApi;
        if (!api) return;
        var n = null;
        if (ownerUid === noteUid()) n = (ysrNotesState.notes || {})[id];
        else n = ysrSharedCache[ownerUid + '__' + id];
        if (!n) {
            try {
                var snap = await api.get(api.ref(api.db, 'users/' + ownerUid + '/notes/' + id));
                n = (snap && snap.exists && snap.exists()) ? (snap.val() || null) : null;
            } catch (e) {}
        }
        if (!n) { toast('مش قادر أجيب الملاحظة', '⚠️'); return; }
        ysrNoteDraft = { id: id, subject: n.subject, text: n.text || '', files: Array.isArray(n.files) ? n.files.slice() : [], visibility: n.visibility, sharedWith: n.sharedWith || [], oldSharedWith: [], createdAt: n.createdAt };
        var t = el('ysr-note-title'); if (t) t.textContent = '📝 ' + (n.subject || 'ملاحظة');
        var ef = el('ysr-note-edit-fields'); if (ef) ef.classList.add('hidden');
        var sb = el('ysr-note-save-btn'); if (sb) sb.classList.add('hidden');
        var db = el('ysr-note-del-btn'); if (db) db.classList.add('hidden');
        var vf = el('ysr-note-view-fields');
        if (vf) {
            vf.classList.remove('hidden');
            vf.innerHTML = (n.text ? '<p class="text-xs font-semibold leading-relaxed whitespace-pre-wrap break-words">' + esc(n.text) + '</p>' : '<p class="text-[11px] text-slate-400">مفيش نص، فيه ملفات بس.</p>') +
                noteFilesHTML(ysrNoteDraft.files, true) +
                '<p class="text-[10px] font-bold text-slate-400">' + esc(noteNowOf(n.updatedAt)) + '</p>';
        }
        var m = el('ysr-note-modal'); if (m) { m.classList.remove('hidden'); m.classList.add('flex'); }
    };

    window.ysrNoteClose = function () {
        var m = el('ysr-note-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
        ysrNoteDraft = null;
    };

    window.ysrNoteSetVis = function (v) {
        if (!ysrNoteDraft) return;
        ysrNoteDraft.visibility = (v === 'shared') ? 'shared' : 'private';
        var on = 'py-2.5 rounded-xl bg-brand-600 text-white text-[11px] font-black cursor-pointer';
        var off = 'py-2.5 rounded-xl bg-slate-100 dark:bg-midnight-800 text-[11px] font-black cursor-pointer';
        var pb = el('ysr-note-vis-private'), sb = el('ysr-note-vis-shared'), box = el('ysr-note-share-box');
        if (pb) pb.className = ysrNoteDraft.visibility === 'private' ? on : off;
        if (sb) sb.className = ysrNoteDraft.visibility === 'shared' ? on : off;
        if (box) box.classList.toggle('hidden', ysrNoteDraft.visibility !== 'shared');
        if (ysrNoteDraft.visibility === 'shared') window.ysrRenderSharePicker();
    };

    async function noteLoadUsers() {
        var uid = noteUid();
        if (!uid) { ysrNoteUsers = []; return []; }
        var getContacts = window.ysrGetNoteShareContacts;
        var contacts = [];
        try { contacts = (typeof getContacts === 'function') ? getContacts() : []; } catch (e) { contacts = []; }
        ysrNoteUsers = (Array.isArray(contacts) ? contacts : []).map(function (u) {
            var id = noteSafeKey(u && u.uid);
            return id ? { uid: id, name: String((u && u.name) || 'طالب').slice(0, 80) } : null;
        }).filter(function (u) { return u && u.uid !== uid; });
        return ysrNoteUsers;
    }

    window.ysrRenderSharePicker = async function () {
        var box = el('ysr-note-share-list');
        if (!box || !ysrNoteDraft) return;
        var users = await noteLoadUsers();
        var q = String((el('ysr-note-share-search') || {}).value || '').trim().toLowerCase();
        var chosen = {};
        (ysrNoteDraft.sharedWith || []).forEach(function (s) { chosen[s.uid] = true; });
        var rows = users.filter(function (u) {
            if (!q) return true;
            return (String(u.name || '') + ' ' + String(u.email || '')).toLowerCase().indexOf(q) !== -1;
        }).slice(0, 60);
        box.innerHTML = rows.length ? rows.map(function (u) {
            return '<label class="flex items-center gap-2 p-2 rounded-lg bg-slate-100 dark:bg-midnight-800 cursor-pointer">' +
                '<input type="checkbox" class="accent-brand-600" ' + (chosen[u.uid] ? 'checked' : '') + ' onchange="ysrNoteToggleShare(\'' + esc(u.uid) + '\',this.checked)">' +
                '<span class="text-[11px] font-black truncate">' + esc(u.name || u.email) + '</span></label>';
        }).join('') : '<p class="text-[11px] text-slate-400">مفيش طلبة تانيين موافق عليهم لسه.</p>';
    };

    window.ysrNoteToggleShare = function (uid, on) {
        uid = noteSafeKey(uid);
        if (!ysrNoteDraft || !uid || uid === noteUid()) return;
        var list = ysrNoteDraft.sharedWith || [];
        if (on) {
            if (!list.some(function (s) { return s.uid === uid; })) {
                var u = (ysrNoteUsers || []).filter(function (x) { return x.uid === uid; })[0] || {};
                list.push({ uid: uid, name: u.name || u.email || '' });
            }
        } else {
            list = list.filter(function (s) { return s.uid !== uid; });
        }
        ysrNoteDraft.sharedWith = list;
    };

    window.ysrNoteRenderFiles = function () {
        var box = el('ysr-note-files');
        if (!box || !ysrNoteDraft) return;
        var files = ysrNoteDraft.files || [];
        if (!files.length) { box.innerHTML = '<p class="text-[10px] font-bold text-slate-400">مفيش ملفات لسه.</p>'; return; }
        box.innerHTML = files.map(function (f, i) {
            var isImg = String(f.mime || '').indexOf('image/') === 0;
            return '<div class="flex items-center justify-between gap-2 p-2 rounded-lg bg-slate-100 dark:bg-midnight-800">' +
                '<span class="text-[10px] font-black truncate">' + (isImg ? '🖼️' : '📄') + ' ' + esc(f.name || '') + ' <span class="text-slate-400">' + Math.round((f.size || 0) / 1024) + ' ك.ب</span></span>' +
                '<button type="button" onclick="ysrNoteRemoveFile(' + i + ')" class="text-rose-500 text-[10px] font-black cursor-pointer">✕</button></div>';
        }).join('');
    };

    window.ysrNoteRemoveFile = function (i) {
        if (!ysrNoteDraft) return;
        ysrNoteDraft.files.splice(i, 1);
        window.ysrNoteRenderFiles();
    };

    function readAsDataURL(f) {
        return new Promise(function (res, rej) {
            var r = new FileReader();
            r.onload = function () { res(r.result); };
            r.onerror = rej;
            r.readAsDataURL(f);
        });
    }

    function compressImage(f) {
        return readAsDataURL(f).then(function (data) {
            return new Promise(function (res) {
                var img = new Image();
                img.onload = function () {
                    try {
                        var max = 1400, w = img.width, h = img.height;
                        if (w > max || h > max) { var k = Math.min(max / w, max / h); w = Math.round(w * k); h = Math.round(h * k); }
                        var c = document.createElement('canvas'); c.width = w; c.height = h;
                        c.getContext('2d').drawImage(img, 0, 0, w, h);
                        res(c.toDataURL('image/jpeg', 0.78));
                    } catch (e) { res(data); }
                };
                img.onerror = function () { res(data); };
                img.src = data;
            });
        });
    }

    function draftBytes() {
        return (ysrNoteDraft.files || []).reduce(function (a, f) { return a + String(f.data || '').length; }, 0);
    }

    window.ysrNotePickFiles = async function (ev) {
        if (!ysrNoteDraft) return;
        var files = Array.prototype.slice.call((ev && ev.target && ev.target.files) || []);
        if (ev && ev.target) ev.target.value = '';
        for (var i = 0; i < files.length; i++) {
            var f = files[i];
            var isImg = String(f.type || '').indexOf('image/') === 0;
            var isPdf = String(f.type || '') === 'application/pdf';
            if (!isImg && !isPdf) { toast('الملف لازم يكون صورة أو PDF', '⚠️'); continue; }
            if (isPdf && f.size > 2.5 * 1024 * 1024) { toast('الـPDF كبير — خليه أقل من ٢.٥ ميجا', '⚠️'); continue; }
            var data = isImg ? await compressImage(f) : await readAsDataURL(f);
            ysrNoteDraft.files.push({ name: f.name, mime: isImg ? 'image/jpeg' : 'application/pdf', size: f.size, data: data });
            if (draftBytes() > 6 * 1024 * 1024) {
                ysrNoteDraft.files.pop();
                toast('الملاحظة كبرت عن ٦ ميجا — شيل ملف أو صغّر الصور', '⚠️');
                break;
            }
        }
        window.ysrNoteRenderFiles();
    };

    window.ysrNoteSave = async function () {
        var api = window.__ysrApi, uid = noteUid();
        if (!api || !uid) { toast('سجّل دخول الأول', '⚠️'); return; }
        var d = ysrNoteDraft;
        if (!d) return;
        var subject = String((el('ysr-note-subject') || {}).value || 'أخرى');
        var text = String((el('ysr-note-text') || {}).value || '').trim();
        if (!text && !(d.files || []).length) { toast('اكتب ملاحظة أو ارفع صورة/ملف الأول', '⚠️'); return; }
        if (d.visibility === 'shared' && !(d.sharedWith || []).length) { toast('اختار مين يشوف الملاحظة', '⚠️'); return; }
        var noteId = d.id ? noteSafeKey(d.id) : ('n' + Date.now());
        if (!noteId) { toast('معرّف الملاحظة غير صالح — افتحها من جديد', '⚠️'); return; }
        var note = {
            id: noteId,
            subject: subject,
            text: text,
            files: d.files || [],
            visibility: d.visibility === 'shared' ? 'shared' : 'private',
            sharedWith: d.visibility === 'shared' ? (d.sharedWith || []) : [],
            ownerName: (window.currentUser && window.currentUser.name) || '',
            createdAt: d.createdAt || Date.now(),
            updatedAt: Date.now()
        };
        var btn = el('ysr-note-save-btn');
        if (btn) { btn.disabled = true; btn.textContent = 'بنحفظ…'; }
        try {
            await api.set(api.ref(api.db, 'users/' + uid + '/notes/' + noteId), note);
            var keep = {};
            note.sharedWith.forEach(function (s) { keep[s.uid] = true; });
            var oldList = d.oldSharedWith || [];
            for (var i = 0; i < oldList.length; i++) {
                var ou = noteSafeKey(oldList[i] && oldList[i].uid);
                if (ou && ou !== uid && !keep[ou]) {
                    try { await api.set(api.ref(api.db, 'users/' + ou + '/noteInbox/' + uid + '__' + noteId), null); } catch (e) {}
                }
            }
            for (var k in keep) {
                try {
                    var recipientUid = noteSafeKey(k);
                    if (!recipientUid || recipientUid === uid) continue;
                    await api.set(api.ref(api.db, 'users/' + recipientUid + '/noteInbox/' + uid + '__' + noteId), {
                        senderUid: uid, ownerUid: uid, ownerName: note.ownerName, noteId: noteId, subject: subject, at: Date.now()
                    });
                } catch (e) {}
            }
            toast('الملاحظة اتحفظت ✅', '📝');
            window.ysrNoteClose();
            ysrNotesState.loaded = false;
            await ysrNotesLoad(true);
            window.ysrRenderNotes();
        } catch (e) {
            toast('مش قادر أحفظ: ' + ((e && e.message) || 'خطأ'), '⚠️');
        } finally {
            if (btn) { btn.disabled = false; btn.textContent = '💾 حفظ الملاحظة'; }
        }
    };

    window.ysrNoteDelete = async function () {
        var api = window.__ysrApi, uid = noteUid();
        var d = ysrNoteDraft;
        if (!api || !uid || !d || !d.id) return;
        if (!confirm('تمسح الملاحظة دي نهائيًا؟')) return;
        try {
            await api.set(api.ref(api.db, 'users/' + uid + '/notes/' + d.id), null);
            var sh = d.sharedWith || [];
            for (var i = 0; i < sh.length; i++) {
                var recipientUid = noteSafeKey(sh[i] && sh[i].uid);
                if (!recipientUid || recipientUid === uid) continue;
                try { await api.set(api.ref(api.db, 'users/' + recipientUid + '/noteInbox/' + uid + '__' + d.id), null); } catch (e) {}
            }
            toast('الملاحظة اتمسحت', '🗑️');
            window.ysrNoteClose();
            ysrNotesState.loaded = false;
            await ysrNotesLoad(true);
            window.ysrRenderNotes();
        } catch (e) { toast('مش قادر أمسح', '⚠️'); }
    };

    /* ======================= إعداداتي ======================= */
    window.ysrSetFont = function (pct) {
        document.documentElement.style.fontSize = String(pct) + '%';
        try { localStorage.setItem('ysr_font_scale', String(pct)); } catch (e) {}
        window.ysrSettingsRefresh();
    };
    window.ysrSetTheme = function (m) {
        try { setThemeMode(m); } catch (e) {}
        window.ysrSettingsRefresh();
    };
    window.ysrSettingsEnablePush = async function () {
        try { await window.ysrEnablePush(); } catch (e) {}
        setTimeout(window.ysrSettingsRefresh, 1500);
    };
    window.ysrSettingsRefresh = function () {
        var cur = '100';
        try { cur = localStorage.getItem('ysr_font_scale') || '100'; } catch (e) {}
        Array.prototype.forEach.call(document.querySelectorAll('[data-font-btn]'), function (b) {
            var on = b.getAttribute('data-font-btn') === cur;
            b.className = 'py-2.5 rounded-xl text-[11px] font-black cursor-pointer ' + (on ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-midnight-800');
        });
        var dark = document.documentElement.classList.contains('dark');
        Array.prototype.forEach.call(document.querySelectorAll('[data-theme-btn]'), function (b) {
            var on = (b.getAttribute('data-theme-btn') === 'dark') === dark;
            b.className = 'py-2.5 rounded-xl text-[11px] font-black cursor-pointer ' + (on ? 'bg-brand-600 text-white' : 'bg-slate-100 dark:bg-midnight-800');
        });
        var st = el('ysr-set-notif-status');
        if (st) {
            var perm = ('Notification' in window) ? Notification.permission : 'unsupported';
            st.textContent = perm === 'granted' ? 'الإشعارات مفعّلة على الجهاز ده ✅'
                : (perm === 'denied' ? 'الإشعارات مقفولة من إعدادات المتصفح — افتحها من هناك.'
                    : (perm === 'unsupported' ? 'المتصفح ده مش بيدعم الإشعارات.' : 'الإشعارات مش مفعّلة لسه.'));
        }
        var acc = el('ysr-set-account');
        if (acc) {
            var u = window.currentUser || {};
            acc.textContent = (u.name || '—') + (u.grade ? ' • ' + u.grade : '') + (u.email ? ' • ' + u.email : '');
        }
    };
    (function () {
        try {
            var f = localStorage.getItem('ysr_font_scale');
            if (f) document.documentElement.style.fontSize = String(f) + '%';
        } catch (e) {}
    })();

    /* ---------- إغلاق شاشة الترحيب ---------- */
    window.ysrWelcomeClose = function () {
        var s = el('ysr-welcome-screen');
        if (s) { s.classList.add('hidden'); s.classList.remove('flex'); s.style.display = 'none'; }
        try { localStorage.setItem('ysr_welcome_seen', String(Date.now())); } catch (e) {}
        try { if (typeof window.switchAppPage === 'function') window.switchAppPage('study'); } catch (e) {}
    };
    window.ysrWelcomeOpen = function (name) {
        var s = el('ysr-welcome-screen');
        if (!s) return;
        var n = el('ysr-welcome-name');
        if (n) n.textContent = 'يا ' + (name || 'بطل');
        s.classList.remove('hidden');
        s.classList.add('flex');
        s.style.display = 'flex';
    };

    /* ---------- إغلاق نافذة تحليل الجهاز (المشرف) ---------- */
    window.closeDeviceAnalyticsModal = function () {
        var m = el('device-analytics-modal');
        if (m) { m.classList.add('hidden'); m.style.display = 'none'; }
    };

    /* ---------- إغلاق نافذة بيانات الطالب ---------- */
    window.ysrStudentClose = function () {
        var m = el('ysr-student-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); m.style.display = 'none'; }
    };
})();
