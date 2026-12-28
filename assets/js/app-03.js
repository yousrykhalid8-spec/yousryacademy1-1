const STORAGE_KEY = 'yousry_academy_platform_v4';
        const USERS_DB_KEY = 'yousry_academy_users_v4';
        const SESSION_KEY = 'yousry_academy_session_v4';
        const DEVICE_ID_KEY = 'yousry_academy_device_id_v1';
        const DAYS_LIST = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
        const ACCENT_LIST = ['emerald', 'crimson', 'amber', 'royal', 'violet'];

        // =====================================================================
        // المشرفان المعتمدان فقط (جهازان للمشرفين بالاسم والجيميل المحددين بدقة)
        // =====================================================================
        const ADMIN_FULL_NAMES = ['يسري خالد عيد 1', 'يسري خالد عيد'];
        // الأدمن بقى بالجهاز + الرقم السري بس — مفيش أي إيميل أدمن في الكود
        const ASSISTANT_ADMIN_NAME = 'يوسري خالد سلام يوسري خالد واحد';
        const ASSISTANT_ADMIN_EMAIL = '';
        const YSR_MASTER_DEVICE_KEY = 'ysr_master_device_v1';
        // أجهزة المشرف — بالمعرّف بس، مفيش أي إيميل
        // أول ما الرقم السري يتقبل على جهاز، الجهاز نفسه بيتسجل كجهاز المشرف
        let promotedAdminDevices = JSON.parse(localStorage.getItem('yousry_promoted_admins_v1') || '[]');

        function getOrCreateDeviceId() {
            let devId = localStorage.getItem(DEVICE_ID_KEY);
            if (!devId) {
                devId = 'DEV-' + Math.random().toString(36).substring(2, 7).toUpperCase();
                localStorage.setItem(DEVICE_ID_KEY, devId);
            }
            return devId;
        }
        const CURRENT_DEVICE_ID = getOrCreateDeviceId();

        function getDeviceInfoString() {
            const ua = navigator.userAgent;
            let os = 'جهاز كمبيوتر';
            if (/Android/i.test(ua)) os = 'موبايل أندرويد';
            else if (/iPhone|iPad|iPod/i.test(ua)) os = 'آيفون / آيباد';
            else if (/Windows/i.test(ua)) os = 'ويندوز PC';
            else if (/Mac/i.test(ua)) os = 'ماك Mac';

            let browser = 'متصفح ويب';
            if (/Edg/i.test(ua)) browser = 'Edge';
            else if (/Chrome/i.test(ua)) browser = 'Chrome';
            else if (/Safari/i.test(ua)) browser = 'Safari';
            else if (/Firefox/i.test(ua)) browser = 'Firefox';
            return `${os} (${browser})`;
        }

        function escapeHTML(str) {
            if (!str) return '';
            return String(str)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#039;');
        }

        let toastTimeout = null;
        function showToast(msg, icon = '✨') {
            const box = document.getElementById('toast-box');
            const msgEl = document.getElementById('toast-msg');
            const iconEl = document.getElementById('toast-icon');
            if (!box || !msgEl) return;
            msgEl.textContent = msg;
            if (iconEl) iconEl.textContent = icon;
            box.classList.remove('translate-y-24', 'opacity-0');
            clearTimeout(toastTimeout);
            toastTimeout = setTimeout(() => {
                box.classList.add('translate-y-24', 'opacity-0');
            }, 3400);
        }

        function openLightbox(src) {
            const lb = document.getElementById('image-lightbox');
            const img = document.getElementById('lightbox-img');
            const dl = document.getElementById('lightbox-download');
            if (!lb || !img) return;
            img.src = src;
            if (dl) dl.href = src;
            lb.classList.remove('hidden');
        }
        function closeLightbox() {
            const lb = document.getElementById('image-lightbox');
            if (lb) lb.classList.add('hidden');
        }

        function setAccentColor(accent) {
            if (!ACCENT_LIST.includes(accent)) accent = 'emerald';
            document.documentElement.setAttribute('data-accent', accent);
            localStorage.setItem('yousry_accent_color', accent);
            showToast('تم تغيير لون المنصة بنجاح 🎨', '🎨');
        }

        function cycleAccentColor() {
            const cur = document.documentElement.getAttribute('data-accent') || 'emerald';
            const next = ACCENT_LIST[(ACCENT_LIST.indexOf(cur) + 1) % ACCENT_LIST.length];
            setAccentColor(next);
        }

        function syncThemeSeg() {
            const dark = document.documentElement.classList.contains('dark');
            document.querySelectorAll('.theme-seg-btn').forEach(function (b) {
                b.classList.toggle('is-on', b.getAttribute('data-mode') === (dark ? 'dark' : 'light'));
            });
        }
        function setThemeMode(mode) {
            var savedMode = mode === 'light' ? 'light' : 'dark';
            ysrApplyThemeMode(savedMode);
            Promise.resolve().then(function () {
                try { localStorage.setItem('yousry_theme_mode', savedMode); } catch (e) {}
            });
        }
        window.ysrSetTheme = function (mode) { setThemeMode(mode); };
        window.setThemeMode = setThemeMode;
        function ysrApplyThemeMode(mode) {
            const html = document.documentElement;
            const wantDark = mode !== 'light';
            html.classList.toggle('dark', wantDark);
            html.setAttribute('data-ysr-theme', wantDark ? 'dark' : 'light');
            document.querySelectorAll('.theme-icon-sync').forEach(function (el) { el.textContent = wantDark ? '☀️' : '🌙'; });
            syncThemeSeg();
        }
        function hideAiBubble() {
            const b = document.getElementById('ai-fab-bubble');
            if (b) b.style.display = 'none';
            try { sessionStorage.setItem('ysr_ai_bubble_off', '1'); } catch (e) {}
        }
        function openAssistantFab() {
            hideAiBubble();
            try {
                const wrap = document.getElementById('internal-platform-wrapper');
                const inPlatform = wrap && !wrap.classList.contains('hidden');
                if (!inPlatform) {
                    // الزائر بيسأل المساعد على طول من غير حساب
                    if (typeof window.ysrGuestOpen === 'function') { window.ysrGuestOpen(); return; }
                    openAuthModal('login');
                    return;
                }
                switchAppPage('ai');
                window.scrollTo({ top: 0, behavior: 'smooth' });
                const inp = document.getElementById('ai-user-input');
                if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 400);
            } catch (e) {}
        }
        document.addEventListener('DOMContentLoaded', function () {
            setTimeout(function () {
                try {
                    if (!sessionStorage.getItem('ysr_ai_bubble_off')) {
                        const b = document.getElementById('ai-fab-bubble');
                        if (b) b.style.display = 'block';
                    }
                } catch (e) {}
                // تعريف المساعد أول ما الصفحة تفتح
                try {
                    const box = document.getElementById('ai-chat-messages');
                    if (box && !box.querySelector('.ai-intro-card')) {
                        const d = document.createElement('div');
                        d.className = 'ai-intro-card rounded-2xl border border-brand-500/30 bg-brand-500/10 p-4 space-y-1.5';
                        d.innerHTML = '<p class="text-sm font-black text-brand-600 dark:text-brand-300">أهلاً بيك 👋 أنا مساعد منظم</p>' +
                            '<p class="text-xs font-bold text-slate-600 dark:text-slate-300 leading-relaxed">أقدر أشرح لك أي درس خطوة بخطوة، أحل معاك المسائل وأوضح الوحدات، ألخص الوحدات، وأجهزلك أسئلة تدريب من المنهج — ولو حاجة مش متأكد منها هقولك بصراحة.</p>';
                        box.insertBefore(d, box.firstChild);
                    }
                } catch (e) {}
            }, 1200);
        });
        function toggleTheme() {
            setThemeMode(document.documentElement.classList.contains('dark') ? 'light' : 'dark');
        }
        document.addEventListener('DOMContentLoaded', syncThemeSeg);
        document.addEventListener('DOMContentLoaded', function () {
            try {
                if (typeof window.switchAppPage === 'function' && typeof activeAppPage === 'string' && activeAppPage !== 'study') {
                    window.switchAppPage(activeAppPage);
                }
            } catch (e) {}
        });
        setTimeout(syncThemeSeg, 150);
        setTimeout(syncThemeSeg, 900);

        function initSavedAppearance() {
            try {
                const savedAccent = localStorage.getItem('yousry_accent_color');
                if (savedAccent) document.documentElement.setAttribute('data-accent', savedAccent);
            } catch (e) {}
            var savedTheme = 'dark';
            try {
                var storedTheme = localStorage.getItem('yousry_theme_mode');
                if (storedTheme === 'light' || storedTheme === 'dark') savedTheme = storedTheme;
                else localStorage.setItem('yousry_theme_mode', 'dark');
            } catch (e) {}
            document.documentElement.classList.toggle('dark', savedTheme === 'dark');
            document.documentElement.setAttribute('data-ysr-theme', savedTheme);
            document.querySelectorAll('.theme-icon-sync').forEach(function (el) { el.textContent = savedTheme === 'dark' ? '☀️' : '🌙'; });
            syncThemeSeg();
        }

        // =====================================================================
        // التحقق الصارم من المشرفين (الاسم: يسري خالد عيد + أحد الجيميلين المحددين)
        // =====================================================================
        let currentUser = null;
        // صاحب المنصة بقى بالحساب مش بالجهاز — أول ما ownerUid يتثبت، مفيش حد غير الحساب ده يفتح اللوحة
        // معرّف فايربيس الحقيقي للحساب الحالي (مش معرّف الجهاز)
        function ysrLiveUid() {
            try {
                var a = window.__ysrApi;
                if (a && a.auth && a.auth.currentUser && a.auth.currentUser.uid) return String(a.auth.currentUser.uid);
            } catch (e) {}
            try { return (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? String(currentUser.uid) : ''; } catch (e) { return ''; }
        }
        // صاحب المنصة مثبّت هنا في الصفحة نفسها — مش قيمة في قاعدة البيانات، فمفيش حد يقدر يغيّرها من برّه
        var YSR_OWNER_UID = 'GCdFWn1rXmV0bMhdTyJYd5Hcvdm2';
        // منصة فاضية (نسخة عميل جديدة): أول حساب يسجل يبقى صاحبها — وبعد كده الباب بيتقفل
        // =====================================================================
        // صلاحيات المشرفين — المدير يدّي كل مشرف اللي هو عايزه واحدة واحدة
        // =====================================================================

        // الحسابات: تسجيل → قيد الموافقة → موافقة المستر → دخول
        // Firebase Auth + Realtime Database (مشروع yousrychat)
        // =====================================================================
        const ACCOUNTS_ENABLED = true;

        // التبويب الحالي — لازم يكون في السكوب العام عشان كل الاسكريبتات تشوفه
        var activeAppPage = 'deen';

        function acctReady() { return !!(window.__ysrApi && window.__ysrApi.auth); }

        function acctErrMsg(e) {
            const c = (e && e.code) || '';
            if (c === 'auth/email-already-in-use') return 'الإيميل ده متسجل قبل كده — جرّب تدخل';
            if (c === 'auth/invalid-email') return 'الإيميل مش مظبوط';
            if (c === 'auth/weak-password') return 'كلمة السر ضعيفة — 6 حروف على الأقل';
            if (c === 'auth/wrong-password' || c === 'auth/invalid-credential') return 'الإيميل أو كلمة السر غلط';
            if (c === 'auth/user-not-found') return 'مفيش حساب بالإيميل ده';
            if (c === 'auth/too-many-requests') return 'محاولات كتير — استنى شوية وجرب';
            if (c === 'auth/network-request-failed') return 'النت وقع — جرّب تاني';
            if (c === 'auth/operation-not-allowed') return 'تسجيل الإيميل مش مفعّل في المشروع';
            if (c === 'PERMISSION_DENIED') return 'مفيش صلاحية للقراءة أو الكتابة في قاعدة البيانات';
            return (e && e.message) ? e.message : 'حصل خطأ';
        }

        // استرجاع كلمة السر — لينك على الإيميل (فايربيس، مش تخمين)
        window.ysrForgotPassword = async function () {
            var el = document.getElementById('login-email');
            var email = String((el && el.value) || '').trim().toLowerCase();
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
                showAuthError('اكتب إيميلك في الخانة الأول، وبعدها اضغط «نسيت كلمة السر»');
                return;
            }
            var api = window.__ysrApi;
            if (!api || !api.sendPasswordResetEmail) {
                showAuthError('الاتصال بالسيرفر لسه بيجهز — استنى ثانية وجرب');
                return;
            }
            try {
                await api.sendPasswordResetEmail(api.auth, email, {
                    url: (location.origin + '/reset-done.html'),
                    handleCodeInApp: false
                });
                showAuthError('بعتنالك لينك تغيير كلمة السر على ' + email + ' — افتحه من الإيميل وغيّرها ✅');
            } catch (e) {
                var c = (e && e.code) || '';
                if (c === 'auth/user-not-found') { showAuthError('مفيش حساب بالإيميل ده'); return; }
                showAuthError(acctErrMsg(e));
                try { window.ysrLogError('login', 'reset: ' + ((e && e.message) || c)); } catch (x) {}
            }
        };

        function monazzamAuthVisual(kind, state) {}

        function acctShowErr(msg) {
            if (msg) monazzamAuthVisual('signup', 'error');
            const el = document.getElementById('acct-err');
            if (!el) return;
            if (msg) { el.textContent = msg; el.classList.remove('hidden'); }
            else { el.textContent = ''; el.classList.add('hidden'); }
        }

        function acctOpen() {
            if (!ACCOUNTS_ENABLED) { showToast('التسجيل مقفول دلوقتي', '🔒'); return; }
            const m = document.getElementById('acct-modal');
            if (!m) return;
            m.classList.remove('hidden');
            const f = document.getElementById('acct-form-view');
            const p = document.getElementById('acct-pending-view');
            if (f) f.classList.remove('hidden');
            if (p) p.classList.add('hidden');
            acctShowErr('');
            monazzamAuthVisual('signup', 'idle');
        }
        function acctClose() {
            const m = document.getElementById('acct-modal');
            if (m) m.classList.add('hidden');
        }
        function acctShowPending() {
            const m = document.getElementById('acct-modal');
            if (!m) return;
            m.classList.remove('hidden');
            const f = document.getElementById('acct-form-view');
            const p = document.getElementById('acct-pending-view');
            if (f) f.classList.add('hidden');
            if (p) p.classList.remove('hidden');
            monazzamAuthVisual('signup', 'pending');
        }

        async function acctSubmit() {
            if (!ACCOUNTS_ENABLED) return;
            if (!acctReady()) { acctShowErr('الاتصال بالسيرفر لسه بيجهز — استنى ثانية وجرب'); return; }
            const g = function (id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; };
            const name = g('acct-name'), email = g('acct-email').toLowerCase(), phone = g('acct-phone'), grade = g('acct-grade');
            const passEl = document.getElementById('acct-pass');
            const pass = passEl ? passEl.value : '';
            if (name.length < 3) { acctShowErr('اكتب اسمك بالكامل'); return; }
            if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { acctShowErr('الإيميل مش مظبوط'); return; }
            if (!/^[0-9+\s-]{8,}$/.test(phone)) { acctShowErr('رقم الموبايل مش مظبوط'); return; }
            if (pass.length < 6) { acctShowErr('كلمة السر 6 حروف على الأقل'); return; }
            acctShowErr('');
            const btn = document.getElementById('acct-submit-btn');
            if (btn) { btn.disabled = true; btn.textContent = 'بنعمل الحساب…'; }
            try {
                const api = window.__ysrApi;
                monazzamAuthVisual('signup', 'verifying');
                const cred = await api.createUserWithEmailAndPassword(api.auth, email, pass);
                const uid = cred.user.uid;
                await api.set(api.ref(api.db, 'users/' + uid), {
                    name: name,
                    email: email,
                    phone: phone,
                    grade: grade || 'الصف الثالث الثانوي',
                    status: 'pending',
                    createdAt: Date.now()
                });
                try { localStorage.setItem('yousry_pending_uid_v1', uid); } catch (e) {}
                try {
                    const idToken = await cred.user.getIdToken();
                    fetch('/api/push', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ event: 'new-account', uid: uid, idToken: idToken }),
                        keepalive: true
                    }).catch(function () {});
                } catch (e) {}
                acctShowPending();
            } catch (e) {
                try { window.ysrLogError('signup', (e && e.message) || (e && e.code) || 'فشل تسجيل'); } catch (x) {}
                acctShowErr(acctErrMsg(e));
            } finally {
                if (btn) { btn.disabled = false; btn.textContent = 'إرسال طلب التسجيل'; }
            }
        }

        async function acctLoginFirebase(email, password) {
            const api = window.__ysrApi;
            if (!api) { showAuthError('الاتصال بالسيرفر لسه بيجهز — استنى ثانية وجرب'); return; }
            try {
                monazzamAuthVisual('login', 'verifying');
                const cred = await api.signInWithEmailAndPassword(api.auth, String(email || '').toLowerCase(), password);
                const uid = cred.user.uid;
                const snap = await api.get(api.ref(api.db, 'users/' + uid));
                const d = (snap && snap.exists && snap.exists()) ? snap.val() : null;
                if (!d) { showAuthError('مفيش بيانات للحساب ده — كلّم المستر'); return; }
                if (d.status === 'approved') {
                    try { if (typeof window.__ysrSetDeviceId === 'function') window.__ysrSetDeviceId(uid); } catch (e) {}
                    const userObj = {
                        name: d.name || email,
                        email: d.email || email,
                        grade: d.grade || 'الصف الثالث الثانوي',
                        year: '2026 / 2027',
                        uid: uid,
                        createdAt: d.createdAt || Date.now()
                    };
                    completeUserLogin(userObj, true);
                    monazzamAuthVisual('login', 'approved');
                } else if (d.status === 'rejected') {
                    showAuthError('تم رفض طلب حسابك — كلّم المستر على واتساب');
                } else {
                    closeAuthModal();
                    acctShowPending();
                }
            } catch (e) {
                var __c = (e && e.code) || '';
                if (__c !== 'auth/invalid-credential' && __c !== 'auth/wrong-password' && __c !== 'auth/user-not-found' && __c !== 'auth/invalid-email') {
                    try { window.ysrLogError('login', (e && e.message) || __c || 'فشل دخول'); } catch (x) {}
                }
                showAuthError(acctErrMsg(e));
            }
        }

        // ---------- تبويب الحسابات في لوحة الأدمن ----------
        var __admUsersVal = null, __admRejVal = null, __admDevicesVal = null, __admPresenceVal = null, __admLiveStarted = false;
        // =====================================================================
        // لوحة الأدمن المخفية: 5 دوسات على اللوجو → رقم سري → موافقة الحسابات
        // =====================================================================
        // =====================================================================
        // صحة المنصة: سجل الأخطاء + فحص الحماية + صاحب المنصة بالحساب
        // =====================================================================
        var YSR_ERR_KINDS = { script: 'خطأ في الصفحة', promise: 'خطأ غير متوقع', db: 'كتابة في الداتابيز', login: 'دخول', signup: 'تسجيل حساب', upload: 'صورة أو ملف', server: 'السيرفر', other: 'حاجة تانية' };
        window.ysrCheckDbOpen = async function () {
            var out = document.getElementById('ysr-db-health');
            if (!out) return;
            out.textContent = 'بنفحص…';
            var url = 'https://yousrychat-default-rtdb.firebaseio.com';
            try {
                var app = window.__ysrApi && window.__ysrApi.db && window.__ysrApi.db.app;
                if (app && app.options && app.options.databaseURL) url = String(app.options.databaseURL);
            } catch (e) {}
            try {
                var r = await fetch(url.replace(/\/$/, '') + '/users.json?shallow=true', { cache: 'no-store' });
                if (r.status === 200) {
                    var t = await r.text();
                    if (t && t !== 'null') {
                        out.innerHTML = '<span class="text-rose-500 font-black">⚠️ القاعدة مفتوحة: أي حد يعرف اللينك يقدر يقرا بيانات الطلبة من غير تسجيل.</span>';
                        return;
                    }
                }
                out.innerHTML = '<span class="text-emerald-600 font-black">✅ القاعدة مش مقروءة من غير تسجيل.</span>';
            } catch (e) {
                out.innerHTML = '<span class="text-emerald-600 font-black">✅ القاعدة مش مقروءة من غير تسجيل.</span>';
            }
        };
        window.ysrClaimOwner = async function () {
            if (false) return;
            var u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null;
            var __uid = String(ysrLiveUid() || '');
            if (!__uid) { showToast('لازم تكون داخل بحساب حقيقي الأول', '⚠️'); return; }
            var __email = '';
            try { var __a = window.__ysrApi; if (__a && __a.auth && __a.auth.currentUser) __email = String(__a.auth.currentUser.email || ''); } catch (e) {}
            if (!__email && u) __email = String(u.email || '');
            u = { uid: __uid, email: __email, name: (u && u.name) || '' };
            if (!confirm('تثبيت «' + (u.email || u.name) + '» كصاحب المنصة؟\nبعد كده لوحة الأدمن مش هتفتح غير بالحساب ده.')) return;
            var st = document.getElementById('ysr-owner-status');
            try {
                var api = window.__ysrApi;
                await api.update(api.ref(api.db, 'settings/platform'), { ownerUid: u.uid, ownerSetAt: Date.now() });
                try { YSR_SETTINGS.ownerUid = u.uid; } catch (e) {}
                if (st) st.textContent = 'صاحب المنصة: ' + (u.email || u.name) + ' ✅';
                showToast('اتثبت ✅ — لوحة الأدمن بقت للحساب ده بس', '👑');
            } catch (e) {
                if (st) st.textContent = 'مش قادر أثبت: ' + ((e && e.message) || 'خطأ');
            }
        };
        window.ysrToggleStrictAuth = async function () {
            if (false) return;
            var cb = document.getElementById('ysr-strict-auth');
            var on = !!(cb && cb.checked);
            try {
                var api = window.__ysrApi;
                await api.update(api.ref(api.db, 'settings/platform'), { strictAuthV2: on });
                try { YSR_SETTINGS.strictAuthV2 = on; } catch (e) {}
                showToast(on ? 'التنبيه اتفعّل — مش بيخرج حد، بيظهر رسالة بس ✅' : 'التنبيه اتقفل', on ? '🔔' : '🔕');
            } catch (e) { showToast('مش قادر أحفظ', '⚠️'); }
        };
        // «تسجيل الدخول الحقيقي» — تنبيه بس. مفيش خروج تلقائي ومفيش إعادة تحميل، أبدًا.
        // بيشتغل لما يكون مفعّل بنفسه (strictAuthV2) + الجلسة مش داخل بحساب فايربيس + مش صاحب المنصة.
        function ysrEnforceStrictAuth() {
            try { if (!(YSR_SETTINGS && YSR_SETTINGS.strictAuthV2 === true)) return; } catch (e) { return; }
            if (window.__ysrStrictNoticeShown) return;
            var tries = 0;
            var t = setInterval(function () {
                tries++;
                var api = window.__ysrApi;
                if (!api || !api.auth || !api.onAuthStateChanged) { if (tries > 40) clearInterval(t); return; }
                clearInterval(t);
                try {
                    api.onAuthStateChanged(api.auth, function (u) {
                        try {
                            if (u && u.uid) return;
                            if (typeof currentUser === 'undefined' || !currentUser) return;
                            if (window.__ysrStrictNoticeShown) return;
                            window.__ysrStrictNoticeShown = true;
                            // بانر «المنصة محتاجة تسجيل دخول» اتشال بطلب يسري — مش بيظهر لغير المسجلين
                        } catch (e) {}
                    });
                } catch (e) {}
            }, 800);
        }
        function ysrStrictBanner() {
            try {
                if (document.getElementById('ysr-strict-bar')) return;
                var bar = document.createElement('div');
                bar.id = 'ysr-strict-bar';
                bar.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9999;background:#7c2d12;color:#fff;border:1px solid #b45309;border-radius:14px;padding:10px 12px;font-size:12px;font-weight:800;display:flex;gap:8px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.45)';
                bar.innerHTML = '<span style="flex:1;line-height:1.8">المنصة بقت محتاجة تسجيل دخول بحساب حقيقي. سجّل دخولك عشان تفضل داخل.</span>' +
                    '<button id="ysr-strict-go" style="background:#f59e0b;color:#1f2937;border:0;border-radius:10px;padding:8px 10px;font-weight:900;font-size:12px;cursor:pointer">دخول</button>' +
                    '<button id="ysr-strict-x" style="background:transparent;color:#fff;border:0;font-size:16px;padding:2px 6px;cursor:pointer">✕</button>';
                document.body.appendChild(bar);
                var go = document.getElementById('ysr-strict-go');
                if (go) go.onclick = function () { try { openAuthModal('login'); } catch (e) {} };
                var x = document.getElementById('ysr-strict-x');
                if (x) x.onclick = function () { try { bar.remove(); } catch (e) {} };
            } catch (e) {}
        }

        // الدخول القديم (من غير توكن فايربيس) بيمنع الحفظ في السحابة — بانر بس، مفيش خروج ولا إعادة تحميل
        function ysrTokenBanner() {
            try {
                if (document.getElementById('ysr-token-bar')) return;
                var bar = document.createElement('div');
                bar.id = 'ysr-token-bar';
                bar.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:9998;background:#1e3a5f;color:#fff;border:1px solid #2563eb;border-radius:14px;padding:10px 12px;font-size:12px;font-weight:800;display:flex;gap:8px;align-items:center;box-shadow:0 8px 24px rgba(0,0,0,.45)';
                bar.innerHTML = '<span style="flex:1;line-height:1.8">الحفظ في السحابة مش شغال لأن الدخول قديم. اعمل خروج ثم دخول من جديد وكل حاجة هتتحفظ.</span>' +
                    '<button id="ysr-token-go" style="background:#f59e0b;color:#1f2937;border:0;border-radius:10px;padding:8px 10px;font-weight:900;font-size:12px;cursor:pointer">دخول</button>' +
                    '<button id="ysr-token-x" style="background:transparent;color:#fff;border:0;font-size:16px;padding:2px 6px;cursor:pointer">✕</button>';
                document.body.appendChild(bar);
                var go = document.getElementById('ysr-token-go');
                if (go) go.onclick = function () { try { openAuthModal('login'); } catch (e) {} };
                var x = document.getElementById('ysr-token-x');
                if (x) x.onclick = function () { try { bar.remove(); } catch (e) {} };
            } catch (e) {}
        }
        function ysrCheckToken() {
            var tries = 0;
            var t = setInterval(function () {
                tries++;
                var api = window.__ysrApi;
                if (!api || !api.auth || !api.onAuthStateChanged) { if (tries > 40) clearInterval(t); return; }
                clearInterval(t);
                try {
                    api.onAuthStateChanged(api.auth, function (u) {
                        try {
                            if (u && u.uid) { var b = document.getElementById('ysr-token-bar'); if (b) b.remove(); return; }
                            if (typeof currentUser === 'undefined' || !currentUser) return;
                            ysrTokenBanner();
                        } catch (e) {}
                    });
                } catch (e) {}
            }, 800);
        }
        window.admAccToggle = function (id) {
            ['key', 'users', 'errors', 'devices', 'perms', 'settings'].forEach(function (k) {
                var body = document.getElementById('adm-acc-' + k);
                var arrow = document.getElementById('adm-acc-arrow-' + k);
                if (!body) return;
                if (k === id) { body.classList.remove('hidden'); if (arrow) arrow.textContent = '▴'; }
                else { body.classList.add('hidden'); if (arrow) arrow.textContent = '▾'; }
            });
            if (id === 'perms') { try { if (window.ysrRenderPerms) window.ysrRenderPerms(); } catch (e) {} }
            if (id === 'errors') { try { if (window.ysrLoadErrors) window.ysrLoadErrors(); } catch (e) {} }
        };
        // =====================================================================
        // إعدادات المنصة (تتحفظ في RTDB وتظهر على كل الأجهزة)
        // =====================================================================
        var YSR_SETTINGS_KEY = 'ysr_platform_settings_v1';
        var YSR_SETTINGS = { name: 'منظم', greet: 'أهلا بك يا بطل 🎉', accent: 'emerald', heroPhoto: '', hidden: {} };
        var YSR_SECTIONS = { study: ['nav-tab-study', 'page-study-view'], courses: ['nav-tab-courses', 'page-courses-view'], ai: ['nav-tab-ai', 'page-ai-view'], room: ['nav-tab-room', 'page-room-view'] };

        // كتالوج الأدوات: صاحب المنصة بيحدد إيه اللي يظهر ومين يشوفه
        var YSR_TOOL_MAP = {
            study: ['nav-tab-study', 'page-study-view'],
            courses: ['nav-tab-courses', 'page-courses-view'],
            ai: ['nav-tab-ai', 'page-ai-view'],
            room: ['nav-tab-room', 'page-room-view'],
            deen: ['nav-tab-deen', 'page-deen-view'],
            notes: ['nav-tab-notes', 'page-notes-view'],
            settings: ['nav-tab-settings', 'page-settings-view']
        };
        function ysrApplyTools(tools) {
            if (!tools || typeof tools !== 'object') return;
            var staff = false, owner = false;
            try { staff = !!(ysrOwnerAdmin() || ysrAssistantKey()); } catch (e) {}
            try { owner = !!ysrOwnerAdmin(); } catch (e) {}
            var navBar = document.querySelector('#main-nav-bar > div');
            if (navBar) Array.prototype.slice.call(navBar.querySelectorAll('[data-ysr-tool]')).forEach(function (b) { b.remove(); });
            Object.keys(YSR_TOOL_MAP).forEach(function (k) {
                var t = tools[k];
                if (!t) return;
                var ids = YSR_TOOL_MAP[k];
                var on = t.on !== false;
                var aud = t.audience || 'all';
                var visible = on && (aud === 'all' || (aud === 'staff' && staff) || (aud === 'owner' && owner));
                var nav = document.getElementById(ids[0]);
                var page = document.getElementById(ids[1]);
                if (nav) nav.classList.toggle('hidden', !visible);
                if (page) {
                    page.setAttribute('data-section-off', visible ? '0' : '1');
                    if (!visible) { page.classList.add('hidden'); page.style.display = 'none'; }
                }
            });
            if (navBar) {
                Object.keys(tools).forEach(function (k) {
                    if (YSR_TOOL_MAP[k]) return;
                    var t = tools[k] || {};
                    if (t.on === false || !t.url) return;
                    var aud = t.audience || 'all';
                    if (aud === 'staff' && !staff) return;
                    if (aud === 'owner' && !owner) return;
                    var b = document.createElement('button');
                    b.setAttribute('data-ysr-tool', k);
                    b.className = 'app-nav-tab flex items-center gap-2 px-4 py-2 rounded-xl text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-midnight-800 text-xs sm:text-sm font-extrabold transition shrink-0 cursor-pointer';
                    b.innerHTML = '<span>' + String(t.icon || '🧩') + '</span><span>' + String(t.name || k) + '</span>';
                    b.onclick = function () { try { window.open(String(t.url), '_blank'); } catch (e) {} };
                    navBar.appendChild(b);
                });
            }
        }

        function ysrApplySettings(st) {
            if (!st || typeof st !== 'object') return;
            YSR_SETTINGS = Object.assign({}, YSR_SETTINGS, st);
            // اسم المنصة: اللي يكتبه هو اللي يظهر. مفيش استبدال ولا مطابقة — الفاضي بس هو اللي ياخد الافتراضي
            try { var __n = String(YSR_SETTINGS.name || '').trim(); if (!__n) YSR_SETTINGS.name = 'منظم'; } catch (e) {}
            try {
                if (YSR_SETTINGS.greet) {
                    var g = document.getElementById('hero-greet');
                    if (g) g.textContent = YSR_SETTINGS.greet;
                }
                if (YSR_SETTINGS.name) {
                    document.title = YSR_SETTINGS.name + ' | منصة المذاكرة والامتحانات';
                    document.querySelectorAll('[data-platform-name]').forEach(function (el) { el.textContent = YSR_SETTINGS.name; });
                }
                if (YSR_SETTINGS.tagline) {
                    document.querySelectorAll('.ysr-word-sub,[data-platform-tagline]').forEach(function (el) { el.textContent = YSR_SETTINGS.tagline; });
                }
                if (YSR_SETTINGS.accent && ACCENT_LIST.indexOf(YSR_SETTINGS.accent) !== -1) {
                    document.documentElement.setAttribute('data-accent', YSR_SETTINGS.accent);
                }
                if (YSR_SETTINGS.heroPhoto) {
                    var hp = document.getElementById('hero-photo');
                    if (hp) hp.src = YSR_SETTINGS.heroPhoto;
                }
                var hid = YSR_SETTINGS.hidden || {};
                Object.keys(YSR_SECTIONS).forEach(function (k) {
                    var ids = YSR_SECTIONS[k] || [];
                    var off = !!hid[k];
                    ids.forEach(function (id) {
                        var el = document.getElementById(id);
                        if (!el) return;
                        if (id.indexOf('page-') === 0) {
                            // صفحات الأقسام ممنوع تظهر لوحدها — التبديل مسؤولية switchAppPage بس
                            el.setAttribute('data-section-off', off ? '1' : '0');
                            if (off) { el.classList.add('hidden'); el.style.display = 'none'; }
                        } else {
                            el.classList.toggle('hidden', off);
                        }
                    });
                });
                try {
                    if (typeof window.switchAppPage === 'function') {
                        var cur = (typeof activeAppPage !== 'undefined' && activeAppPage) || 'study';
                        var curPage = document.getElementById('page-' + cur + '-view');
                        if (curPage && curPage.getAttribute('data-section-off') === '1') cur = 'study';
                        window.switchAppPage(cur);
                    }
                } catch (e) {}
            } catch (e) {}
            try { ysrApplyTools(YSR_SETTINGS.tools); } catch (e) {}
        }

        function ysrLoadSettingsCache() {
            try {
                var raw = localStorage.getItem(YSR_SETTINGS_KEY);
                if (raw) ysrApplySettings(JSON.parse(raw));
            } catch (e) {}
        }

        window.ysrLoadSettingsFromCloud = async function () {
            try {
                var api = window.__ysrApi;
                if (!api) return;
                var snap = await api.get(api.ref(api.db, 'settings/platform'));
                if (snap && snap.exists && snap.exists()) {
                    var val = snap.val();
                    ysrApplySettings(val);
                    try { localStorage.setItem(YSR_SETTINGS_KEY, JSON.stringify(val)); } catch (e) {}
                }
            } catch (e) {}
        };
        window.admSaveSettings = async function () {
            var st = {
                name: (document.getElementById('adm-set-name') || {}).value || '',
                tagline: (document.getElementById('adm-set-tagline') || {}).value || '',
                reminderText: (document.getElementById('adm-set-reminder') || {}).value || '',
                greet: (document.getElementById('adm-set-greet') || {}).value || '',
                accent: (document.getElementById('adm-set-accent') || {}).value || 'emerald',
                heroPhoto: '',
                hidden: {},
                updatedAt: Date.now()
            };
            ['study', 'courses', 'ai', 'room'].forEach(function (k) {
                var cb = document.getElementById('adm-sec-' + k);
                if (cb && !cb.checked) st.hidden[k] = true;
            });
            var stEl = document.getElementById('adm-set-status');
            try {
                var api = window.__ysrApi;
                if (!api) { if (stEl) stEl.textContent = 'الاتصال بالسيرفر لسه بيجهز…'; return; }
                if (api.update) { await api.update(api.ref(api.db, 'settings/platform'), st); } else { await api.set(api.ref(api.db, 'settings/platform'), st); }
                ysrApplySettings(st);
                try { localStorage.setItem(YSR_SETTINGS_KEY, JSON.stringify(st)); } catch (e) {}
                if (stEl) stEl.textContent = 'تم الحفظ على كل الأجهزة ✅';
                showToast('إعدادات المنصة اتحفظت', '🎛️');
            } catch (e) {
                if (stEl) {
                    var __m = (e && e.message) ? String(e.message) : 'خطأ';
                    if (/permission_denied/i.test(__m)) {
                        stEl.textContent = 'مش قادر أحفظ: الدخول قديم — اعمل خروج ثم دخول تاني وهيشتغل';
                        try { ysrTokenBanner(); } catch (x) {}
                    } else {
                        stEl.textContent = 'مش قادر أحفظ: ' + __m;
                    }
                }
            }
        };

        document.addEventListener('DOMContentLoaded', function () {
            try {
                var __api0 = window.__ysrApi;
                if (__api0 && __api0.onValue) {
                    var __newAssistants = {}, __legacyAssistants = {};
                    var __syncAssistants = function () {
                        window.__ysrAssistants = Object.assign({}, __legacyAssistants, __newAssistants);
                        try { if (typeof window.refreshDevicesViewUI === 'function') window.refreshDevicesViewUI(); } catch (e) {}
                    };
                    __api0.onValue(__api0.ref(__api0.db, 'settings/assistantAdmins'), function (snap) {
                        __newAssistants = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
                        __syncAssistants();
                    });
                    __api0.onValue(__api0.ref(__api0.db, 'settings/platform/assistantAdmins'), function (snap) {
                        __legacyAssistants = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
                        __syncAssistants();
                    });
                    __api0.onValue(__api0.ref(__api0.db, 'settings/platform/adminPerms'), function (snap) {
                        window.__ysrPerms = (snap && snap.exists && snap.exists()) ? (snap.val() || {}) : {};
                        try { if (typeof window.refreshDevicesViewUI === 'function') window.refreshDevicesViewUI(); } catch (e) {}
                        try { if (typeof window.ysrRefreshRoomModeration === 'function') window.ysrRefreshRoomModeration(); } catch (e) {}
                    });
                }
            } catch (e) {}
            ysrLoadSettingsCache();
            setTimeout(function () { try { window.ysrLoadSettingsFromCloud(); } catch (e) {} }, 1500);
            setTimeout(function () { try { if (typeof admFillSettings === 'function') admFillSettings(); } catch (e) {} }, 2000);
        });
        function openAuthModal(tab = 'login') {
            const modal = document.getElementById('auth-modal');
            if (!modal) return;
            modal.classList.remove('hidden');
            switchAuthTab(tab);
        }

        function closeAuthModal() {
            document.getElementById('auth-modal').classList.add('hidden');
            document.getElementById('auth-error-box').classList.add('hidden');
        }

        function switchAuthTab(tab) {
            monazzamAuthVisual('login', 'idle');
            const signupForm = document.getElementById('signup-form');
            const loginForm = document.getElementById('login-form');
            const tabSignup = document.getElementById('auth-tab-signup');
            const tabLogin = document.getElementById('auth-tab-login');
            document.getElementById('auth-error-box').classList.add('hidden');

            if (tab === 'signup') {
                signupForm.classList.remove('hidden');
                loginForm.classList.add('hidden');
                tabSignup.className = 'py-2.5 rounded-xl text-xs font-black bg-brand-600 text-white shadow transition cursor-pointer';
                tabLogin.className = 'py-2.5 rounded-xl text-xs font-extrabold text-slate-600 dark:text-slate-300 transition cursor-pointer';
            } else {
                signupForm.classList.add('hidden');
                loginForm.classList.remove('hidden');
                tabLogin.className = 'py-2.5 rounded-xl text-xs font-black bg-brand-600 text-white shadow transition cursor-pointer';
                tabSignup.className = 'py-2.5 rounded-xl text-xs font-extrabold text-slate-600 dark:text-slate-300 transition cursor-pointer';
            }
        }

        function showAuthError(msg) {
            monazzamAuthVisual('login', 'error');
            const box = document.getElementById('auth-error-box');
            box.textContent = msg;
            box.classList.remove('hidden');
        }

        function togglePasswordVisibility(inputId) {
            const inp = document.getElementById(inputId);
            if (!inp) return;
            inp.type = inp.type === 'password' ? 'text' : 'password';
        }

        function handleSignUp(e) {
            e.preventDefault();
            // Preserve the selected signup details while continuing through the existing Firebase phone-verification form.
            const signupForm = e.currentTarget || e.target;
            const fieldValue = function (selector) { const field = signupForm && signupForm.querySelector(selector); return field ? String(field.value || '').trim() : ''; };
            const name = fieldValue('#signup-name').replace(/\s+/g, ' ');
            const email = fieldValue('#signup-email').toLowerCase();
            const grade = fieldValue('#signup-grade');
            const year = fieldValue('#signup-year');
            const passwordField = signupForm && signupForm.querySelector('#signup-password');
            const password = passwordField ? passwordField.value : '';
            if (typeof ACCOUNTS_ENABLED !== 'undefined' && ACCOUNTS_ENABLED) {
                if (name.length < 3) { showAuthError('اكتب اسمك بالكامل'); return; }
                if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { showAuthError('الإيميل مش مظبوط'); return; }
                if (password.length < 6) { showAuthError('كلمة السر 6 حروف على الأقل'); return; }
                closeAuthModal();
                acctOpen();
                document.getElementById('acct-name').value = name;
                document.getElementById('acct-email').value = email;
                document.getElementById('acct-grade').value = grade;
                document.getElementById('acct-pass').value = password;
                showToast('كمّل رقم الموبايل لإرسال طلب التسجيل 📝', '📝');
                return;
            }

            if (name.length < 2) {
                showAuthError('من فضلك اكتب اسمك بالكامل بشكل صحيح');
                return;
            }
            if (password.length < 6) {
                showAuthError('كلمة المرور يجب أن تكون 6 أحرف أو أرقام على الأقل');
                return;
            }

            // الأدمن بالجهاز + الرقم السري بس — مفيش أسماء أو إيميلات محجوزة في الكود


            // التحقق من حد أقصى جهازان للمشرفين
            const users = JSON.parse(localStorage.getItem(USERS_DB_KEY) || '[]');
            const existingIdx = users.findIndex(u => u.email === email);
            const userObj = { name, email, grade, year, password, createdAt: Date.now() };

            if (existingIdx >= 0) users[existingIdx] = userObj;
            else users.push(userObj);
            localStorage.setItem(USERS_DB_KEY, JSON.stringify(users));
            completeUserLogin(userObj, true);
        }

        function handleLogin(e) {
            e.preventDefault();
            const loginForm = e.currentTarget || e.target;
            const emailField = loginForm && loginForm.querySelector('input[type="email"]');
            const passwordField = loginForm && loginForm.querySelector('input[type="password"]');
            const email = (emailField ? emailField.value : '').trim().toLowerCase();
            const password = passwordField ? passwordField.value : '';

            if (password.length < 6) {
                showAuthError('كلمة المرور يجب أن تكون 6 أحرف على الأقل');
                return;
            }

            if (typeof ACCOUNTS_ENABLED !== 'undefined' && ACCOUNTS_ENABLED) {
                acctLoginFirebase(email, password);
                return;
            }

            const users = JSON.parse(localStorage.getItem(USERS_DB_KEY) || '[]');
            const found = users.find(u => u.email === email);

            if (found && found.password !== password) {
                showAuthError('كلمة المرور غير صحيحة، حاول مرة أخرى');
                return;
            }

            const defaultName = found ? found.name : (email.split('@')[0] || 'طالب متفوق');


            const userObj = found ? { ...found, name: defaultName } : {
                name: defaultName,
                email,
                grade: 'الصف الثالث الثانوي',
                year: '2026 / 2027',
                password,
                isAdmin,
                createdAt: Date.now()
            };
            completeUserLogin(userObj, true);
        }

        function completeUserLogin(userObj, showWelcomeCard = false) {
            currentUser = userObj;
            try { window.currentUser = currentUser; } catch (e) {}
            try { if (window.ysrActivityNotify) window.ysrActivityNotify('login', ''); } catch (e) {}
            try { setTimeout(function () { if (window.ysrSubscribeActivityCloud) window.ysrSubscribeActivityCloud(); }, 0); } catch (e) {}
            localStorage.setItem(SESSION_KEY, JSON.stringify(userObj));
            closeAuthModal();
            enterInternalPlatform();

            if (showWelcomeCard) {
                document.getElementById('welcome-modal-name').textContent = userObj.name;
                document.getElementById('welcome-modal-grade').textContent = userObj.grade || 'الصف الثالث الثانوي';
                document.getElementById('welcome-modal-year').textContent = `دفعة ${userObj.year || '2026 / 2027'}`;
                document.getElementById('welcome-modal-device').textContent = CURRENT_DEVICE_ID;
                const rolePill = document.getElementById('welcome-role-pill');
                if (rolePill) {
                    rolePill.textContent = `🎓 طالب مسجل • ${userObj.grade}`;
                    rolePill.className = 'inline-block text-[11px] font-black px-3 py-1 rounded-full bg-brand-500/15 text-brand-500 border border-brand-500/30';
                }
                document.getElementById('welcome-academic-modal').classList.remove('hidden');
            }

            showToast(`أهلاً بك يا ${userObj.name} (${userObj.grade} - دفعة ${userObj.year}) 🎉`, '🚀');
        }

        function closeWelcomeAcademicModal() {
            document.getElementById('welcome-academic-modal').classList.add('hidden');
        }

        function ysrTimeGreeting() {
            try {
                const h = new Date().getHours();
                const g = h < 12 ? 'صباح الخير' : (h < 17 ? 'نهارك سعيد' : 'مساء الخير');
                const el = document.getElementById('header-greet');
                if (el) el.textContent = g;
            } catch (e) {}
        }
        function ysrSyncOnlineBadge() {
            try {
                const badge = document.getElementById('header-online');
                if (!badge) return;
                const st = document.getElementById('cloud-conn-status');
                const txt = st ? st.textContent || '' : '';
                const on = txt.indexOf('متصل') !== -1 && txt.indexOf('غير') === -1 && txt.indexOf('جاري') === -1;
                badge.innerHTML = '<span class="inline-block w-1.5 h-1.5 rounded-full ' + (on ? 'bg-emerald-400' : 'bg-amber-400') + ' align-middle ml-1"></span>' + (on ? 'متصل' : 'بيتصل…');
                badge.className = 'text-[10px] font-black px-2 py-0.5 rounded-full border ' +
                    (on ? 'bg-emerald-400/15 text-emerald-300 border-emerald-400/30' : 'bg-amber-400/15 text-amber-300 border-amber-400/30');
            } catch (e) {}
        }
        document.addEventListener('DOMContentLoaded', function () {
            ysrTimeGreeting();
            ysrSyncOnlineBadge();
            setInterval(ysrSyncOnlineBadge, 4000);
        });
        function restoreDocumentScroll() {
            try { if (document.body) { document.body.style.removeProperty('overflow'); document.body.style.removeProperty('overflow-y'); } } catch (e) {}
            try { if (document.documentElement) { document.documentElement.style.removeProperty('overflow'); document.documentElement.style.removeProperty('overflow-y'); } } catch (e) {}
        }
        function enterInternalPlatform() {
            restoreDocumentScroll();
            try { window.currentUser = currentUser; } catch (e) {}
            try { setTimeout(function () { try { window.ysrActivitySessionStart && window.ysrActivitySessionStart(); } catch (e) {} }, 900); } catch (e) {}
            try { setTimeout(function () { try { window.ysrActivityTick && window.ysrActivityTick(); } catch (e) {} }, 4000); } catch (e) {}
            try { const w = document.getElementById('floating-wa'); if (w) w.style.display = 'flex'; } catch (e) {}
            try { ysrTimeGreeting(); ysrSyncOnlineBadge(); } catch (e) {}
            setTimeout(function () { try { window.ysrLoadProgress && window.ysrLoadProgress(); } catch (e) {} }, 1200);
            document.getElementById('external-landing-view').classList.add('hidden');
            document.getElementById('internal-platform-wrapper').classList.remove('hidden');
            document.title = 'منظم | منصة المذاكرة والامتحانات';

            const displayName = currentUser && currentUser.name ? currentUser.name : 'طالب';
            const grade = (currentUser && currentUser.grade) || 'الصف الثالث الثانوي';
            const year = (currentUser && currentUser.year) || '2026 / 2027';

            document.getElementById('header-user-name').textContent = displayName;
            document.getElementById('header-grade-badge').textContent = grade;
            document.getElementById('header-year-badge').textContent = `دفعة ${year}`;
            var ownerAdminLink = document.getElementById('ysr-owner-admin-link');
            if (ownerAdminLink) ownerAdminLink.classList.toggle('hidden', !(currentUser && currentUser.uid === YSR_OWNER_UID));
            document.getElementById('banner-grade-text').textContent = grade;
            document.getElementById('banner-year-text').textContent = `دفعة ${year}`;
            document.getElementById('current-device-id-badge').textContent = CURRENT_DEVICE_ID;


            renderCourses();
            renderLearningActivityChart();

            // حساب قديم اتسجل محليًا من غير قاعدة بيانات: ننبهه يسجل حساب حقيقي
            try {
                var __banner = document.getElementById('ysr-local-account-banner');
                if (!__banner) {
                    __banner = document.createElement('div');
                    __banner.id = 'ysr-local-account-banner';
                    __banner.className = 'hidden fixed bottom-3 left-3 right-3 z-[120] mx-auto max-w-xl bg-amber-400 text-midnight-950 rounded-2xl px-4 py-3 shadow-2xl text-[12px] font-black items-center justify-between gap-2';
                    document.body.appendChild(__banner);
                }
                if (!(currentUser && currentUser.uid)) {
                    __banner.innerHTML = '<span>⚠️ حسابك مش مسجل في المنصة — سجّل حساب حقيقي عشان بياناتك تتحفظ وتظهر للمشرف.</span>' +
                        '<button onclick="ysrRegisterRealAccount()" class="px-3 py-1.5 rounded-xl bg-midnight-950 text-white text-[11px] font-black shrink-0 cursor-pointer">سجّل دلوقتي</button>';
                    __banner.classList.remove('hidden');
                    __banner.classList.add('flex');
                } else {
                    __banner.classList.add('hidden');
                    __banner.classList.remove('flex');
                }
            } catch (e) {}

            setTimeout(function () { try { if (window.ysrRefreshRoomModeration) window.ysrRefreshRoomModeration(); } catch (e) {} }, 2500);

            if (typeof window.initChatIdentitySlots === 'function') {
                window.initChatIdentitySlots(displayName);
            }
            try { ysrApplyTools(YSR_SETTINGS.tools); } catch (e) {}
            if (typeof window.registerCurrentDeviceInCloud === 'function') {
                window.registerCurrentDeviceInCloud(currentUser);
                setTimeout(() => window.registerCurrentDeviceInCloud(currentUser), 2000);
                setTimeout(() => window.registerCurrentDeviceInCloud(currentUser), 5000);
            }
            if (typeof window.refreshDevicesViewUI === 'function') {
                window.refreshDevicesViewUI();
            }
        }

        function logoutUser() {
            try { if (window.ysrActivitySessionEnd) window.ysrActivitySessionEnd(); } catch (e) {}
            try { const w = document.getElementById('floating-wa'); if (w) w.style.display = 'none'; } catch (e) {}
            try {
                var __a = window.__ysrApi;
                if (__a && __a.signOut && __a.auth) Promise.resolve(__a.signOut(__a.auth)).catch(function () {});
            } catch (e) {}
            try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
            currentUser = null;
            try { window.currentUser = null; } catch (e) {}
            restoreDocumentScroll();
            document.body.classList.remove('focus-mode-active', 'monazzam-more-open');
            var wrapper = document.getElementById('internal-platform-wrapper');
            var landing = document.getElementById('external-landing-view');
            if (wrapper) wrapper.classList.add('hidden');
            if (landing) landing.classList.remove('hidden');
            try { closeAuthModal(); } catch (e) {}
            document.title = 'منظم | منصة المذاكرة والامتحانات';
            try { window.scrollTo({ top: 0, behavior: 'auto' }); } catch (e) {}
            showToast('تم تسجيل الخروج بنجاح 👋', '🚪');
        }

        function checkInitialSession(retryCount) {
            var retries = Number(retryCount) || 0;
            const MAX_RETRIES = 7;
            const RETRY_DELAY_MS = 8000;
            function retryRestore() {
                if (retries >= MAX_RETRIES) return;
                setTimeout(function () { try { checkInitialSession(retries + 1); } catch (e) {} }, RETRY_DELAY_MS);
            }
            const raw = localStorage.getItem(SESSION_KEY);
            if (!raw) return;
            let saved = null;
            try { saved = JSON.parse(raw); } catch (e) {}
            if (!saved || !saved.email) { localStorage.removeItem(SESSION_KEY); return; }
            if (!ACCOUNTS_ENABLED) {
                currentUser = saved;
                try { window.currentUser = currentUser; } catch (e) {}
                if (currentUser.name) enterInternalPlatform();
                return;
            }
            var stopped = false;
            var attempts = 0;
            var timer = setInterval(function () {
                attempts++;
                var api = window.__ysrApi;
                if (!api || !api.auth || !api.onAuthStateChanged || !api.get || !api.ref) {
                    /* نستنى لحد دقيقة، وبعدها نعيد المحاولة بحد أقصى */
                    if (attempts >= 240) { clearInterval(timer); retryRestore(); }
                    return;
                }
                clearInterval(timer);
                var stopAuth = function () { stopped = true; try { if (typeof unsubscribe === 'function') unsubscribe(); } catch (e) {} };
                var unsubscribe = null;
                try {
                    unsubscribe = api.onAuthStateChanged(api.auth, async function (authUser) {
                        if (stopped) return;
                        stopAuth();
                        if (currentUser && currentUser.uid) return;
                        /* حالة null ممكن تكون مؤقتة: نعيد المحاولة من غير مسح الجلسة */
                        if (!authUser || !authUser.uid) { retryRestore(); return; }
                        if (String(saved.email || '').trim().toLowerCase() !== String(authUser.email || '').trim().toLowerCase()) { localStorage.removeItem(SESSION_KEY); return; }
                        try {
                            const snap = await api.get(api.ref(api.db, 'users/' + authUser.uid));
                            const record = snap && snap.exists && snap.exists() ? snap.val() : null;
                            if (!record) { localStorage.removeItem(SESSION_KEY); return; }
                            if (record.status === 'pending') {
                                localStorage.removeItem(SESSION_KEY);
                                currentUser = null;
                                try { window.currentUser = null; } catch (e) {}
                                acctShowPending();
                                return;
                            }
                            if (record.status !== 'approved') { localStorage.removeItem(SESSION_KEY); return; }
                            currentUser = {
                                name: record.name || authUser.email || saved.name || 'طالب',
                                email: record.email || authUser.email || saved.email,
                                grade: record.grade || 'الصف الثالث الثانوي',
                                year: saved.year || '2026 / 2027',
                                uid: authUser.uid,
                                createdAt: record.createdAt || saved.createdAt || Date.now()
                            };
                            try { window.currentUser = currentUser; } catch (e) {}
                            try { if (typeof window.__ysrSetDeviceId === 'function') window.__ysrSetDeviceId(authUser.uid); } catch (e) {}
                            enterInternalPlatform();
                        } catch (e) {
                            /* مشكلة نت مؤقتة: نسيب الجلسة زي ما هي ونحاول تاني بحد أقصى */
                            retryRestore();
                        }
                    });
                } catch (e) { /* فشل تسجيل مستمع الجلسة: نسيب الجلسة ونحاول تاني بحد أقصى */
                    retryRestore();
                }
            }, 250);
        }

        // =====================================================================
        // تخزين الملفات الكبيرة (فيديو + PDF) في IndexedDB لدعم الأحجام الكبيرة
        // =====================================================================
        const IDB_NAME = 'YousryAcademyLargeMediaDB';
        const IDB_STORE = 'media_blobs';

        function openMediaDB() {
            return new Promise((resolve, reject) => {
                const req = indexedDB.open(IDB_NAME, 1);
                req.onupgradeneeded = (e) => {
                    const db = e.target.result;
                    if (!db.objectStoreNames.contains(IDB_STORE)) {
                        db.createObjectStore(IDB_STORE);
                    }
                };
                req.onsuccess = () => resolve(req.result);
                req.onerror = () => reject(req.error);
            });
        }

        // المخزن المنفصل: R2 الأول (لو متظبط)، وبعده فايربيس ستوريج، وبعدها الملف يفضل على الجهاز
        async function ysrR2Put(file, key, onProgress) {
            try {
                var api = window.__ysrApi;
                if (!api || !api.auth || !api.auth.currentUser) return '';
                var idToken = await api.auth.currentUser.getIdToken();
                var r = await fetch('/api/media', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'put', key: key, contentType: file.type || 'application/octet-stream', idToken: idToken })
                });
                var j = await r.json().catch(function () { return {}; });
                if (!j || !j.ok || !j.url) return '';
                await new Promise(function (resolve, reject) {
                    var xhr = new XMLHttpRequest();
                    xhr.open('PUT', j.url);
                    xhr.setRequestHeader('Content-Type', file.type || 'application/octet-stream');
                    xhr.upload.onprogress = function (e) {
                        try { if (onProgress && e.lengthComputable && e.total) onProgress(Math.round(e.loaded * 100 / e.total)); } catch (x) {}
                    };
                    xhr.onload = function () {
                        if (xhr.status >= 200 && xhr.status < 300) resolve();
                        else reject(new Error('R2 ' + xhr.status));
                    };
                    xhr.onerror = function () { reject(new Error('R2 net')); };
                    xhr.send(file);
                });
                return 'r2:' + key;
            } catch (e) {
                try { window.ysrLogError('upload', (e && e.message) || 'فشل الرفع على المخزن'); } catch (x) {}
                return '';
            }
        }
        // لينك تشغيل مؤقت (ساعة) — بيتولد على السيرفر بعد ما يتأكد من الحساب
        async function ysrR2Url(key) {
            try {
                var api = window.__ysrApi;
                if (!api || !api.auth || !api.auth.currentUser) return '';
                var idToken = await api.auth.currentUser.getIdToken();
                var r = await fetch('/api/media', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ action: 'get', key: key, idToken: idToken })
                });
                var j = await r.json().catch(function () { return {}; });
                return (j && j.ok && j.url) ? String(j.url) : '';
            } catch (e) { return ''; }
        }
        async function ysrUploadToStore(file, path, onProgress) {
            var r2 = await ysrR2Put(file, path, onProgress);
            if (r2) return r2;
            try {
                var api = window.__ysrApi;
                if (!api || typeof api.storageUpload !== 'function') return '';
                return String(await api.storageUpload(file, path, onProgress) || '');
            } catch (e) {
                try { window.ysrLogError('upload', (e && e.message) || 'فشل رفع الملف للمخزن'); } catch (x) {}
                return '';
            }
        }

        async function saveLargeMediaBlob(key, fileOrBlob) {
            const db = await openMediaDB();
            return new Promise((resolve, reject) => {
                const tx = db.transaction(IDB_STORE, 'readwrite');
                tx.objectStore(IDB_STORE).put(fileOrBlob, key);
                tx.oncomplete = () => resolve(key);
                tx.onerror = () => reject(tx.error);
            });
        }

        async function getLargeMediaBlobUrl(key) {
            if (!key) return null;
            const db = await openMediaDB();
            return new Promise((resolve) => {
                const tx = db.transaction(IDB_STORE, 'readonly');
                const req = tx.objectStore(IDB_STORE).get(key);
                req.onsuccess = () => {
                    if (req.result) resolve(URL.createObjectURL(req.result));
                    else resolve(null);
                };
                req.onerror = () => resolve(null);
            });
        }

        function formatBytesSize(bytes) {
            if (!bytes) return '';
            if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
            if (bytes < 1024 * 1024 * 1024) return (bytes / (1024 * 1024)).toFixed(1) + ' MB';
            return (bytes / (1024 * 1024 * 1024)).toFixed(2) + ' GB';
        }

        // =====================================================================
        // حالة التطبيق الدراسية والكورسات المتقدمة
        // =====================================================================
        window.__ysrCourseLoadState = window.__ysrCourseLoadState || { status: 'loading' };
        window.__ysrActivityCloud = window.__ysrActivityCloud || { status: 'loading', sessions: null };
        let appState = {
            xp: 0,
            schedule: {
                'الأحد': [{ id: 1, title: 'مراجعة لغة عربية + نحو', time: '4:00 م' }],
                'الاثنين': [{ id: 2, title: 'حصة فيزياء + حل كتاب الامتحان', time: '5:00 م' }],
                'الثلاثاء': [],
                'الأربعاء': [{ id: 3, title: 'مراجعة كيمياء عضوية', time: '6:00 م' }],
                'الخميس': [],
                'الجمعة': [{ id: 4, title: 'امتحان شامل أسبوعي', time: '2:00 م' }],
                'السبت': []
            },
            lessons: [
                { id: 101, title: 'مراجعة الفصل الأول كهربية', subject: 'فيزياء', type: 'new', done: false },
                { id: 102, title: 'حل تدريبات الوحدة الأولى نحو', subject: 'عربي', type: 'backlog', done: false }
            ],
            scratchpad: '',
            exams: [],
            pomodoro: { sessionsToday: 0, minutesToday: 0 },
            tasbeeh: { session: 0, total: 0, zekr: 'سبحان الله وبحمده، سبحان الله العظيم' },
            weeklyActivity: {
                currentWeek: [20, 45, 35, 70, 55, 85, 60],
                lastWeek: [15, 30, 40, 50, 45, 60, 50]
            },
            savedVideos: [],
            studentNotes: {},
            watchProgress: {}, // { lessonId: { percentWatched: 0..100, secondsWatched: 0, quizScore: null, completed: false } }
            courses: [
                {
                    id: 1,
                    title: 'كورس الامتحان التأسيسي والباب الأول',
                    instructor: 'منظم',
                    priceType: 'free',
                    priceAmount: 0,
                    desc: 'تأسيس شامل + محاضرات مشروحة + ملازم PDF + كويزات إلكترونية',
                    coverImage: '',
                    dripEnabled: true,
                    passScore: 70,
                    publishAt: 0,
                    lessons: [
                        {
                            id: 'les_demo_1',
                            weekLabel: 'الأسبوع الأول',
                            title: 'المحاضرة الأولى: مقدمة وتأسيس شامل',
                            videoSourceType: 'youtube',
                            youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                            videoBlobKey: '',
                            pdfName: 'ملزمة_المحاضرة_الأولى.pdf',
                            pdfSize: '4.2 MB',
                            pdfBlobKey: '',
                            quiz: {
                                durationMins: 5,
                                questions: [
                                    {
                                        q: 'ما هي الوحدة الأساسية لقياس شدة التيار الكهربي في النظام الدولي؟',
                                        options: ['الأمبير (Ampere)', 'الفولت (Volt)', 'الأوم (Ohm)', 'الكولوم (Coulomb)'],
                                        correctIndex: 0,
                                        explanation: 'الأمبير هو وحدة قياس شدة التيار الكهربي ويكافئ كولوم / ثانية.'
                                    },
                                    {
                                        q: 'تزداد المقاومة النوعية لموصل معدني بزيادة درجة حرارته.',
                                        options: ['صح', 'خطأ'],
                                        correctIndex: 0,
                                        explanation: 'بزيادة درجة الحرارة تزداد سعة اهتزاز جزيئات الموصل فيزداد معدل التصادمات وتزداد المقاومة النوعية.'
                                    }
                                ]
                            }
                        },
                        {
                            id: 'les_demo_2',
                            weekLabel: 'الأسبوع الثاني',
                            title: 'المحاضرة الثانية: تطبيقات متقدمة وحل واجب',
                            videoSourceType: 'youtube',
                            youtubeUrl: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
                            videoBlobKey: '',
                            pdfName: 'واجب_المحاضرة_الثانية.pdf',
                            pdfSize: '6.8 MB',
                            pdfBlobKey: '',
                            quiz: {
                                durationMins: 5,
                                questions: [
                                    {
                                        q: 'إذا زاد طول سلك للضعف وقلت مساحة مقطعه للنصف فإن مقاومته:',
                                        options: ['تزداد إلى أربعة أمثالها', 'تظل ثابتة', 'تقل للنصف', 'تزداد للضعف'],
                                        correctIndex: 0,
                                        explanation: 'من العلاقة R = ρe * L / A، بزيادة L للضعف ونقص A للنصف تزداد R بمقدار 4 أمثال.'
                                    }
                                ]
                            }
                        }
                    ]
                }
            ]
        };

        function loadState() {
            try {
                const saved = localStorage.getItem(STORAGE_KEY);
                if (saved) {
                    const parsed = JSON.parse(saved);
                    appState = { ...appState, ...parsed };
                    try {
                        if (window.ysrTomb) {
                            ['notes', 'tasks', 'lessons'].forEach(function (k) {
                                if (Array.isArray(appState[k])) {
                                    var kind = (k === 'notes') ? 'n' : k;
                                    appState[k] = appState[k].filter(function (it) {
                                        return !(it && it.id !== undefined && window.ysrTomb.has(kind, it.id));
                                    });
                                }
                            });
                        }
                    } catch (e) {}
                }
            } catch (e) {}
        }

        // ===== تقدم الفيديو لكل حساب (RTDB) =====
        var ysrProgTimer = null;
        function ysrProgressUid() {
            try { return (typeof currentUser !== 'undefined' && currentUser && currentUser.uid) ? currentUser.uid : null; } catch (e) { return null; }
        }
        var ysrProgLastPush = 0;
        function ysrProgPushNow() {
            var uid = ysrProgressUid();
            var api = window.__ysrApi;
            if (!uid || !api || !appState || !appState.watchProgress) return;
            try { api.update(api.ref(api.db, 'users/' + uid + '/progress'), appState.watchProgress); } catch (e) {}
            // نخزّن محليًا ونرفع تليمتري الجهاز (سجل المشاهدة/الدقايق) عشان الأدمن يشوفه صح
            try { localStorage.setItem(STORAGE_KEY, JSON.stringify(appState)); } catch (e) {}
        }
        function ysrPushProgressSoon() {
            var now = Date.now();
            // أثناء التشغيل المستمر: دفع كل 20 ثانية على الأقل
            if (now - ysrProgLastPush >= 20000) { ysrProgLastPush = now; ysrProgPushNow(); }
            if (ysrProgTimer) clearTimeout(ysrProgTimer);
            ysrProgTimer = setTimeout(function () { ysrProgLastPush = Date.now(); ysrProgPushNow(); }, 4000);
        }
        window.ysrPushProgressSoon = ysrPushProgressSoon;
        window.ysrLoadProgress = async function () {
            var uid = ysrProgressUid();
            var api = window.__ysrApi;
            if (!uid || !api) return;
            try {
                var snap = await api.get(api.ref(api.db, 'users/' + uid + '/progress'));
                if (!snap || !snap.exists || !snap.exists()) return;
                var cloud = snap.val() || {};
                if (!appState.watchProgress) appState.watchProgress = {};
                Object.keys(cloud).forEach(function (lid) {
                    var c = cloud[lid] || {};
                    var l = appState.watchProgress[lid] || {};
                    appState.watchProgress[lid] = {
                        percentWatched: Math.max(l.percentWatched || 0, c.percentWatched || 0),
                        secondsWatched: Math.max(l.secondsWatched || 0, c.secondsWatched || 0),
                        quizScore: (l.quizScore !== undefined && l.quizScore !== null) ? l.quizScore : (c.quizScore !== undefined ? c.quizScore : null),
                        completed: !!(l.completed || c.completed)
                    };
                });
                saveState();
                if (typeof renderAll === 'function') renderAll();
                if (typeof renderCourses === 'function') renderCourses();
            } catch (e) {}
        };

        function saveState() {
            try {
                localStorage.setItem(STORAGE_KEY, JSON.stringify(appState));
            } catch (e) {}
            if (typeof window.syncMyPresenceToCloud === 'function') {
                window.syncMyPresenceToCloud();
            }
            if (typeof window.ysrPushContentSnapshot === 'function') {
                try { window.ysrPushContentSnapshot(); } catch (e) {}
            }
        }

        function addXP(points) {
            appState.xp = (appState.xp || 0) + points;
            const todayIdx = new Date().getDay();
            if (appState.weeklyActivity && appState.weeklyActivity.currentWeek) {
                appState.weeklyActivity.currentWeek[todayIdx] = Math.min(100, (appState.weeklyActivity.currentWeek[todayIdx] || 0) + Math.ceil(points / 2));
            }
            if (typeof window.ysrTouchStreak === 'function') { try { window.ysrTouchStreak(); } catch (e) {} }
            saveState();
            renderXPHeader();
            renderLearningActivityChart();
        }

        function renderXPHeader() {
            const xp = appState.xp || 0;
            const xpEl = document.getElementById('user-xp-label');
            const rankEl = document.getElementById('user-rank-label');
            if (xpEl) xpEl.textContent = `${xp} نقطة XP`;

            let lv = { no: 1, name: 'طالب طموح 🌱', pct: 0, toNext: 50, next: { min: 50 } };
            if (typeof window.ysrLevelOf === 'function') { try { lv = window.ysrLevelOf(xp); } catch (e) {} }
            if (rankEl) rankEl.textContent = 'مستوى ' + lv.no + ' • ' + lv.name;

            const bar = document.getElementById('user-xp-bar');
            if (bar) bar.style.width = Math.max(4, Math.min(100, lv.pct || 0)) + '%';
            const nx = document.getElementById('user-xp-next');
            if (nx) nx.textContent = lv.next ? ('باقي ' + lv.toNext + ' نقطة للمستوى ' + (lv.no + 1)) : 'وصلت لأعلى مستوى 👑';

            if (typeof window.ysrRenderStreak === 'function') { try { window.ysrRenderStreak(); } catch (e) {} }
        }

        // الرسم البياني التفاعلي للنشاط التعليمي الأسبوعي
        // سجل النشاط الحقيقي: دقايق المذاكرة لكل يوم (محلي)
        window.ysrActivityLog = (function () {
            var KEY = 'ysr_activity_log_v1';
            function read() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
            function dayKey(d) { var x = d || new Date(); return x.getFullYear() + '-' + ('0'+(x.getMonth()+1)).slice(-2) + '-' + ('0'+x.getDate()).slice(-2); }
            function add(minutes) {
                var log = read(), k = dayKey();
                log[k] = Math.max(0, (Number(log[k]) || 0) + (Number(minutes) || 0));
                var keys = Object.keys(log).sort();
                while (keys.length > 60) { delete log[keys.shift()]; }
                try { localStorage.setItem(KEY, JSON.stringify(log)); } catch (e) {}
                return log[k];
            }
            return { read: read, add: add, dayKey: dayKey };
        })();

        window.ysrWeeklyActivityDays = function (offsetDays) {
            var localLog = (window.ysrActivityLog ? window.ysrActivityLog.read() : {});
            var cloudState = window.__ysrActivityCloud || {};
            var cloudTotals = {};
            var sessions = Array.isArray(cloudState.sessions) ? cloudState.sessions : [];
            if (cloudState.status === 'ready') {
                sessions.forEach(function (session) {
                    if (!session || !Number(session.at)) return;
                    var date = new Date(Number(session.at));
                    var key = window.ysrActivityLog.dayKey(date);
                    cloudTotals[key] = (cloudTotals[key] || 0) + Math.max(0, Number(session.minutes) || 0);
                });
            }
            var out = [0, 0, 0, 0, 0, 0, 0];
            var today = new Date();
            var offset = Math.max(0, Number(offsetDays) || 0);
            for (var i = 0; i < 7; i++) {
                var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() - i - offset);
                var idx = (d.getDay() + 1) % 7; // 0=السبت .. 6=الجمعة
                var k = window.ysrActivityLog.dayKey(d);
                var localMinutes = Math.max(0, Number(localLog[k]) || 0);
                var cloudMinutes = Math.max(0, Number(cloudTotals[k]) || 0);
                // Local history is a fallback, not an amount to add twice to cloud history.
                out[idx] = Math.round(Math.max(localMinutes, cloudMinutes));
            }
            return out;
        };
        window.ysrWeeklyReal = function () { return window.ysrWeeklyActivityDays(0); };
        window.ysrWeeklyPrevious = function () { return window.ysrWeeklyActivityDays(7); };

        function renderLearningActivityChart() {
            const svg = document.getElementById('learning-activity-svg');
            if (!svg) return;

            const days = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
            const real = (typeof window.ysrWeeklyReal === 'function') ? window.ysrWeeklyReal() : [0,0,0,0,0,0,0];
            const realMax = Math.max.apply(null, real.concat([60]));
            const cur = real.map(v => Math.round((v / realMax) * 100));
            const prev = (typeof window.ysrWeeklyPrevious === 'function') ? window.ysrWeeklyPrevious() : [0,0,0,0,0,0,0];
            const totalMin = real.reduce((a, b) => a + b, 0);
            const hintEl = document.getElementById('learning-activity-hint');
            if (hintEl) {
                const activityState = window.__ysrActivityCloud || { status: 'loading' };
                if (activityState.status === 'error') {
                    hintEl.textContent = totalMin > 0
                        ? 'تعذر تحميل سجل السحابة، ونعرض النشاط المحفوظ على هذا الجهاز.'
                        : 'تعذر تحميل سجل النشاط من السحابة، ولا توجد بيانات محفوظة على هذا الجهاز للأيام دي.';
                } else if (activityState.status === 'loading') {
                    hintEl.textContent = totalMin > 0
                        ? 'جاري تحميل السجل، ونعرض مؤقتًا النشاط المحفوظ على هذا الجهاز.'
                        : 'جاري تحميل سجل النشاط التعليمي...';
                } else if (totalMin > 0) {
                    hintEl.textContent = 'إجمالي الأسبوع: ' + totalMin + ' دقيقة مذاكرة — أعلى يوم: ' + Math.max.apply(null, real) + ' دقيقة';
                } else {
                    hintEl.textContent = 'لسه مفيش نشاط مذاكرة مسجّل خلال الأسبوعين دول.';
                }
            }

            const w = 700, h = 140, padX = 45, padY = 18;
            const plotW = w - padX * 2;
            const plotH = h - padY * 2;

            let gridLines = '';
            [0, 25, 50, 75, 100].forEach(val => {
                const y = padY + plotH - (val / 100) * plotH;
                gridLines += `<line x1="${padX}" y1="${y}" x2="${w - padX}" y2="${y}" stroke="currentColor" stroke-opacity="0.1" stroke-dasharray="4 4"/>`;
                gridLines += `<text x="${padX - 8}" y="${y + 4}" text-anchor="end" font-size="10" fill="#94a3b8" font-weight="bold">${val}</text>`;
            });

            const getCoords = (arr) => arr.map((v, i) => {
                const x = padX + (i / (days.length - 1)) * plotW;
                const y = padY + plotH - (Math.min(100, Math.max(0, v)) / 100) * plotH;
                return { x, y, v };
            });

            const curPts = getCoords(cur);
            const prevPts = getCoords(prev);

            const curPath = curPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
            const prevPath = prevPts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');

            const labels = days.map((d, i) => {
                const x = padX + (i / (days.length - 1)) * plotW;
                return `<text x="${x}" y="${h + 12}" text-anchor="middle" font-size="11" fill="#94a3b8" font-weight="bold">${d}</text>`;
            }).join('');

            const prevDots = prevPts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#f43f5e"/>`).join('');
            const curDots = curPts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="5" fill="var(--mn-accent)" stroke="#fff" stroke-width="1.5"/>`).join('');

            svg.innerHTML = `
                ${gridLines}
                <path d="${prevPath}" fill="none" stroke="#f43f5e" stroke-width="2.5" stroke-dasharray="5 4"/>
                <path d="${curPath}" fill="none" stroke="var(--mn-accent)" stroke-width="3.5" stroke-linecap="round"/>
                ${prevDots}
                ${curDots}
                ${labels}
            `;
        }

        // =====================================================================
        // إدارة الكورسات المتطورة (صور + فيديو كبير / يوتيوب مخفي + PDF + امتحانات + جدولة)
        // =====================================================================
        let courseFilterMode = 'all';
        let activeCourseId = null;
        let activeLessonId = null;
        let activeQuizContext = null;
        let quizTimerInterval = null;
        let quizRemainingSecs = 0;
        let lessonBuilderCounter = 0;

        function setCourseFilter(mode) {
            courseFilterMode = mode;
            document.getElementById('filter-courses-all').className = mode === 'all'
                ? 'px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-black cursor-pointer'
                : 'px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-midnight-850 text-xs font-extrabold cursor-pointer';
            document.getElementById('filter-courses-saved').className = mode === 'saved'
                ? 'px-3.5 py-2 rounded-xl bg-brand-600 text-white text-xs font-black cursor-pointer'
                : 'px-3.5 py-2 rounded-xl bg-slate-100 dark:bg-midnight-850 text-xs font-extrabold cursor-pointer';
            renderCourses();
        }

        function toggleAddCourseModal() {
            if (!false) {
                showToast('إضافة الكورسات مخصصة للمشرفين المعتمدين فقط 🔒', '⚠️');
                return;
            }
            const panel = document.getElementById('add-course-panel');
            if (!panel) return;
            panel.classList.toggle('hidden');
            if (!panel.classList.contains('hidden')) {
                const list = document.getElementById('course-lessons-builder-list');
                if (list && list.children.length === 0) {
                    addLessonBuilderRow();
                }
            }
        }

        function toggleNewCoursePrice() {
            const val = document.getElementById('c-price-type').value;
            document.getElementById('c-price-box').classList.toggle('hidden', val !== 'paid');
        }

        function toggleSchedulePublishInput() {
            const val = document.getElementById('c-publish-mode').value;
            document.getElementById('c-publish-time').classList.toggle('hidden', val !== 'scheduled');
        }

        function addLessonBuilderRow() {
            lessonBuilderCounter++;
            const idx = lessonBuilderCounter;
            const list = document.getElementById('course-lessons-builder-list');
            const row = document.createElement('div');
            row.className = 'lesson-builder-item p-4 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-3';
            row.dataset.idx = idx;
            row.innerHTML = `
                <div class="flex items-center justify-between">
                    <span class="text-xs font-black text-brand-500">📌 درس / محاضرة #${idx}</span>
                    <button type="button" onclick="this.closest('.lesson-builder-item').remove()" class="text-rose-500 text-xs font-black cursor-pointer">✕ حذف الدرس</button>
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
                    <input type="text" class="lb-week sm:col-span-4 px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-bold" placeholder="الأسبوع / الوحدة (مثال: الأسبوع الأول)" value="الأسبوع ${idx}">
                    <input type="text" required class="lb-title sm:col-span-8 px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-bold" placeholder="عنوان المحاضرة (مثال: المحاضرة الأولى - الباب الأول) *">
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
                    <select onchange="toggleBuilderVideoSource(this)" class="lb-vid-type sm:col-span-3 px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-black">
                        <option value="upload">🎬 رفع فيديو كبير من الجهاز</option>
                        <option value="youtube">▶️ رابط يوتيوب مخفي (Unlisted)</option>
                    </select>
                    <div class="lb-vid-upload-box sm:col-span-5">
                        <input type="file" accept="video/*" class="lb-vid-file w-full text-[11px] font-bold">
                    </div>
                    <div class="lb-vid-yt-box hidden sm:col-span-5">
                        <input type="url" dir="ltr" class="lb-vid-yt w-full px-3 py-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 text-xs font-bold text-left" placeholder="https://www.youtube.com/watch?v=...">
                    </div>
                    <div class="sm:col-span-4">
                        <label class="block text-[10px] font-black text-amber-500 mb-0.5">📕 إرفاق ملزمة PDF (أي حجم):</label>
                        <input type="file" accept=".pdf,application/pdf" class="lb-pdf-file w-full text-[11px] font-bold">
                    </div>
                </div>
                <!-- منشئ الامتحان الإلكتروني السريع للدرس -->
                <div class="p-3 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 space-y-2">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-black text-amber-500">📝 امتحان الدرس الإلكتروني (MCQ / صح وخطأ)</span>
                        <div class="flex items-center gap-2">
                            <span class="text-[11px] font-bold">المدة (دقائق):</span>
                            <input type="number" class="lb-quiz-mins w-14 px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-midnight-800 text-center text-xs font-black" value="10" min="1">
                            <button type="button" onclick="addQuizQuestionToBuilder(this)" class="px-2.5 py-1 rounded-lg bg-amber-500 text-midnight-950 text-[11px] font-black cursor-pointer">+ سؤال</button>
                        </div>
                    </div>
                    <div class="lb-questions-list space-y-2"></div>
                </div>
            `;
            list.appendChild(row);
        }

        function toggleBuilderVideoSource(selectEl) {
            const parent = selectEl.closest('.lesson-builder-item');
            const isYt = selectEl.value === 'youtube';
            parent.querySelector('.lb-vid-upload-box').classList.toggle('hidden', isYt);
            parent.querySelector('.lb-vid-yt-box').classList.toggle('hidden', !isYt);
        }

        function addQuizQuestionToBuilder(btn) {
            const container = btn.closest('.lesson-builder-item').querySelector('.lb-questions-list');
            const qBox = document.createElement('div');
            qBox.className = 'q-builder-card p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-2 text-xs';
            qBox.innerHTML = `
                <div class="flex items-center justify-between gap-2">
                    <input type="text" required class="qb-text flex-1 px-2.5 py-1.5 rounded-lg bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 font-bold" placeholder="اكتب نص السؤال (أو معادلة مثل H2SO4 + NaOH)...">
                    <button type="button" onclick="this.closest('.q-builder-card').remove()" class="text-rose-500 font-black cursor-pointer">✕</button>
                </div>
                <div class="grid grid-cols-2 sm:grid-cols-4 gap-1.5">
                    <input type="text" required class="qb-opt-0 px-2 py-1 rounded-lg bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700" placeholder="اختيار 1 (أ)">
                    <input type="text" required class="qb-opt-1 px-2 py-1 rounded-lg bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700" placeholder="اختيار 2 (ب)">
                    <input type="text" class="qb-opt-2 px-2 py-1 rounded-lg bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700" placeholder="اختيار 3 (اختياري)">
                    <input type="text" class="qb-opt-3 px-2 py-1 rounded-lg bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700" placeholder="اختيار 4 (اختياري)">
                </div>
                <div class="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <select class="qb-correct sm:col-span-4 px-2 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 font-black">
                        <option value="0">الإجابة الصحيحة: الاختيار 1</option>
                        <option value="1">الإجابة الصحيحة: الاختيار 2</option>
                        <option value="2">الإجابة الصحيحة: الاختيار 3</option>
                        <option value="3">الإجابة الصحيحة: الاختيار 4</option>
                    </select>
                    <input type="text" class="qb-explain sm:col-span-8 px-2.5 py-1 rounded-lg bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700" placeholder="تفسير الإجابة الصحيحة (يظهر للطالب بعد التسليم)...">
                </div>
            `;
            container.appendChild(qBox);
        }

        function compressCourseCover(file) {
            return new Promise((resolve) => {
                const reader = new FileReader();
                reader.onload = (e) => {
                    const img = new Image();
                    img.onload = () => {
                        const canvas = document.createElement('canvas');
                        const maxW = 800;
                        const scale = img.width > maxW ? maxW / img.width : 1;
                        canvas.width = img.width * scale;
                        canvas.height = img.height * scale;
                        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
                        resolve(canvas.toDataURL('image/jpeg', 0.8));
                    };
                    img.onerror = () => resolve('');
                    img.src = e.target.result;
                };
                reader.onerror = () => resolve('');
                reader.readAsDataURL(file);
            });
        }

        async function publishFullCourse(e) {
            e.preventDefault();
            if (!false) return;

            showToast('جاري تجهيز الملفات والفيديوهات ونشر الكورس... ⏳', '⏳');

            const title = document.getElementById('c-title').value.trim();
            const instructor = document.getElementById('c-instructor').value.trim();
            const priceType = document.getElementById('c-price-type').value;
            const priceAmount = parseFloat(document.getElementById('c-price-amount').value) || 0;
            const desc = document.getElementById('c-desc').value.trim();
            const dripEnabled = document.getElementById('c-drip-enabled').checked;
            const passScore = parseInt(document.getElementById('c-pass-score').value, 10) || 70;
            const pubMode = document.getElementById('c-publish-mode').value;
            const pubTimeStr = document.getElementById('c-publish-time').value;
            const publishAt = (pubMode === 'scheduled' && pubTimeStr) ? new Date(pubTimeStr).getTime() : Date.now();

            let coverImage = '';
            const coverInp = document.getElementById('c-cover-image');
            if (coverInp && coverInp.files && coverInp.files[0]) {
                coverImage = await compressCourseCover(coverInp.files[0]);
            }

            const lessonRows = Array.from(document.querySelectorAll('.lesson-builder-item'));
            const lessons = [];
            const __uploadStamp = 'c' + Date.now();

            for (let i = 0; i < lessonRows.length; i++) {
                const row = lessonRows[i];
                const lesId = 'les_' + Date.now() + '_' + i;
                const weekLabel = row.querySelector('.lb-week').value.trim() || `الأسبوع ${i + 1}`;
                const lesTitle = row.querySelector('.lb-title').value.trim();
                if (!lesTitle) continue;

                const vidType = row.querySelector('.lb-vid-type').value;
                let videoBlobKey = '';
                let videoSize = '';
                let videoUrl = '';
                let youtubeUrl = '';

                if (vidType === 'upload') {
                    const vidFile = row.querySelector('.lb-vid-file').files[0];
                    if (vidFile) {
                        videoSize = formatBytesSize(vidFile.size);
                        const ext = (String(vidFile.name).split('.').pop() || 'mp4').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'mp4';
                        videoUrl = await ysrUploadToStore(vidFile, 'courses/' + __uploadStamp + '/' + lesId + '/video.' + ext, function (pct) {
                            showToast('بنرفع الفيديو للمخزن… ' + pct + '%', '⏳');
                        });
                        if (!videoUrl) {
                            videoBlobKey = `vid_${lesId}`;
                            await saveLargeMediaBlob(videoBlobKey, vidFile);
                        }
                    }
                } else {
                    youtubeUrl = row.querySelector('.lb-vid-yt').value.trim();
                }

                let pdfBlobKey = '';
                let pdfUrl = '';
                let pdfName = '';
                let pdfSize = '';
                const pdfFile = row.querySelector('.lb-pdf-file').files[0];
                if (pdfFile) {
                    pdfName = pdfFile.name;
                    pdfSize = formatBytesSize(pdfFile.size);
                    const pext = (String(pdfFile.name).split('.').pop() || 'pdf').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 5) || 'pdf';
                    pdfUrl = await ysrUploadToStore(pdfFile, 'courses/' + __uploadStamp + '/' + lesId + '/file.' + pext, null);
                    if (!pdfUrl) {
                        pdfBlobKey = `pdf_${lesId}`;
                        await saveLargeMediaBlob(pdfBlobKey, pdfFile);
                    }
                }

                const qCards = Array.from(row.querySelectorAll('.q-builder-card'));
                const questions = qCards.map(qc => {
                    const qText = qc.querySelector('.qb-text').value.trim();
                    const opts = [
                        qc.querySelector('.qb-opt-0').value.trim(),
                        qc.querySelector('.qb-opt-1').value.trim(),
                        qc.querySelector('.qb-opt-2').value.trim(),
                        qc.querySelector('.qb-opt-3').value.trim()
                    ].filter(Boolean);
                    const correctIndex = Math.min(opts.length - 1, parseInt(qc.querySelector('.qb-correct').value, 10) || 0);
                    const explanation = qc.querySelector('.qb-explain').value.trim() || 'إجابة صحيحة وفقاً للشرح.';
                    return { q: qText, options: opts, correctIndex, explanation };
                }).filter(q => q.q && q.options.length >= 2);

                const quizMins = parseInt(row.querySelector('.lb-quiz-mins').value, 10) || 10;

                lessons.push({
                    id: lesId,
                    weekLabel,
                    title: lesTitle,
                    videoSourceType: (videoUrl ? 'storage' : vidType),
                    youtubeUrl,
                    videoUrl,
                    videoBlobKey,
                    videoSize,
                    pdfUrl,
                    pdfName,
                    pdfSize,
                    pdfBlobKey,
                    quiz: questions.length > 0 ? { durationMins: quizMins, questions } : null
                });
            }

            const newCourse = {
                id: Date.now(),
                title,
                instructor,
                priceType,
                priceAmount: priceType === 'paid' ? priceAmount : 0,
                desc,
                coverImage,
                dripEnabled,
                passScore,
                publishAt,
                lessons
            };

            appState.courses.unshift(newCourse);
            saveState();

            if (typeof window.syncCourseMetaToCloud === 'function') {
                window.syncCourseMetaToCloud(newCourse);
            }

            e.target.reset();
            document.getElementById('course-lessons-builder-list').innerHTML = '';
            toggleAddCourseModal();
            renderCourses();

            if (publishAt > Date.now()) {
                const diffMins = Math.ceil((publishAt - Date.now()) / 60000);
                showToast(`تمت جدولة الكورس! فاضل ${formatRemainingTime(publishAt - Date.now())} ويظهر لجميع الطلاب ⏳`, '📅');
            } else {
                showToast('تم نشر الكورس فوراً وأصبح ظاهراً لجميع مستخدمي المنصة 🚀', '🎉');
            }
        }

        function formatRemainingTime(ms) {
            if (ms <= 0) return 'تم النشر الآن';
            const totalSecs = Math.floor(ms / 1000);
            const days = Math.floor(totalSecs / 86400);
            const hours = Math.floor((totalSecs % 86400) / 3600);
            const mins = Math.floor((totalSecs % 3600) / 60);
            const secs = totalSecs % 60;
            if (days > 0) return `${days} يوم و ${hours} ساعة و ${mins} دقيقة`;
            if (hours > 0) return `${hours} ساعة و ${mins} دقيقة`;
            return `${mins} دقيقة و ${secs} ثانية`;
        }

        function getCourseProgressStats(course) {
            const lessons = course.lessons || [];
            if (lessons.length === 0) return { pct: 0, doneCount: 0, total: 0 };
            let doneCount = 0;
            lessons.forEach(les => {
                const prog = (appState.watchProgress && appState.watchProgress[les.id]) || {};
                const quizPassed = !les.quiz || (prog.quizScore !== null && prog.quizScore !== undefined && prog.quizScore >= (course.passScore || 70));
                if (prog.completed && quizPassed) doneCount++;
            });
            return {
                pct: Math.round((doneCount / lessons.length) * 100),
                doneCount,
                total: lessons.length
            };
        }

        function updateCoursesDashboardStats() {
            const allCourses = appState.courses || [];
            let completedCourses = 0;
            let inProgressCourses = 0;
            let totalCompletedLessons = 0;
            let totalAllLessons = 0;

            allCourses.forEach(c => {
                const st = getCourseProgressStats(c);
                totalCompletedLessons += st.doneCount;
                totalAllLessons += st.total;
                if (st.total > 0 && st.pct === 100) {
                    completedCourses++;
                } else {
                    inProgressCourses++;
                }
            });

            const overallPct = totalAllLessons === 0 ? 0 : Math.round((totalCompletedLessons / totalAllLessons) * 100);

            const elComp = document.getElementById('stat-completed-courses');
            const elAct = document.getElementById('stat-active-courses');
            const elSav = document.getElementById('stat-saved-videos');
            const elGaugePct = document.getElementById('completed-courses-gauge-pct');
            const elGaugeCircle = document.getElementById('completed-courses-gauge-circle');
            const elGaugeSub = document.getElementById('completed-courses-gauge-sub');
            const courseLoad = window.__ysrCourseLoadState || { status: 'loading' };
            if (!allCourses.length && courseLoad.status !== 'ready') {
                const unknown = '—';
                if (elComp) elComp.textContent = unknown;
                if (elAct) elAct.textContent = unknown;
                if (elSav) elSav.textContent = (appState.savedVideos || []).length;
                if (elGaugePct) elGaugePct.textContent = unknown;
                if (elGaugeSub) elGaugeSub.textContent = courseLoad.status === 'error' ? 'تعذر تحميل بيانات الكورسات' : 'جاري تحميل بيانات الكورسات...';
                return;
            }

            if (elComp) elComp.textContent = completedCourses;
            if (elAct) elAct.textContent = inProgressCourses;
            if (elSav) elSav.textContent = (appState.savedVideos || []).length;
            if (elGaugePct) elGaugePct.textContent = `${overallPct}%`;
            if (elGaugeSub) elGaugeSub.textContent = `أنهيت ${completedCourses} من ${allCourses.length} كورسات (${totalCompletedLessons}/${totalAllLessons} محاضرة)`;
            if (elGaugeCircle) {
                const circumference = 213.62; // 2 * pi * 34
                elGaugeCircle.style.strokeDashoffset = circumference * (1 - overallPct / 100);
            }
        }

        function renderCourses() {
            updateCoursesDashboardStats();
            const grid = document.getElementById('courses-grid');
            if (!grid) return;

            const adminFlag = false;
            const now = Date.now();

            let list = appState.courses || [];
            if (!adminFlag) {
                list = list.filter(c => !c.publishAt || c.publishAt <= now);
            }
            if (courseFilterMode === 'saved') {
                const savedIds = new Set((appState.savedVideos || []).map(s => s.courseId));
                list = list.filter(c => savedIds.has(c.id));
            }

            if (list.length === 0) {
                const loadState = window.__ysrCourseLoadState || { status: 'loading' };
                if (loadState.status === 'loading') {
                    grid.innerHTML = '<div class="col-span-full rounded-3xl border border-slate-200 dark:border-slate-800 p-6 text-center text-slate-400">جاري تحميل الكورسات والمحاضرات...</div>';
                } else if (loadState.status === 'error') {
                    grid.innerHTML = '<div class="col-span-full rounded-3xl border border-rose-500/30 bg-rose-500/5 p-6 text-center"><p class="font-black text-rose-500">تعذر تحميل الكورسات والمحاضرات</p><p class="mt-2 text-xs text-slate-500">اتأكد من الاتصال وحاول تاني. لم نعرض الصفحة كأن مفيش بيانات.</p><button type="button" class="mt-4 rounded-xl bg-brand-600 px-4 py-2 text-white font-black" onclick="window.ysrRetryCoursesCloud ? window.ysrRetryCoursesCloud() : location.reload()">إعادة المحاولة</button></div>';
                } else {
                    grid.innerHTML = `<div class="col-span-full bg-white dark:bg-midnight-900 rounded-3xl border border-slate-200 dark:border-slate-800 text-slate-400">${(window.ysrEmptyHTML ? window.ysrEmptyHTML('🎓', 'مفيش كورسات في القسم ده لسه', 'أول ما يتضاف كورس هنا هتلاقيه في المكان ده.') : 'لا توجد كورسات متاحة حالياً 🎓')}</div>`;
                }
                return;
            }

            grid.innerHTML = list.map(c => {
                const isPaid = c.priceType === 'paid';
                const stats = getCourseProgressStats(c);
                const isScheduled = c.publishAt && c.publishAt > now;
                const remText = isScheduled ? formatRemainingTime(c.publishAt - now) : 'منشور ومتاح للجميع ✅';

                return `
                    <div class="bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-800 rounded-3xl overflow-hidden shadow-xl flex flex-col justify-between group hover:-translate-y-1 transition-all">
                        <div>
                            <!-- صورة الكورس العلوية -->
                            <div class="relative h-44 bg-gradient-to-br from-brand-700 via-brand-900 to-midnight-950 overflow-hidden flex items-center justify-center">
                                ${c.coverImage
                                    ? `<img src="${c.coverImage}" class="w-full h-full object-cover group-hover:scale-105 transition duration-500">`
                                    : `<div class="text-center p-4 text-white">
                                        <span class="text-4xl block mb-1">🎓</span>
                                        <span class="font-en font-black text-xs tracking-widest opacity-80">MONAZZAM</span>
                                       </div>`
                                }
                                <span class="absolute top-3 right-3 px-3 py-1 rounded-xl text-xs font-black shadow-lg ${isPaid ? 'bg-amber-400 text-midnight-950' : 'bg-rose-500 text-white'}">
                                    ${isPaid ? `${c.priceAmount} جنيه` : 'كورس مجاني'}
                                </span>
                                ${adminFlag ? `
                                    <button onclick="deleteCourse(${c.id})" title="حذف الكورس" class="absolute top-3 left-3 w-8 h-8 rounded-full bg-black/60 hover:bg-rose-600 text-white text-xs font-black flex items-center justify-center cursor-pointer">🗑️</button>
                                ` : ''}
                            </div>

                            <div class="p-5 space-y-3">
                                <div class="flex items-center justify-between text-[11px] font-bold text-slate-400">
                                    <span>👨‍🏫 ${escapeHTML(c.instructor || 'منظم')}</span>
                                    <span>📚 ${(c.lessons || []).length} محاضرات</span>
                                </div>

                                <h3 class="text-base sm:text-lg font-black leading-snug">${escapeHTML(c.title)}</h3>
                                <p class="text-xs text-slate-500 dark:text-slate-400 line-clamp-2 leading-relaxed">${escapeHTML(c.desc || 'شرح تفصيلي + ملازم PDF + امتحانات إلكترونية')}</p>

                                <!-- حالة النشر والعد التنازلي للمشرف -->
                                <div data-course-status class="p-2.5 rounded-xl ${isScheduled ? 'bg-amber-500/15 text-amber-500 border border-amber-500/30' : 'bg-emerald-500/10 text-emerald-500'} text-[11px] font-black flex items-center justify-between">
                                    <span data-course-status-label>${isScheduled ? '⏳ متبقي على النشر:' : '🌐 حالة النشر:'}</span>
                                    <span data-course-publish-at="${isScheduled ? c.publishAt : ''}">${remText}</span>
                                </div>

                                <!-- شريط التقدم المصغر -->
                                <div class="space-y-1">
                                    <div class="flex justify-between text-[11px] font-black">
                                        <span class="text-slate-400">تقدمك في الكورس</span>
                                        <span class="text-brand-500">${stats.pct}%</span>
                                    </div>
                                    <div class="w-full h-2 rounded-full bg-slate-100 dark:bg-midnight-800 overflow-hidden">
                                        <div class="h-full bg-brand-500 transition-all" style="width: ${stats.pct}%"></div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <div class="p-5 pt-0">
                            <button onclick="openCourseDetailView(${c.id})" class="w-full py-3 rounded-2xl border-2 border-brand-600 bg-brand-600 hover:bg-brand-500 text-white text-xs sm:text-sm font-black shadow-lg transition cursor-pointer">
                                ${(isPaid && !adminFlag && window.isCourseUnlocked && !window.isCourseUnlocked(c)) ? '🔑 اشترك بالكود' : 'الدخول للكورس 🚀'}
                            </button>
                        </div>
                    </div>
                `;
            }).join('');
            if ((window.__ysrCourseLoadState || {}).status === 'error') {
                grid.insertAdjacentHTML('afterbegin', '<div class="col-span-full rounded-xl border border-amber-500/30 bg-amber-500/5 p-3 text-xs text-amber-600">تعذر تحديث القائمة من السحابة. بنعرض البيانات المحفوظة على هذا الجهاز.</div>');
            }
        }

        function deleteCourse(courseId) {
            if (!false) return;
            appState.courses = appState.courses.filter(c => c.id !== courseId);
            saveState();
            renderCourses();
            showToast('تم حذف الكورس بنجاح', '🗑️');
        }

        // فتح صفحة الكورس الداخلية الفخمة (تفاصيل الكورس + الدروس + الأكورديون + مشغل الفيديو)
        function openCourseDetailView(courseId) {
            const course = appState.courses.find(c => c.id === courseId);
            if (!course) return;
            try { if (window.ysrActivityNotify) window.ysrActivityNotify('course', course.title || ''); } catch (e) {}
            activeCourseId = courseId;
            try {
                window.ysrCtx = { kind: 'course', title: course.title || '', subject: course.subject || '', book: course.title || '', unit: '', lesson: '' };
            } catch (e) {}

            document.getElementById('courses-grid').classList.add('hidden');
            document.getElementById('course-detail-view').classList.remove('hidden');

            document.getElementById('detail-course-title').textContent = course.title;
            const fullDesc = course.desc || 'أهلاً وسهلاً بيك يا بطل في هذا الكورس المتكامل! شرح مبسط وممتع لكل جزئية + ملازم PDF + امتحانات إلكترونية وتصحيح فوري.';
            document.getElementById('detail-course-hero-desc').textContent = fullDesc;
            document.getElementById('detail-about-course-text').textContent = fullDesc;
            document.getElementById('detail-course-meta').textContent = `👨‍🏫 ${course.instructor || 'منظم'} • 📚 ${(course.lessons || []).length} محاضرات وامتحانات`;

            const pricePill = document.getElementById('detail-course-price-pill');
            if (pricePill) {
                pricePill.textContent = course.priceType === 'paid' ? `💎 ${course.priceAmount} جنيه` : '🎁 كورس مجاني بالكامل';
            }

            const coverBox = document.getElementById('detail-course-cover-box');
            if (coverBox) {
                coverBox.innerHTML = course.coverImage
                    ? `<img src="${course.coverImage}" class="w-full h-full object-cover">`
                    : `<div class="text-center text-white p-4"><span class="text-5xl block mb-1">🎓</span><span class="font-en font-black text-xs tracking-widest opacity-80">MONAZZAM</span></div>`;
            }

            const quickList = document.getElementById('detail-quick-lessons-preview');
            if (quickList) {
                const lessons = course.lessons || [];
                quickList.innerHTML = lessons.slice(0, 4).map(l => `
                    <li class="flex items-center gap-2">
                        <span class="w-4 h-4 rounded-full bg-amber-500/20 text-amber-500 flex items-center justify-center text-[10px] font-black shrink-0">✓</span>
                        <span class="truncate">${escapeHTML(l.title)}</span>
                    </li>
                `).join('') || `<li class="text-slate-400">سيتم إضافة المحاضرات قريباً</li>`;
            }

            const stats = getCourseProgressStats(course);
            document.getElementById('detail-course-progress-text').textContent = `${stats.pct}% (${stats.doneCount}/${stats.total})`;
            document.getElementById('detail-course-progress-bar').style.width = `${stats.pct}%`;

            renderCourseLessonsAccordion(course);
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }

        function startFirstAvailableLesson() {
            const course = appState.courses.find(c => c.id === activeCourseId);
            if (!course || !course.lessons || course.lessons.length === 0) {
                showToast('لا توجد محاضرات مضافة في هذا الكورس بعد', 'ℹ️');
                return;
            }
            const firstLes = course.lessons[0];
            openLessonWorkspace(course.id, firstLes.id);
        }

        function closeCourseDetailView() {
            activeCourseId = null;
            activeLessonId = null;
            const vid = document.getElementById('lesson-html5-player');
            if (vid) { vid.pause(); vid.src = ''; }
            const yt = document.getElementById('lesson-youtube-iframe');
            if (yt) yt.src = '';

            document.getElementById('active-lesson-workspace').classList.add('hidden');
            document.getElementById('course-detail-view').classList.add('hidden');
            document.getElementById('courses-grid').classList.remove('hidden');
            renderCourses();
        }

        function isLessonUnlocked(course, lessonIdx) {
            if (false) return true;
            if (!course.dripEnabled || lessonIdx === 0) return true;
            const prevLesson = course.lessons[lessonIdx - 1];
            if (!prevLesson) return true;
            const prog = (appState.watchProgress && appState.watchProgress[prevLesson.id]) || {};
            const passMark = course.passScore || 70;
            const quizPassed = !prevLesson.quiz || (prog.quizScore !== null && prog.quizScore !== undefined && prog.quizScore >= passMark);
            return Boolean(prog.completed && quizPassed);
        }

        function toggleLessonAccordionDrawer(lesId) {
            const body = document.getElementById(`acc-body-${lesId}`);
            const arrow = document.getElementById(`acc-arrow-${lesId}`);
            if (!body) return;
            const isHidden = body.classList.toggle('hidden');
            if (arrow) arrow.textContent = isHidden ? '⌄' : '⌃';
        }

        function renderCourseLessonsAccordion(course) {
            const container = document.getElementById('detail-lessons-accordion');
            if (!container) return;

            const lessons = course.lessons || [];
            if (lessons.length === 0) {
                container.innerHTML = `<p class="text-xs text-slate-400 text-center py-6">لا توجد دروس مضافة داخل هذا الكورس بعد</p>`;
                return;
            }

            container.innerHTML = lessons.map((les, idx) => {
                const unlocked = isLessonUnlocked(course, idx);
                const prog = (appState.watchProgress && appState.watchProgress[les.id]) || {};
                const isDone = Boolean(prog.completed);
                const quizScore = prog.quizScore;
                const isFirst = idx === 0;

                return `
                    <div class="rounded-3xl border ${unlocked ? 'border-rose-500/30 bg-white dark:bg-midnight-900' : 'border-slate-200 dark:border-slate-800 opacity-70'} overflow-hidden shadow-md transition">
                        <!-- رأس المحاضرة الفخم بنفس تصميم الصور -->
                        <div onclick="${unlocked ? `toggleLessonAccordionDrawer('${les.id}')` : ''}" class="p-4 sm:p-5 ${isFirst && unlocked ? 'bg-gradient-to-l from-[#8b1e24] to-[#5e1116] text-white' : 'bg-slate-50 dark:bg-midnight-850'} flex items-center justify-between gap-3 ${unlocked ? 'cursor-pointer' : ''}">
                            <div class="space-y-1">
                                <span class="text-[11px] font-black px-2.5 py-0.5 rounded-full ${isFirst && unlocked ? 'bg-white/20 text-amber-200' : 'bg-brand-500/15 text-brand-500'} inline-block">
                                    ${escapeHTML(les.weekLabel || `الأسبوع ${idx + 1}`)} ${isDone ? '• مكتمل ✅' : ''}
                                </span>
                                <h4 class="text-base sm:text-lg font-black leading-snug">${escapeHTML(les.title)}</h4>
                                <p class="text-xs ${isFirst && unlocked ? 'text-rose-100/90' : 'text-slate-500 dark:text-slate-400'} font-bold">
                                    بداية محاضرة جديدة يا بطل.. اضغط لعرض باقي التفاصيل والمحتوى 👇
                                </p>
                            </div>

                            <div class="flex items-center gap-2 shrink-0">
                                ${quizScore !== null && quizScore !== undefined ? `
                                    <span class="text-[11px] font-black px-2.5 py-1 rounded-xl ${quizScore >= (course.passScore || 70) ? 'bg-emerald-500 text-white' : 'bg-rose-500 text-white'}">
                                        ${quizScore}%
                                    </span>
                                ` : ''}
                                <span id="acc-arrow-${les.id}" class="w-10 h-10 rounded-full ${isFirst && unlocked ? 'bg-black/30 text-white' : 'bg-[#451a03] text-white'} flex items-center justify-center text-lg font-black shadow">
                                    ${unlocked ? (isFirst ? '⌃' : '⌄') : '🔒'}
                                </span>
                            </div>
                        </div>

                        <!-- محتويات المحاضرة الداخلية (الشرح الأساسي + الملزمة + الامتحان) -->
                        <div id="acc-body-${les.id}" class="${isFirst && unlocked ? '' : 'hidden'} p-4 sm:p-5 space-y-2.5 bg-white dark:bg-midnight-900 border-t border-slate-100 dark:border-slate-800">
                            ${unlocked ? `
                                <button onclick="openLessonWorkspace(${course.id}, '${les.id}')" class="w-full p-3.5 rounded-2xl bg-rose-500/5 hover:bg-rose-500/15 border border-rose-500/20 flex items-center justify-between text-right transition cursor-pointer">
                                    <span class="text-xs sm:text-sm font-black flex items-center gap-2">
                                        <span>🎬</span>
                                        <span>الشرح الأساسي ومحاضرة الفيديو</span>
                                    </span>
                                    <span class="text-xs font-black text-brand-500">مشاهدة الآن ←</span>
                                </button>

                                ${les.pdfName ? `
                                    <button onclick="openLessonWorkspace(${course.id}, '${les.id}')" class="w-full p-3.5 rounded-2xl bg-amber-500/5 hover:bg-amber-500/15 border border-amber-500/20 flex items-center justify-between text-right transition cursor-pointer">
                                        <span class="text-xs sm:text-sm font-black flex items-center gap-2">
                                            <span>📕</span>
                                            <span>ملزمة المحاضرة والزتونة (${escapeHTML(les.pdfName)})</span>
                                        </span>
                                        <span class="text-xs font-black text-amber-500">فتح PDF ←</span>
                                    </button>
                                ` : ''}

                                ${les.quiz ? `
                                    <button onclick="openLessonQuiz(${course.id}, '${les.id}')" class="w-full p-3.5 rounded-2xl bg-emerald-500/10 hover:bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-between text-right transition cursor-pointer">
                                        <span class="text-xs sm:text-sm font-black flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                                            <span>📝</span>
                                            <span>امتحان وكويز المحاضرة (${les.quiz.questions.length} أسئلة • ${les.quiz.durationMins} دقائق)</span>
                                        </span>
                                        <span class="px-3 py-1 rounded-xl bg-emerald-600 text-white text-xs font-black">ابدأ الامتحان ✅</span>
                                    </button>
                                ` : ''}
                            ` : `
                                <p class="text-xs font-black text-rose-500 text-center py-2">
                                    🔒 مغلق حالياً — أكمل المحاضرة السابقة واجتز امتحانها بنسبة ${course.passScore || 70}% لفتح هذه المحاضرة تلقائياً.
                                </p>
                            `}
                        </div>
                    </div>
                `;
            }).join('');
        }

        function extractYouTubeEmbedUrl(url) {
            if (!url) return '';
            let videoId = '';
            const regExp = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
            const match = url.match(regExp);
            if (match && match[1]) videoId = match[1];
            if (!videoId) return url;
            // استخدام youtube-nocookie وإخفاء الفيديوهات المقترحة وعلامة يوتيوب قدر الإمكان
            return `https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&iv_load_policy=3&showinfo=0`;
        }

        async function openLessonWorkspace(courseId, lessonId) {
            const course = appState.courses.find(c => c.id === courseId);
            if (!course) return;
            const lesson = (course.lessons || []).find(l => l.id === lessonId);
            if (!lesson) return;
            try { if (window.ysrActivityLesson) window.ysrActivityLesson(lesson.title, course.title); } catch (e) {}

            activeCourseId = courseId;
            activeLessonId = lessonId;
            try {
                window.ysrCtx = {
                    kind: 'lesson',
                    title: (lesson.title || '') + (course.title ? ' — كورس: ' + course.title : ''),
                    subject: lesson.subject || course.subject || '',
                    book: course.title || '',
                    unit: lesson.unit || '',
                    lesson: lesson.title || ''
                };
            } catch (e) {}

            const workspace = document.getElementById('active-lesson-workspace');
            workspace.classList.remove('hidden');
            workspace.scrollIntoView({ behavior: 'smooth', block: 'start' });

            document.getElementById('workspace-lesson-title').textContent = lesson.title;

            const html5Player = document.getElementById('lesson-html5-player');
            const ytWrapper = document.getElementById('lesson-youtube-wrapper');
            const ytIframe = document.getElementById('lesson-youtube-iframe');
            const noVidMsg = document.getElementById('workspace-no-video-msg');

            html5Player.pause();
            html5Player.classList.add('hidden');
            ytWrapper.classList.add('hidden');
            noVidMsg.classList.add('hidden');
            ytIframe.src = '';

            if ((lesson.videoSourceType === 'storage' || lesson.videoSourceType === 'upload') && (lesson.videoUrl || lesson.videoBlobKey)) {
                let blobUrl = lesson.videoUrl || '';
                if (blobUrl.indexOf('r2:') === 0) blobUrl = await ysrR2Url(blobUrl.slice(3));
                else if (!blobUrl && lesson.videoBlobKey) blobUrl = await getLargeMediaBlobUrl(lesson.videoBlobKey);
                if (blobUrl) {
                    html5Player.src = blobUrl;
                    html5Player.classList.remove('hidden');
                    html5Player.ontimeupdate = () => {
                        const cur = Math.floor(html5Player.currentTime || 0);
                        const dur = Math.floor(html5Player.duration || 1);
                        const m = String(Math.floor(cur / 60)).padStart(2, '0');
                        const s = String(cur % 60).padStart(2, '0');
                        document.getElementById('current-video-timestamp-badge').textContent = `${m}:${s}`;

                        if (!appState.watchProgress[lessonId]) appState.watchProgress[lessonId] = {};
                        const pct = Math.min(100, Math.round((cur / dur) * 100));
                        appState.watchProgress[lessonId].percentWatched = Math.max(appState.watchProgress[lessonId].percentWatched || 0, pct);
                        appState.watchProgress[lessonId].secondsWatched = Math.max(appState.watchProgress[lessonId].secondsWatched || 0, cur);
                        try { window.ysrPushProgressSoon && window.ysrPushProgressSoon(); } catch (e) {}
                        if (pct >= 85 && !appState.watchProgress[lessonId].completed) {
                            appState.watchProgress[lessonId].completed = true;
                            saveState();
                            openCourseDetailView(courseId);
                        }
                    };
                } else {
                    noVidMsg.classList.remove('hidden');
                }
            } else if (lesson.videoSourceType === 'youtube' && lesson.youtubeUrl) {
                ytIframe.src = extractYouTubeEmbedUrl(lesson.youtubeUrl);
                ytWrapper.classList.remove('hidden');
                // تسجيل بدء المشاهدة لليوتيوب المخفي
                if (!appState.watchProgress[lessonId]) appState.watchProgress[lessonId] = {};
                appState.watchProgress[lessonId].percentWatched = Math.max(appState.watchProgress[lessonId].percentWatched || 0, 50);
                appState.watchProgress[lessonId].secondsWatched = (appState.watchProgress[lessonId].secondsWatched || 0) + 120;
                saveState();
            } else {
                noVidMsg.classList.remove('hidden');
            }

            // التعامل مع ملف الـ PDF
            const pdfBar = document.getElementById('workspace-pdf-bar');
            if (lesson.pdfName) {
                pdfBar.classList.remove('hidden');
                document.getElementById('workspace-pdf-name').textContent = lesson.pdfName;
                document.getElementById('workspace-pdf-size').textContent = `ملف PDF (${lesson.pdfSize || 'جاهز'})`;
                if (lesson.pdfUrl || lesson.pdfBlobKey) {
                    let pdfUrl = lesson.pdfUrl || '';
                    if (pdfUrl.indexOf('r2:') === 0) pdfUrl = await ysrR2Url(pdfUrl.slice(3));
                    else if (!pdfUrl && lesson.pdfBlobKey) pdfUrl = await getLargeMediaBlobUrl(lesson.pdfBlobKey);
                    if (pdfUrl) {
                        document.getElementById('workspace-pdf-open-btn').href = pdfUrl;
                        document.getElementById('workspace-pdf-download-btn').href = pdfUrl;
                        document.getElementById('workspace-pdf-download-btn').download = lesson.pdfName;
                    }
                }
            } else {
                pdfBar.classList.add('hidden');
            }

            renderStudentVideoNotes();
        }

        function markCurrentLessonWatched() {
            if (!activeCourseId || !activeLessonId) return;
            if (!appState.watchProgress[activeLessonId]) appState.watchProgress[activeLessonId] = {};
            appState.watchProgress[activeLessonId].completed = true;
            appState.watchProgress[activeLessonId].percentWatched = 100;
            addXP(25);
            openCourseDetailView(activeCourseId);
            showToast('تم تسجيل إتمام مشاهدة المحاضرة (+25 XP) ✅', '🎉');
        }

        function toggleSaveCurrentVideo() {
            if (!activeCourseId || !activeLessonId) return;
            if (!appState.savedVideos) appState.savedVideos = [];
            const existsIdx = appState.savedVideos.findIndex(v => v.lessonId === activeLessonId);
            if (existsIdx >= 0) {
                appState.savedVideos.splice(existsIdx, 1);
                showToast('تمت إزالة الفيديو من المحفوظات', '🔖');
            } else {
                appState.savedVideos.push({ courseId: activeCourseId, lessonId: activeLessonId, savedAt: Date.now() });
                showToast('تم حفظ الفيديو في قائمة الفيديوهات المحفوظة ⭐', '🔖');
            }
            saveState();
            updateCoursesDashboardStats();
        }

        // ملاحظات الطالب المرتبطة بتوقيت الدقيقة في الفيديو
        function addStudentVideoNote(e) {
            e.preventDefault();
            if (!activeLessonId) return;
            const inp = document.getElementById('student-note-input');
            const text = inp.value.trim();
            if (!text) return;

            const vid = document.getElementById('lesson-html5-player');
            const currentSecs = vid && !vid.classList.contains('hidden') ? Math.floor(vid.currentTime || 0) : 0;
            const timeLabel = document.getElementById('current-video-timestamp-badge').textContent || '00:00';

            if (!appState.studentNotes) appState.studentNotes = {};
            if (!appState.studentNotes[activeLessonId]) appState.studentNotes[activeLessonId] = [];

            appState.studentNotes[activeLessonId].unshift({
                id: Date.now(),
                text,
                seconds: currentSecs,
                timeLabel
            });

            saveState();
            inp.value = '';
            renderStudentVideoNotes();
            showToast(`تم حفظ ملاحظتك عند الدقيقة ${timeLabel} 📝`, '📝');
        }

        function seekVideoToTimestamp(secs) {
            const vid = document.getElementById('lesson-html5-player');
            if (vid && !vid.classList.contains('hidden')) {
                vid.currentTime = secs;
                vid.play().catch(() => {});
            }
        }

        function deleteStudentVideoNote(noteId) {
            if (!activeLessonId || !appState.studentNotes[activeLessonId]) return;
            appState.studentNotes[activeLessonId] = appState.studentNotes[activeLessonId].filter(n => n.id !== noteId);
            saveState();
            renderStudentVideoNotes();
        }

        function renderStudentVideoNotes() {
            const listEl = document.getElementById('student-video-notes-list');
            if (!listEl) return;
            const notes = (appState.studentNotes && appState.studentNotes[activeLessonId]) || [];
            if (notes.length === 0) {
                listEl.innerHTML = `<p class="text-[11px] text-slate-400 text-center py-4">لا توجد ملاحظات مسجلة لهذا الفيديو بعد</p>`;
                return;
            }
            listEl.innerHTML = notes.map(n => `
                <div class="p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 text-xs space-y-1">
                    <div class="flex items-center justify-between">
                        <button type="button" onclick="seekVideoToTimestamp(${n.seconds})" class="font-en font-black text-[11px] px-2 py-0.5 rounded-lg bg-amber-500/15 text-amber-500 cursor-pointer" dir="ltr">⏱️ ${escapeHTML(n.timeLabel)}</button>
                        <button type="button" onclick="deleteStudentVideoNote(${n.id})" class="text-rose-500 font-black text-[11px] cursor-pointer">✕</button>
                    </div>
                    <p class="font-bold leading-relaxed">${escapeHTML(n.text)}</p>
                </div>
            `).join('');
        }

        // =====================================================================
        // نظام الامتحانات الإلكترونية التفاعلية (Timer + MCQ + التفسير الفوري)
        // =====================================================================
        function openLessonQuiz(courseId, lessonId) {
            const course = appState.courses.find(c => c.id === courseId);
            if (!course) return;
            const lesson = (course.lessons || []).find(l => l.id === lessonId);
            if (!lesson || !lesson.quiz) return;

            activeQuizContext = { course, lesson, submitted: false };

            document.getElementById('quiz-modal-title').textContent = `📝 امتحان: ${lesson.title}`;
            document.getElementById('quiz-modal-subtitle').textContent = `عدد الأسئلة: ${lesson.quiz.questions.length} • درجة النجاح: ${course.passScore || 70}%`;

            const qContainer = document.getElementById('quiz-questions-container');
            qContainer.innerHTML = lesson.quiz.questions.map((item, qIdx) => `
                <div class="quiz-q-block p-4 rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-700 space-y-3" data-qidx="${qIdx}">
                    <p class="text-sm font-black leading-relaxed"><span class="text-brand-500">س${qIdx + 1}:</span> ${escapeHTML(item.q)}</p>
                    <div class="space-y-2">
                        ${item.options.map((opt, oIdx) => `
                            <label class="flex items-center gap-2.5 p-2.5 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200 dark:border-slate-700 hover:border-brand-500 text-xs sm:text-sm font-bold cursor-pointer">
                                <input type="radio" name="quiz_q_${qIdx}" value="${oIdx}" class="w-4 h-4 accent-emerald-600">
                                <span>${escapeHTML(opt)}</span>
                            </label>
                        `).join('')}
                    </div>
                    <div class="quiz-explanation-box hidden p-3 rounded-xl text-xs font-bold"></div>
                </div>
            `).join('');

            document.getElementById('quiz-submit-btn').classList.remove('hidden');
            document.getElementById('interactive-quiz-modal').classList.remove('hidden');

            // تشغيل المؤقت الزمني (Timer)
            clearInterval(quizTimerInterval);
            quizRemainingSecs = (lesson.quiz.durationMins || 10) * 60;
            updateQuizTimerDisplay();
            quizTimerInterval = setInterval(() => {
                if (quizRemainingSecs > 0) {
                    quizRemainingSecs--;
                    updateQuizTimerDisplay();
                } else {
                    clearInterval(quizTimerInterval);
                    showToast('انتهى وقت الامتحان! تم التسليم تلقائياً ⏱️', '⏱️');
                    submitInteractiveQuiz();
                }
            }, 1000);
        }

        function updateQuizTimerDisplay() {
            const m = String(Math.floor(quizRemainingSecs / 60)).padStart(2, '0');
            const s = String(quizRemainingSecs % 60).padStart(2, '0');
            const el = document.getElementById('quiz-timer-display');
            if (el) el.textContent = `${m}:${s}`;
        }

        function submitInteractiveQuiz() {
            if (!activeQuizContext || activeQuizContext.submitted) return;
            activeQuizContext.submitted = true;
            clearInterval(quizTimerInterval);

            const { course, lesson } = activeQuizContext;
            const questions = lesson.quiz.questions;
            let correctCount = 0;

            questions.forEach((item, qIdx) => {
                const selectedInput = document.querySelector(`input[name="quiz_q_${qIdx}"]:checked`);
                const selectedVal = selectedInput ? parseInt(selectedInput.value, 10) : -1;
                const isCorrect = selectedVal === item.correctIndex;
                if (isCorrect) correctCount++;

                /* بنك الأخطاء: الصح يزود العداد والغلط يتسجل لوحده */
                try {
                    if (isCorrect) { if (window.ysrMistakeCorrect) window.ysrMistakeCorrect(item.q); }
                    else if (window.ysrRecordMistake) {
                        window.ysrRecordMistake({
                            q: item.q, options: item.options, correct: item.correctIndex, exp: item.explanation,
                            subject: (course && course.subject) || '',
                            book: (course && course.title) || '',
                            lesson: (lesson && lesson.title) || '',
                            source: 'lesson-quiz'
                        });
                    }
                } catch (e) {}

                const block = document.querySelector(`.quiz-q-block[data-qidx="${qIdx}"]`);
                const expBox = block.querySelector('.quiz-explanation-box');
                expBox.classList.remove('hidden');
                if (isCorrect) {
                    expBox.className = 'quiz-explanation-box p-3 rounded-xl bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-300 text-xs font-bold';
                    expBox.innerHTML = `✅ إجابة صحيحة! <br><span class="opacity-90">💡 التفسير: ${escapeHTML(item.explanation)}</span>`;
                } else {
                    expBox.className = 'quiz-explanation-box p-3 rounded-xl bg-rose-500/15 border border-rose-500/30 text-rose-600 dark:text-rose-300 text-xs font-bold';
                    expBox.innerHTML = `❌ إجابة خاطئة! الإجابة الصحيحة هي: <strong>${escapeHTML(item.options[item.correctIndex])}</strong><br><span class="opacity-90">💡 التفسير: ${escapeHTML(item.explanation)}</span>`;
                }
            });

            const scorePct = Math.round((correctCount / questions.length) * 100);
            const passMark = course.passScore || 70;
            const passed = scorePct >= passMark;

            try {
                if (window.ysrLogExam) window.ysrLogExam({ name: (lesson && lesson.title) || 'اختبار درس', correct: correctCount, total: questions.length, pct: scorePct, kind: 'اختبار درس' });
            } catch (e) {}

            if (!appState.watchProgress[lesson.id]) appState.watchProgress[lesson.id] = {};
            appState.watchProgress[lesson.id].quizScore = Math.max(appState.watchProgress[lesson.id].quizScore || 0, scorePct);
            if (passed) {
                appState.watchProgress[lesson.id].completed = true;
                addXP(40);
            } else {
                saveState();
            }

            document.getElementById('quiz-submit-btn').classList.add('hidden');
            openCourseDetailView(course.id);
            if (typeof window.ysrCertOpen === 'function') {
                try {
                    window.ysrCertOpen({ title: (lesson && lesson.title) || 'اختبار الدرس', pct: scorePct, correct: correctCount, total: questions.length, kind: 'اختبار درس' });
                } catch (e) {}
            }

            showToast(
                passed
                    ? `مبروك! حصلت على ${scorePct}% واجتزت الامتحان بنجاح (+40 XP) 🎉`
                    : `حصلت على ${scorePct}% (مطلوب ${passMark}% لفتح الدرس التالي) — راجع التفسير وحاول مجدداً 💪`,
                passed ? '🏆' : '📝'
            );
        }

        function closeQuizModal() {
            clearInterval(quizTimerInterval);
            document.getElementById('interactive-quiz-modal').classList.add('hidden');
        }

        // =====================================================================
        // الجدول الأسبوعي، الكشكول، الامتحانات، التايمر، السبحة، AI
        // =====================================================================
        function renderSchedule() {
            const grid = document.getElementById('weekly-schedule-grid');
            if (!grid) return;
            grid.innerHTML = DAYS_LIST.map(day => {
                const items = appState.schedule[day] || [];
                return `
                    <div class="rounded-2xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-800 p-3 flex flex-col justify-between min-h-[145px]">
                        <div>
                            <div class="flex items-center justify-between pb-2 mb-2 border-b border-slate-200 dark:border-slate-700">
                                <span class="text-xs font-black text-brand-600 dark:text-brand-400">${day}</span>
                                <button onclick="openScheduleModal('${day}')" title="إضافة ميعاد ليوم ${day}" class="w-6 h-6 rounded-lg bg-brand-500/15 hover:bg-brand-600 text-brand-600 hover:text-white text-xs font-black flex items-center justify-center transition cursor-pointer">+</button>
                            </div>
                            <div class="space-y-1.5">
                                ${items.length === 0 ? `<p class="text-[11px] text-slate-400 text-center py-4">يوم حر للمراجعة</p>` : items.map(it => `
                                    <div class="p-2 rounded-xl bg-white dark:bg-midnight-900 border border-slate-200/80 dark:border-slate-700/80 text-[11px] group relative">
                                        <p class="font-extrabold leading-snug pr-1">${escapeHTML(it.title)}</p>
                                        ${it.time ? `<span class="text-[10px] text-amber-600 dark:text-amber-400 font-bold block mt-0.5">⏰ ${escapeHTML(it.time)}</span>` : ''}
                                        <button onclick="deleteScheduleItem('${day}', ${it.id})" class="absolute top-1 left-1 opacity-70 hover:opacity-100 text-rose-500 font-black text-[10px] px-1 cursor-pointer">✕</button>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function openScheduleModal(day = 'الأحد') {
            document.getElementById('modal-day-select').value = day;
            document.getElementById('schedule-modal').classList.remove('hidden');
        }
        function closeScheduleModal() {
            document.getElementById('schedule-modal').classList.add('hidden');
        }
        function saveDayScheduleItem(e) {
            e.preventDefault();
            const day = document.getElementById('modal-day-select').value;
            const title = document.getElementById('modal-task-title').value.trim();
            const time = document.getElementById('modal-task-time').value.trim();
            if (!title) return;
            if (!appState.schedule[day]) appState.schedule[day] = [];
            appState.schedule[day].push({ id: Date.now(), title, time });
            saveState();
            renderSchedule();
            e.target.reset();
            closeScheduleModal();
            showToast(`تمت إضافة الميعاد ليوم ${day} 📅`, '📅');
        }
        function deleteScheduleItem(day, id) {
            appState.schedule[day] = (appState.schedule[day] || []).filter(item => item.id !== id);
            saveState();
            renderSchedule();
        }

        function addLessonTask(e) {
            e.preventDefault();
            const title = document.getElementById('lesson-title-input').value.trim();
            const subject = document.getElementById('lesson-subject-input').value;
            const type = document.getElementById('lesson-type-input').value;
            if (!title) return;

            appState.lessons.unshift({ id: Date.now(), title, subject, type, done: false });
            saveState();
            renderLessons();
            e.target.reset();
            showToast('تمت إضافة الدرس للكشكول بنجاح 📓', '📓');
        }

        function toggleLessonDone(id) {
            const lesson = appState.lessons.find(l => l.id === id);
            if (!lesson) return;
            lesson.done = !lesson.done;
            if (lesson.done) {
                addXP(20);
                showToast('عاش يا بطل! كسبت +20 نقطة XP 🎉', '🏅');
            } else {
                saveState();
            }
            renderLessons();
        }

        function deleteLessonTask(id) {
            appState.lessons = appState.lessons.filter(l => l.id !== id);
            saveState();
            renderLessons();
        }

        function renderLessons() {
            const newListEl = document.getElementById('new-lessons-list');
            const backlogListEl = document.getElementById('backlog-lessons-list');
            if (!newListEl || !backlogListEl) return;

            const newLessons = appState.lessons.filter(l => l.type === 'new');
            const backlogLessons = appState.lessons.filter(l => l.type === 'backlog');
            const totalCount = appState.lessons.length;
            const doneCount = appState.lessons.filter(l => l.done).length;
            const pct = totalCount === 0 ? 0 : Math.round((doneCount / totalCount) * 100);

            document.getElementById('new-count-badge').textContent = newLessons.length;
            document.getElementById('backlog-count-badge').textContent = backlogLessons.length;
            document.getElementById('overall-progress-badge').textContent = `إنجاز ${pct}%`;
            document.getElementById('banner-done-count').textContent = doneCount;
            document.getElementById('banner-backlog-count').textContent = backlogLessons.filter(l => !l.done).length;

            const renderItem = (l, isBacklog) => `
                <li class="flex items-center justify-between gap-2 p-2.5 rounded-2xl bg-white/90 dark:bg-midnight-850/90 border ${l.done ? 'border-emerald-500/30 opacity-65' : (isBacklog ? 'border-rose-500/25' : 'border-slate-200 dark:border-slate-700')} shadow-sm">
                    <label class="flex items-center gap-2.5 cursor-pointer flex-1 min-w-0">
                        <input type="checkbox" ${l.done ? 'checked' : ''} onchange="toggleLessonDone(${l.id})" class="w-4 h-4 rounded accent-emerald-600 cursor-pointer shrink-0">
                        <div class="min-w-0">
                            <p class="text-xs sm:text-sm font-extrabold truncate ${l.done ? 'line-through text-slate-400' : ''}">${escapeHTML(l.title)}</p>
                            <span class="text-[10px] font-black px-2 py-0.5 rounded-full ${isBacklog ? 'bg-rose-500/15 text-rose-500' : 'bg-brand-500/15 text-brand-500'}">${escapeHTML(l.subject)}</span>
                        </div>
                    </label>
                    <button onclick="deleteLessonTask(${l.id})" class="text-slate-400 hover:text-rose-500 text-xs font-black px-1.5 cursor-pointer">🗑️</button>
                </li>
            `;

            newListEl.innerHTML = newLessons.length
                ? newLessons.map(l => renderItem(l, false)).join('')
                : `<p class="text-xs text-slate-400 text-center py-8">لا توجد دروس جديدة مضافة حالياً ✨</p>`;

            backlogListEl.innerHTML = backlogLessons.length
                ? backlogLessons.map(l => renderItem(l, true)).join('')
                : `<p class="text-xs text-slate-400 text-center py-8">مفيش متراكم عليك! عاش يا بطل 🎉</p>`;
        }

        function saveScratchpad() {
            appState.scratchpad = document.getElementById('free-scratchpad').value;
            saveState();
            const st = document.getElementById('scratchpad-saved-status');
            if (st) st.textContent = 'تم الحفظ ✓';
        }

        function addExamRecord(e) {
            e.preventDefault();
            const name = document.getElementById('exam-name-input').value.trim();
            const score = parseFloat(document.getElementById('exam-score-input').value);
            const total = parseFloat(document.getElementById('exam-total-input').value);
            if (!name || isNaN(score) || isNaN(total) || total <= 0) return;

            appState.exams.unshift({ id: Date.now(), name, score, total });
            try {
                if (window.ysrLogExam) window.ysrLogExam({ name: name, correct: score, total: total, pct: Math.round((score / total) * 100), kind: 'درجة مسجّلة' });
            } catch (e) {}
            addXP(15);
            renderExams();
            e.target.reset();
            showToast('تم تسجيل درجة الامتحان (+15 XP) 📝', '📝');
        }

        function deleteExamRecord(id) {
            appState.exams = appState.exams.filter(ex => ex.id !== id);
            saveState();
            renderExams();
        }

        function renderExams() {
            const list = document.getElementById('exams-list');
            if (!list) return;
            if (appState.exams.length === 0) {
                list.innerHTML = `<p class="text-xs text-slate-400 text-center py-4">لم تسجل أي درجات شامل بعد</p>`;
                return;
            }
            list.innerHTML = appState.exams.map(ex => {
                const pct = Math.round((ex.score / ex.total) * 100);
                return `
                    <div class="flex items-center justify-between p-2.5 rounded-xl bg-slate-50 dark:bg-midnight-850 border border-slate-200 dark:border-slate-800 text-xs">
                        <div>
                            <span class="font-black">${escapeHTML(ex.name)}</span>
                            <span class="text-[11px] text-slate-400 mr-2">(${ex.score} / ${ex.total})</span>
                        </div>
                        <div class="flex items-center gap-2">
                            <span class="font-black px-2 py-0.5 rounded-lg ${pct >= 85 ? 'bg-emerald-500/15 text-emerald-500' : 'bg-amber-500/15 text-amber-500'}">${pct}%</span>
                            <button onclick="ysrCertFromExam(${ex.id})" title="شهادة إنجاز" class="text-amber-500 font-black cursor-pointer">🎓</button>
                            <button onclick="deleteExamRecord(${ex.id})" class="text-rose-500 font-black cursor-pointer">✕</button>
                        </div>
                    </div>
                `;
            }).join('');
        }

        function calculatePercentage() {
            const max = parseFloat(document.getElementById('calc-max-total').value) || 320;
            const score = parseFloat(document.getElementById('calc-user-score').value) || 0;
            const pct = Math.min(100, Math.max(0, (score / max) * 100)).toFixed(2);
            document.getElementById('calc-result-pct').textContent = `${pct}%`;
        }

        let timerTotalSeconds = 25 * 60;
        let timerRemainingSeconds = 25 * 60;
        let timerInterval = null;
        let isTimerRunning = false;
        let currentTimerLabel = 'مذاكرة 25 د';

        function updateTimerDisplay() {
            const mins = String(Math.floor(timerRemainingSeconds / 60)).padStart(2, '0');
            const secs = String(timerRemainingSeconds % 60).padStart(2, '0');
            const disp = document.getElementById('timer-display');
            if (disp) disp.textContent = `${mins}:${secs}`;

            const ring = document.getElementById('timer-progress-ring');
            if (ring) {
                const circumference = 326.72;
                const progress = timerTotalSeconds > 0 ? (timerRemainingSeconds / timerTotalSeconds) : 1;
                ring.style.strokeDashoffset = circumference * (1 - progress);
            }
        }

        function setTimerPreset(minutes, label) {
            pauseTimer();
            timerTotalSeconds = minutes * 60;
            timerRemainingSeconds = timerTotalSeconds;
            currentTimerLabel = label;
            document.getElementById('timer-mode-label').textContent = label;
            document.getElementById('custom-timer-box').classList.add('hidden');
            updateTimerDisplay();
        }

        function toggleCustomTimerBox() {
            document.getElementById('custom-timer-box').classList.toggle('hidden');
        }

        function applyCustomTimer() {
            const mins = parseInt(document.getElementById('custom-minutes-input').value, 10) || 40;
            setTimerPreset(Math.min(180, Math.max(1, mins)), `جلسة ${mins} دقيقة`);
        }

        function toggleTimer() {
            if (isTimerRunning) pauseTimer();
            else startTimer();
        }

        function startTimer() {
            if (isTimerRunning) return;
            isTimerRunning = true;
            const btn = document.getElementById('timer-start-btn');
            if (btn) btn.textContent = '⏸ إيقاف مؤقت';
            if (typeof window.syncMyPresenceToCloud === 'function') window.syncMyPresenceToCloud();

            timerInterval = setInterval(() => {
                if (timerRemainingSeconds > 0) {
                    timerRemainingSeconds--;
                    updateTimerDisplay();
                } else {
                    pauseTimer();
                    const completedMins = Math.round(timerTotalSeconds / 60);
                    appState.pomodoro.sessionsToday = (appState.pomodoro.sessionsToday || 0) + 1;
                    appState.pomodoro.minutesToday = (appState.pomodoro.minutesToday || 0) + completedMins;
                    addXP(35);
                    document.getElementById('pomo-today-count').textContent = appState.pomodoro.sessionsToday;
                    showToast(`أنهيت جلسة التركيز بنجاح! كسبت +35 XP 🎉`, '🏆');
                    try {
                        if (navigator.serviceWorker && navigator.serviceWorker.ready) {
                            navigator.serviceWorker.ready.then(function (reg) {
                                try {
                                    reg.showNotification('خلصت جلسة التركيز ⏰', {
                                        body: 'برافو! خد بريك 5 دقايق وارجع كمّل 💪',
                                        icon: 'icon-192.png', badge: 'icon-192.png',
                                        dir: 'rtl', lang: 'ar', tag: 'ysr-timer',
                                        requireInteraction: true, vibrate: [150, 80, 150]
                                    });
                                } catch (e) {}
                            });
                        }
                    } catch (e) {}
                    try { if (typeof playSoftMessageBeep === 'function') playSoftMessageBeep(); } catch (e) {}
                    resetTimer();
                }
            }, 1000);
        }

        function pauseTimer() {
            isTimerRunning = false;
            clearInterval(timerInterval);
            const btn = document.getElementById('timer-start-btn');
            if (btn) btn.textContent = '▶ ابدأ الجلسة';
            if (typeof window.syncMyPresenceToCloud === 'function') window.syncMyPresenceToCloud();
        }

        function resetTimer() {
            pauseTimer();
            timerRemainingSeconds = timerTotalSeconds;
            updateTimerDisplay();
        }

        function toggleFocusMode() {
            const active = document.body.classList.toggle('focus-mode-active');
            const exitBtn = document.getElementById('exit-focus-btn');
            if (exitBtn) exitBtn.classList.toggle('hidden', !active);
            showToast(active ? 'تم تفعيل وضع التركيز الكامل 🎯' : 'تم إنهاء وضع التركيز', '🎯');
        }

        let ambientAudioCtx = null;
        let ambientSourceNode = null;

        function playAmbientSound(type) {
            stopAmbientSound();
            try {
                const AudioCtx = window.AudioContext || window.webkitAudioContext;
                ambientAudioCtx = new AudioCtx();
                const bufferSize = ambientAudioCtx.sampleRate * 2;
                const buffer = ambientAudioCtx.createBuffer(1, bufferSize, ambientAudioCtx.sampleRate);
                const data = buffer.getChannelData(0);

                if (type === 'rain') {
                    for (let i = 0; i < bufferSize; i++) data[i] = (Math.random() * 2 - 1) * 0.12;
                } else if (type === 'brown') {
                    let lastOut = 0.0;
                    for (let i = 0; i < bufferSize; i++) {
                        const white = Math.random() * 2 - 1;
                        data[i] = (lastOut + (0.02 * white)) / 1.02;
                        lastOut = data[i];
                        data[i] *= 0.65;
                    }
                } else {
                    for (let i = 0; i < bufferSize; i++) {
                        data[i] = Math.sin((2 * Math.PI * 174 * i) / ambientAudioCtx.sampleRate) * 0.06;
                    }
                }

                ambientSourceNode = ambientAudioCtx.createBufferSource();
                ambientSourceNode.buffer = buffer;
                ambientSourceNode.loop = true;

                const filter = ambientAudioCtx.createBiquadFilter();
                filter.type = 'lowpass';
                filter.frequency.value = type === 'rain' ? 900 : 350;

                ambientSourceNode.connect(filter);
                filter.connect(ambientAudioCtx.destination);
                ambientSourceNode.start();

                document.getElementById('stop-sound-btn').classList.remove('hidden');
                showToast('تم تشغيل صوت التركيز 🎧', '🎧');
            } catch (e) {
                showToast('اضغط مرة أخرى لتفعيل الصوت', '🔊');
            }
        }

        function stopAmbientSound() {
            if (ambientSourceNode) { try { ambientSourceNode.stop(); } catch (e) {} ambientSourceNode = null; }
            if (ambientAudioCtx) { try { ambientAudioCtx.close(); } catch (e) {} ambientAudioCtx = null; }
            const stopBtn = document.getElementById('stop-sound-btn');
            if (stopBtn) stopBtn.classList.add('hidden');
        }

        function updateExamCountdown() {
            const targetInput = document.getElementById('exam-target-date');
            if (!targetInput) return;
            const target = new Date(targetInput.value + 'T09:00:00').getTime();
            const now = Date.now();
            const diff = Math.max(0, target - now);

            const days = Math.floor(diff / (1000 * 60 * 60 * 24));
            const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
            const mins = Math.floor((diff / (1000 * 60)) % 60);

            document.getElementById('cd-days').textContent = days;
            document.getElementById('cd-hours').textContent = hours;
            document.getElementById('cd-mins').textContent = mins;
        }

        function selectZekr(text, btnEl) {
            appState.tasbeeh.zekr = text;
            document.getElementById('current-zekr-text').textContent = text;
            document.querySelectorAll('.zekr-chip').forEach(b => {
                b.className = 'zekr-chip px-3.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold transition cursor-pointer';
            });
            if (btnEl) btnEl.className = 'zekr-chip px-3.5 py-1.5 rounded-xl bg-brand-500 text-midnight-950 text-xs font-black transition cursor-pointer';
            saveState();
        }

        function incrementTasbeeh() {
            appState.tasbeeh.session = (appState.tasbeeh.session || 0) + 1;
            appState.tasbeeh.total = (appState.tasbeeh.total || 0) + 1;
            document.getElementById('tasbeeh-session-count').textContent = appState.tasbeeh.session;
            document.getElementById('tasbeeh-total-count').textContent = appState.tasbeeh.total;
            if (appState.tasbeeh.session % 33 === 0) {
                addXP(10);
                showToast('تقبل الله ذكرك! (+10 XP) 📿', '🤲');
            } else {
                saveState();
            }
        }

        function resetSessionTasbeeh() {
            appState.tasbeeh.session = 0;
            document.getElementById('tasbeeh-session-count').textContent = 0;
            saveState();
        }

        let lastAISuggestedTasks = [];

        function appendAIChatBubble(isUser, htmlContent) {
            const box = document.getElementById('ai-chat-messages');
            if (!box) return;
            const div = document.createElement('div');
            div.className = isUser ? 'flex items-start justify-end gap-3' : 'flex items-start gap-3';
            div.innerHTML = isUser
                ? `<div class="bg-brand-600 text-white rounded-2xl rounded-tl-sm p-3.5 text-xs sm:text-sm font-bold shadow max-w-[80%]">${escapeHTML(htmlContent)}</div>`
                : `<div class="w-9 h-9 rounded-2xl bg-brand-600 text-white flex items-center justify-center text-base shrink-0">🤖</div>
                   <div class="bg-white dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-tr-sm p-4 text-xs sm:text-sm leading-relaxed shadow-sm max-w-[85%] space-y-2">${htmlContent}</div>`;
            box.appendChild(div);
            box.scrollTop = box.scrollHeight;
        }

        function triggerAIPreset(type) {
            const applyBtn = document.getElementById('apply-ai-schedule-btn');
            if (type === 'daily_plan') {
                appendAIChatBubble(true, 'نظّملي جدول مذاكرة النهاردة بناءً على دروسي');
                const pending = appState.lessons.filter(l => !l.done);
                lastAISuggestedTasks = pending.length
                    ? pending.slice(0, 3).map((l, i) => `جلسة ${i + 1}: ${l.title} (${l.subject})`)
                    : ['جلسة 1: مذاكرة مادة أساسية 50 دقيقة', 'جلسة 2: حل تدريبات شاملة 50 دقيقة', 'جلسة 3: مراجعة سريعة قبل النوم'];
                applyBtn.classList.remove('hidden');
                appendAIChatBubble(false, `
                    <p class="font-black text-brand-500">📅 خطتك الذكية المقترحة لليوم:</p>
                    <ul class="list-disc pr-5 space-y-1 font-bold">
                        <li><strong>الساعة 4:00 م - 5:30 م:</strong> ${escapeHTML(lastAISuggestedTasks[0] || 'مذاكرة الدرس الأول بتركيز')}</li>
                        <li><strong>الساعة 6:00 م - 7:30 م:</strong> ${escapeHTML(lastAISuggestedTasks[1] || 'حل أسئلة وتطبيقات')}</li>
                        <li><strong>الساعة 8:30 م - 9:30 م:</strong> ${escapeHTML(lastAISuggestedTasks[2] || 'مراجعة القوانين والملاحظات')}</li>
                    </ul>
                    <p class="text-[11px] text-amber-500 font-extrabold">💡 اضغط على الزر الأصفر بالأعلى لإضافة هذا الجدول ليومك فوراً!</p>
                `);
            } else if (type === 'backlog_killer') {
                appendAIChatBubble(true, 'اعمل لي خطة للقضاء على المتراكم');
                const backlogs = appState.lessons.filter(l => l.type === 'backlog' && !l.done);
                appendAIChatBubble(false, `
                    <p class="font-black text-rose-500">🔥 خطة إنقاذ المتراكم (${backlogs.length} دروس متراكمة لديك):</p>
                    <p>1. <strong>قاعدة الـ 30%:</strong> خصص ساعتين يومياً للمتراكم فقط دون المساس بجدول حصصك الجديدة.</p>
                    <p>2. <strong>ابدأ بالملخصات والحل:</strong> شاهد ملخص الدرس ثم حل 20 سؤالاً متدرجاً فوراً لتثبيت الفكرة.</p>
                    <p>3. <strong>استخدم بومودورو 50/10:</strong> قسّم كل درس متراكم إلى جزئين، كل جزء 50 دقيقة.</p>
                `);
            } else if (type === 'memory_hacks') {
                appendAIChatBubble(true, 'عاوز طرق للحفظ السريع وعدم النسيان');
                appendAIChatBubble(false, `
                    <p class="font-black text-amber-500">🧠 أقوى 3 تقنيات علمية لتثبيت المعلومات:</p>
                    <p>1. <strong>تقنية فاينمان:</strong> اشرح الدرس بصوت عالٍ كأنك مدرس تشرح لطالب مبتدئ.</p>
                    <p>2. <strong>الاسترجاع النشط:</strong> أغلق الكتاب واكتب كل ما تتذكره في ورقة بيضاء ثم راجع ما نسيته.</p>
                    <p>3. <strong>التكرار المتباعد:</strong> راجع الدرس بعد 24 ساعة، ثم بعد 3 أيام، ثم بعد أسبوع.</p>
                `);
            } else if (type === 'beat_procrastination') {
                appendAIChatBubble(true, 'عندي تسويف ومش قادر أبدأ مذاكرة');
                appendAIChatBubble(false, `
                    <p class="font-black text-sky-500">🚀 كسر حاجز البداية في 5 دقائق:</p>
                    <p>1. <strong>قاعدة الـ 5 دقائق:</strong> اتفق مع عقلك إنك هتذاكر 5 دقائق فقط، وبمجرد البدء ستستمر تلقائياً.</p>
                    <p>2. <strong>أبعد المشتتات:</strong> فعّل وضع التركيز 🎯 في المنصة وضع هاتفك في غرفة أخرى.</p>
                    <p>3. <strong>ابدأ بأسهل مهمة:</strong> افتح كشكول الدروس واختر أصغر جزئية لتشعر بالإنجاز الفوري.</p>
                `);
            }
        }

        // =====================================================================
        // مساعد منظم v2: قاعدة معرفة لمناهج الصف الثالث الثانوي
        // =====================================================================
        const AI_KB_ALL = [
            { id: 'physics', name: 'الفيزياء', emoji: '⚡', keys: ['فيزياء', 'فيزيا', 'physics', 'كهرباء', 'كهربيه', 'كهربي'],
              overview: 'منهج فيزياء 3 ثانوي بيدور حوالين الكهرباء والمغناطيسية والفيزياء الحديثة. ركّز على القوانين وطريقة تطبيقها في المسائل.',
              topics: [
                { title: 'التيار الكهربي وقانون أوم', keys: ['اوم', 'مقاومه', 'مقاومات', 'توالي', 'توازي', 'قدره كهربيه', 'مقاومه نوعيه'],
                  body: ['<strong>قانون أوم:</strong> V = I × R', '<strong>المقاومة:</strong> R = ρ·L / A (ρ المقاومية النوعية، L الطول، A مساحة المقطع)', '<strong>توالي:</strong> Rt = R₁ + R₂ + … (التيار ثابت والجهد يتجزأ)', '<strong>توازي:</strong> 1/Rt = 1/R₁ + 1/R₂ + … (الجهد ثابت والتيار يتجزأ)', '<strong>القدرة:</strong> P = V·I = I²R = V²/R ، والطاقة W = P·t'] },
                { title: 'قانونا كيرشوف وقنطرة وتستون', keys: ['كيرشوف', 'كيرشوف', 'وتستون', 'قنطره', 'قوه دافعه', 'emf'],
                  body: ['<strong>القانون الأول (حفظ الشحنة):</strong> مجموع التيارات الداخلة للنقطة = مجموع التيارات الخارجة منها.', '<strong>القانون الثاني (حفظ الطاقة):</strong> في أي مسار مغلق، المجموع الجبري للقوى الدافعة = المجموع الجبري لـ (I × R).', '<strong>فرق جهد البطارية:</strong> عند التفريغ V = emf − I·r ، وعند الشحن V = emf + I·r', '<strong>قنطرة وتستون:</strong> عند اتزانها (مرور تيار صفر في الجلفانومتر) R₁/R₂ = R₃/R₄'] },
                { title: 'التأثيرات المغناطيسية للتيار', keys: ['مجال مغناطيسي', 'مغناطيسيه', 'لولبي', 'ملف دائري', 'جلفانومتر', 'اميتر', 'فولتميتر', 'عزم ازدواج', 'محرك'],
                  body: ['<strong>سلك مستقيم:</strong> B = μ·I / (2π·d)', '<strong>ملف دائري (عند المركز):</strong> B = μ·N·I / (2r)', '<strong>ملف لولبي:</strong> B = μ·n·I حيث n = N/L', '<strong>القوة على سلك:</strong> F = B·I·L·sinθ ، وعلى شحنة متحركة F = B·q·v·sinθ', '<strong>عزم الازدواج على ملف:</strong> τ = B·I·N·A·sinθ', '<strong>الأميتر:</strong> مقاومة صغيرة توازي الجلفانومتر Rs = Ig·Rg / (I − Ig)', '<strong>الفولتميتر:</strong> مقاومة كبيرة على التوالي Rm = V/Ig − Rg'] },
                { title: 'الحث الكهرومغناطيسي والمحولات', keys: ['حث', 'فاراداي', 'لنز', 'محول', 'مولد', 'دينامو', 'تأثير ذاتي', 'حث متبادل', 'حث ذاتي'],
                  body: ['<strong>قانون فاراداي:</strong> emf = −N·ΔΦ/Δt', '<strong>قاعدة لنز:</strong> التيار المستحث يقاوم السبب المولّد له (العلامة السالبة).', '<strong>سلك يتحرك في مجال:</strong> emf = B·L·v·sinθ', '<strong>الحث الذاتي:</strong> emf = −L·ΔI/Δt ، <strong>المتبادل:</strong> emf = −M·ΔI₂/Δt', '<strong>المحول المثالي:</strong> Vs/Vp = Ns/Np = Ip/Is ، والكفاءة η = (Vs·Is)/(Vp·Ip) × 100', '<strong>المولد:</strong> emf = N·B·A·ω·sin(ωt)'] },
                { title: 'التيار المتردد والرنين', keys: ['متردد', 'رنين', 'معاوقه', 'محاثه', 'سعه', 'مكثف', 'rlc'],
                  body: ['<strong>القيمة الفعالة:</strong> Irms = Imax / √2 ≈ 0.707·Imax', '<strong>المفاعلة الحثية:</strong> XL = 2π·f·L ، <strong>السعوية:</strong> XC = 1 / (2π·f·C)', '<strong>المعاوقة:</strong> Z = √( R² + (XL − XC)² )', '<strong>الرنين:</strong> عند XL = XC → f = 1 / (2π√(LC)) ، تكون Z = R (أقل قيمة) والتيار أكبر ما يمكن.', '<strong>معامل القدرة:</strong> cosφ = R / Z'] },
                { title: 'الفيزياء الحديثة', keys: ['كهروضوئي', 'فوتون', 'بوهر', 'دي بروي', 'ليزر', 'بلانك', 'ازدواجيه'],
                  body: ['<strong>طاقة الفوتون:</strong> E = h·f = h·c/λ', '<strong>الظاهرة الكهروضوئية:</strong> h·f = h·f₀ + ½·m·v²max (h·f₀ دالة الشغل)', '<strong>دي بروي:</strong> λ = h / (m·v)', '<strong>ذرة بوهر:</strong> الإلكترون ينتقل بين مستويات طاقة محددة، وعند الانتقال لمستوى أقل يُصدر فوتوناً.', '<strong>الليزر:</strong> انبعاث مستحث + انعكاس التعداد → ضوء مترابط أحادي اللون.'] },
                { title: 'الإلكترونيات الحديثة', keys: ['ثنائي', 'ترانزستور', 'شبه موصل', 'بوابات', 'منطقيه', 'and', 'nand'],
                  body: ['أشباه الموصلات: نوع <strong>n</strong> (حاملاته إلكترونات) ونوع <strong>p</strong> (حاملاته فجوات).', 'الثنائي (وصلة p–n) يوصّل في اتجاه واحد → يُستخدم في <strong>التوحيد</strong>.', 'الترانزستور يعمل كـ<strong>مكبّر</strong> أو <strong>مفتاح</strong>.', 'البوابات المنطقية: AND، OR، NOT، NAND، NOR — احفظ جدول الصدق لكل بوابة.'] }
              ],
              tips: ['حوّل الوحدات للنظام الدولي قبل التعويض.', 'ارسم الدائرة واكتب المعطيات والمطلوب قبل ما تبدأ.', 'احفظ قوانين كل باب في ورقة واحدة وراجعها يومياً.'] },

            { id: 'chemistry', name: 'الكيمياء', emoji: '🧪', keys: ['كيمياء', 'كيميا', 'chemistry'],
              overview: 'منهج كيمياء 3 ثانوي: الاتزان الكيميائي، الاتزان الأيوني، الكيمياء الكهربية، والكيمياء العضوية.',
              topics: [
                { title: 'الاتزان الكيميائي', keys: ['اتزان كيميائي', 'لوشاتيليه', 'لو شاتليه', 'kc', 'kp', 'ثابت الاتزان', 'تفاعل انعكاسي'],
                  body: ['<strong>ثابت الاتزان:</strong> Kc = [النواتج]^المعاملات / [المتفاعلات]^المعاملات (المواد الصلبة والسوائل النقية لا تُكتب).', '<strong>قاعدة لوشاتيليه:</strong> النظام المتزن يتحرك عكس أي تغيير يقع عليه.', '• زيادة تركيز مادة ← الاتزان يتجه ناحية استهلاكها.', '• رفع الحرارة ← يفضّل التفاعل الماص، وخفضها ← يفضّل الطارد.', '• زيادة الضغط ← الاتجاه الأقل في عدد مولات الغاز (لو العدد مختلف).', '• العامل الحفاز يسرّع الوصول للاتزان <strong>ولا يغيّر Kc</strong>.'] },
                { title: 'الاتزان الأيوني', keys: ['اتزان ايوني', 'ph', 'بي اتش', 'ka', 'kb', 'اوستفالد', 'منظم', 'تميؤ', 'حاصل الاذابه', 'ksp', 'حمض ضعيف', 'قاعده ضعيفه'],
                  body: ['<strong>pH = −log[H⁺]</strong> ، pOH = −log[OH⁻] ، <strong>pH + pOH = 14</strong> (عند 25°م)', '<strong>Kw = [H⁺][OH⁻] = 10⁻¹⁴</strong>', '<strong>حمض ضعيف:</strong> Ka = [H⁺][A⁻]/[HA] ، و[H⁺] ≈ √(Ka·C)', '<strong>قانون أوستفالد:</strong> Ka ≈ α²·C (α درجة التأين)', '<strong>المحلول المنظّم:</strong> حمض/قاعدة ضعيفة + ملحها، ويقاوم تغيّر pH.', '<strong>حاصل الإذابة Ksp:</strong> حاصل ضرب تراكيز الأيونات للمحلول المشبع للملح قليل الذوبان.'] },
                { title: 'الكيمياء الكهربية', keys: ['كهروكيميائيه', 'كيمياء كهربيه', 'خليه جلفانيه', 'تحليل كهربي', 'جهد قياسي', 'انود', 'كاثود', 'فاراداي', 'بطاريه', 'تاكل'],
                  body: ['<strong>الخلية الجلفانية:</strong> الأكسدة عند الأنود (القطب السالب) والاختزال عند الكاثود (القطب الموجب).', '<strong>قوة دفع الخلية:</strong> E°cell = E°(الكاثود) − E°(الأنود)', 'جهد قطب الهيدروجين القياسي = صفر.', '<strong>قانونا فاراداي:</strong> كتلة المادة المترسبة ∝ كمية الكهربية Q = I × t ، وكل 96500 كولوم تُرسب مكافئاً جرامياً واحداً.', 'أمثلة: البطارية الجافة، بطارية الرصاص الحمضية، وحماية الحديد من التآكل بالتغطية أو القطب المضحّي.'] },
                { title: 'الكيمياء العضوية', keys: ['عضويه', 'الكان', 'الكين', 'الكاين', 'هيدروكربون', 'كحول', 'حمض كربوكسيلي', 'استر', 'ايزومر', 'بلمره', 'تسميه'],
                  body: ['<strong>الألكانات:</strong> CₙH₂ₙ₊₂ (مشبعة — تفاعلات استبدال).', '<strong>الألكينات:</strong> CₙH₂ₙ (رابطة ثنائية — تفاعلات إضافة).', '<strong>الألكاينات:</strong> CₙH₂ₙ₋₂ (رابطة ثلاثية — إضافة).', '<strong>الكحولات:</strong> R–OH ، <strong>الأحماض الكربوكسيلية:</strong> R–COOH ، <strong>الإسترات:</strong> R–COO–R′ (تتكوّن بالأسترة من حمض + كحول).', 'ركّز على التسمية (IUPAC) والأيزوميرات وتفاعلات التحضير بين المجموعات.'] }
              ],
              tips: ['وازن المعادلة دائماً قبل أي حساب.', 'احفظ الجهود القياسية وترتيب السلسلة الكهروكيميائية.', 'اربط كل مجموعة عضوية بتفاعلاتها المميزة.'] },

            { id: 'biology', name: 'الأحياء', emoji: '🧬', keys: ['احياء', 'أحياء', 'biology', 'بيولوجي'],
              overview: 'منهج أحياء 3 ثانوي: التنسيق العصبي والهرموني، المناعة، التكاثر، والوراثة والأحياء الجزيئية.',
              topics: [
                { title: 'الجهاز العصبي', keys: ['عصبي', 'عصبيه', 'سيال', 'مشبك', 'خليه عصبيه', 'منعكس', 'جهد الراحه', 'جهد الفعل'],
                  body: ['الخلية العصبية: جسم خلوي + شجيرات + محور.', '<strong>السيال العصبي:</strong> موجة كهروكيميائية؛ جهد الراحة ≈ −70 مللي فولت ثم جهد الفعل عند التنبيه.', '<strong>المشبك العصبي:</strong> انتقال السيال بين خليتين بواسطة <strong>ناقلات عصبية كيميائية</strong>.', 'الجهاز العصبي: مركزي (مخ + نخاع شوكي) وطرفي (حسي وحركي، ذاتي).', '<strong>القوس المنعكس:</strong> مستقبل ← عصبون حسي ← مركز عصبي ← عصبون حركي ← مستجيب.'] },
                { title: 'التنسيق الهرموني', keys: ['هرمون', 'هرمونات', 'غدد صماء', 'غده', 'انسولين', 'ثيروكسين', 'نخاميه', 'درقيه', 'كظريه', 'تغذيه راجعه'],
                  body: ['الغدد الصماء تفرز هرموناتها في الدم مباشرة.', '<strong>النخامية:</strong> «سيدة الغدد» وتنظم باقي الغدد.', '<strong>الدرقية:</strong> الثيروكسين (معدل الأيض).', '<strong>البنكرياس:</strong> الإنسولين (يخفض سكر الدم) والجلوكاجون (يرفعه).', '<strong>الكظرية:</strong> الأدرينالين (استجابة الطوارئ).', '<strong>التغذية الراجعة السالبة:</strong> الاستجابة تُثبّط المنبّه الأصلي للحفاظ على الاتزان.'] },
                { title: 'المناعة', keys: ['مناعه', 'اجسام مضاده', 'لمفاوي', 'ليمفاوي', 'لقاح', 'مصل', 'ايدز', 'خلايا بائيه', 'خلايا تائيه', 'مستضد'],
                  body: ['<strong>المناعة الطبيعية (غير المتخصصة):</strong> الجلد والأغشية المخاطية والخلايا البلعمية.', '<strong>المناعة المكتسبة (المتخصصة):</strong> الخلايا البائية تنتج أجساماً مضادة، والخلايا التائية تهاجم الخلايا المصابة وتنظّم المناعة.', '<strong>اللقاح:</strong> مناعة نشطة طويلة المدى. <strong>المصل:</strong> أجسام مضادة جاهزة (سلبية/مؤقتة).', 'مرض نقص المناعة المكتسب (الإيدز) يهاجم الخلايا التائية المساعدة.'] },
                { title: 'التكاثر', keys: ['تكاثر', 'اخصاب', 'حيوان منوي', 'بويضه', 'دوره طمثيه', 'خصيه', 'مبيض', 'تكاثر خضري', 'تكاثر جنسي'],
                  body: ['<strong>في الإنسان:</strong> الخصية تنتج الحيوانات المنوية والمبيض ينتج البويضات؛ الإخصاب ← زيجوت ← جنين.', '<strong>الدورة الطمثية:</strong> تنظمها هرمونات FSH وLH والإستروجين والبروجسترون.', '<strong>في النبات:</strong> تكاثر خضري (بدون جاميتات) وتكاثر جنسي (زهرة ← تلقيح ← إخصاب ← ثمرة وبذرة).'] },
                { title: 'الوراثة والأحياء الجزيئية', keys: ['وراثه', 'مندل', 'dna', 'rna', 'جين', 'كروموسوم', 'نسخ', 'ترجمه', 'تزاوج اختباري', 'هندسه وراثيه', 'سياده'],
                  body: ['<strong>DNA:</strong> قواعد A–T و G–C ؛ <strong>RNA:</strong> يحتوي U بدل T.', '<strong>تخليق البروتين:</strong> النسخ (DNA ← mRNA) ثم الترجمة (mRNA ← بروتين عند الريبوسوم).', '<strong>مندل:</strong> نسبة 3:1 في الهجين الأحادي، و9:3:3:1 في الهجين الثنائي.', '<strong>التزاوج الاختباري:</strong> الفرد السائد × متنحٍّ نقي لمعرفة نقاء الصفة.', 'السيادة غير التامة، والصفات المرتبطة بالجنس، والهندسة الوراثية (نقل جين لكائن آخر).'] }
              ],
              tips: ['ارسم مخططات (قوس منعكس، دورة طمثية، تخليق بروتين).', 'حل مسائل الوراثة بمربع بانيت دائماً.', 'اربط الهرمون بغدته ووظيفته في جدول.'] },

            { id: 'math', name: 'الرياضيات', emoji: '📐', keys: ['رياضه', 'رياضيات', 'math', 'ماث', 'تفاضل', 'تكامل', 'استاتيكا', 'ديناميكا', 'جبر', 'هندسه'],
              overview: 'رياضيات 3 ثانوي: تفاضل وتكامل، جبر وهندسة فراغية، واستاتيكا وديناميكا (للشعبة العلمية رياضة). الأبواب بتختلف حسب شعبتك ونسخة الكتاب.',
              topics: [
                { title: 'قواعد التفاضل', keys: ['مشتقه', 'تفاضل', 'اشتقاق', 'قاعده السلسله', 'مشتقات'],
                  body: ['(xⁿ)′ = n·xⁿ⁻¹ ، (sin x)′ = cos x ، (cos x)′ = −sin x ، (tan x)′ = sec²x', '(eˣ)′ = eˣ ، (ln x)′ = 1/x', '<strong>الضرب:</strong> (u·v)′ = u′v + u v′', '<strong>القسمة:</strong> (u/v)′ = (u′v − u v′) / v²', '<strong>السلسلة:</strong> dy/dx = (dy/du)·(du/dx)'] },
                { title: 'تطبيقات التفاضل', keys: ['مماس', 'قيم عظمى', 'قيم صغرى', 'نقطه انعطاف', 'معدل التغير', 'سرعه', 'عجله', 'تزايد', 'تناقص'],
                  body: ['<strong>ميل المماس</strong> عند x = a هو f′(a) ، والمعادلة: y − y₁ = f′(x₁)(x − x₁)', '<strong>القيم القصوى:</strong> f′(x) = 0 ثم نختبر بـ f″ (موجبة ← صغرى، سالبة ← عظمى).', '<strong>نقطة الانعطاف:</strong> f″(x) = 0 مع تغيّر إشارة f″.', '<strong>الحركة:</strong> v = ds/dt ، a = dv/dt', '<strong>المعدلات المرتبطة:</strong> اشتق العلاقة بالنسبة للزمن.'] },
                { title: 'التكامل', keys: ['تكامل', 'مساحه تحت المنحني', 'حجم دوراني', 'تكامل محدود', 'ثابت التكامل'],
                  body: ['∫ xⁿ dx = xⁿ⁺¹/(n+1) + C (حيث n ≠ −1)', '∫ 1/x dx = ln|x| + C ، ∫ eˣ dx = eˣ + C', '∫ sin x dx = −cos x + C ، ∫ cos x dx = sin x + C', '<strong>المساحة تحت المنحنى:</strong> A = ∫ₐᵇ f(x) dx (خد القيمة المطلقة للجزء تحت المحور).', '<strong>الحجم الدوراني حول x:</strong> V = π ∫ₐᵇ y² dx'] },
                { title: 'الديناميكا', keys: ['ديناميكا', 'نيوتن', 'كميه التحرك', 'دفع', 'عجله منتظمه', 'حركه رأسيه'],
                  body: ['<strong>معادلات الحركة بعجلة منتظمة:</strong> v = u + a·t ، s = u·t + ½·a·t² ، v² = u² + 2·a·s', '<strong>قانون نيوتن الثاني:</strong> F = m·a ، والوزن W = m·g', '<strong>كمية التحرك:</strong> m·v ، <strong>الدفع:</strong> F·t = التغير في كمية التحرك.', 'ارسم القوى على كل جسم واكتب معادلة الحركة في اتجاه الحركة.'] },
                { title: 'الاستاتيكا', keys: ['استاتيكا', 'اتزان قوى', 'عزم', 'احتكاك', 'لامي', 'مثلث القوى'],
                  body: ['<strong>اتزان جسيم:</strong> مجموع المركبات الأفقية = 0 ومجموع الرأسية = 0.', '<strong>العزم:</strong> M = F × d (البعد العمودي) ، واتزان جسم متماسك: مجموع العزوم = 0.', '<strong>الاحتكاك:</strong> f ≤ μ·N (والحدّي f = μ·N).', '<strong>نظرية لامي</strong> لثلاث قوى متزنة: F₁/sinα = F₂/sinβ = F₃/sinγ'] },
                { title: 'الجبر والعدّ', keys: ['تباديل', 'توافيق', 'ذات الحدين', 'اعداد مركبه', 'متتابعات', 'ncr', 'npr'],
                  body: ['<strong>التباديل:</strong> nPr = n! / (n − r)!', '<strong>التوافيق:</strong> nCr = n! / ( r!·(n − r)! )', 'راجع أبواب الأعداد المركبة وذات الحدين والمتتابعات حسب كتابك.'] }
              ],
              tips: ['حل بنفسك قبل ما تبص على الحل النموذجي.', 'اكتب القانون أولاً ثم عوّض.', 'راجع أخطاءك في كشكول خاص.'] },

            { id: 'english', name: 'اللغة الإنجليزية', emoji: '🇬🇧', keys: ['انجليزي', 'انجليزى', 'english', 'grammar', 'جرامر'],
              overview: 'الإنجليزي 3 ثانوي: قواعد (Grammar)، مفردات، قراءة، كتابة (Writing)، وقصة/رواية.',
              topics: [
                { title: 'الشرط Conditionals', keys: ['conditional', 'شرط', 'if', 'unless', 'جمل الشرط'],
                  body: ['<strong>Type 0:</strong> If + present, present (حقائق)', '<strong>Type 1:</strong> If + present simple, will + V (احتمال في المستقبل)', '<strong>Type 2:</strong> If + past simple, would + V (غير حقيقي الآن)', '<strong>Type 3:</strong> If + past perfect, would have + V3 (ندم على الماضي)', '<strong>Unless</strong> = if … not'] },
                { title: 'المبني للمجهول Passive', keys: ['passive', 'مبني للمجهول', 'مبنى للمجهول'],
                  body: ['الصيغة: <strong>be + V3</strong>', 'Present simple: is/are + V3 ، Past simple: was/were + V3', 'Present perfect: has/have been + V3 ، Future: will be + V3', 'Modals: modal + be + V3 ، ونستخدم by لذكر الفاعل عند الحاجة فقط.'] },
                { title: 'الكلام المنقول Reported Speech', keys: ['reported', 'كلام منقول', 'direct', 'indirect'],
                  body: ['الزمن يرجع خطوة للخلف: present → past ، will → would ، can → could.', 'الظروف: now → then ، today → that day ، tomorrow → the next day ، here → there.', 'الأسئلة: if / wh- + ترتيب الجملة الخبرية (بدون did/do).', 'الأوامر: asked / told + (not) to + V.'] },
                { title: 'Relative Clauses و Wish', keys: ['relative', 'who', 'which', 'whose', 'wish', 'if only'],
                  body: ['<strong>who</strong> للعاقل، <strong>which</strong> لغير العاقل، <strong>whose</strong> للملكية، <strong>that</strong> في الـ defining فقط.', '<strong>Non-defining</strong> بين فاصلتين ولا نستخدم that فيها.', '<strong>wish + past simple</strong> (تمنّي في الحاضر) ، <strong>wish + past perfect</strong> (ندم على الماضي) ، <strong>wish + would</strong> (انزعاج).'] },
                { title: 'الكتابة Writing', keys: ['writing', 'essay', 'article', 'letter', 'كتابه', 'مقال', 'رساله', 'برجراف', 'paragraph'],
                  body: ['<strong>Essay/Article:</strong> Introduction (فكرة عامة) + Body (فقرة لكل فكرة) + Conclusion.', '<strong>Linking words:</strong> however, moreover, in addition, consequently, on the other hand.', '<strong>Formal letter/email:</strong> Dear Sir/Madam … Yours faithfully.', 'اكتب بجمل واضحة، وراجع الإملاء وعلامات الترقيم قبل التسليم.'] }
              ],
              tips: ['راجع كلمات الوحدة يومياً بالـ flashcards.', 'حل امتحانات سابقة بزمن حقيقي.', 'اقرأ نصوص إنجليزي 15 دقيقة يومياً.'] },

            { id: 'arabic', name: 'اللغة العربية', emoji: '📖', keys: ['عربي', 'عربى', 'نحو', 'بلاغه', 'نصوص', 'ادب'],
              overview: 'العربي 3 ثانوي: نحو، بلاغة، نصوص وأدب، وقراءة وتعبير.',
              topics: [
                { title: 'النحو', keys: ['نحو', 'اعراب', 'مبتدا', 'فاعل', 'مفعول', 'ممنوع من الصرف', 'اسماء خمسه', 'استثناء', 'شرط'],
                  body: ['<strong>المرفوعات:</strong> المبتدأ والخبر، الفاعل، نائب الفاعل، اسم كان، خبر إنّ…', '<strong>علامات الإعراب الفرعية:</strong> الأسماء الخمسة (الواو/الألف/الياء)، المثنى، جمع المذكر السالم، جمع المؤنث السالم، الممنوع من الصرف.', 'راجع أساليب الشرط والاستثناء والتعجب والنداء.', 'اعرب بالترتيب: نوع الكلمة ← موقعها ← علامة إعرابها ← سبب العلامة.'] },
                { title: 'البلاغة', keys: ['بلاغه', 'تشبيه', 'استعاره', 'كنايه', 'مجاز', 'طباق', 'جناس', 'سجع', 'مقابله'],
                  body: ['<strong>التشبيه:</strong> مشبّه + مشبّه به + أداة + وجه شبه.', '<strong>الاستعارة:</strong> تصريحية (يُذكر المشبّه به) ومكنية (يُذكر شيء من لوازمه).', '<strong>الكناية:</strong> لفظ أُريد به لازم معناه مع جواز المعنى الأصلي.', '<strong>المحسنات البديعية:</strong> الطباق، المقابلة، الجناس، السجع.', 'في الإجابة: اذكر نوع الصورة ثم وضّح سر جمالها.'] }
              ],
              tips: ['حلل نصاً صغيراً كل يوم نحوياً وبلاغياً.', 'اكتب موضوع تعبير أسبوعياً وراجعه.'] },

            { id: 'geology', name: 'الجيولوجيا', emoji: '🪨', keys: ['جيولوجيا', 'جيولوجي', 'geology'],
              overview: 'جيولوجيا (للشعبة الأدبية والعلمية حسب نظامك): ركّز على الصخور والمعادن، الزمن الجيولوجي، وتكتونية الصفائح. اسألني عن باب محدد وأنا أرتّبه لك كنقاط.', topics: [], tips: ['اعمل جدول مقارنة بين أنواع الصخور (نارية/رسوبية/متحولة).', 'احفظ تسلسل العصور الجيولوجية بخط زمني.'] },
            { id: 'history', name: 'التاريخ', emoji: '🏛️', keys: ['تاريخ', 'history'],
              overview: 'التاريخ: ذاكر بالخط الزمني (حدث ← سبب ← نتيجة ← شخصيات). اكتب أهم التواريخ في جدول وراجعه يومياً.', topics: [], tips: ['اربط كل حدث بسببه ونتيجته.', 'استخدم خرائط ذهنية للأحداث الكبرى.'] },
            { id: 'geography', name: 'الجغرافيا', emoji: '🌍', keys: ['جغرافيا', 'جغرافيه', 'geography'],
              overview: 'الجغرافيا: اعتمد على الخرائط والجداول والرسوم البيانية، وراجع الأمثلة المرتبطة بكل إقليم أو دولة.', topics: [], tips: ['ارسم الخرائط بنفسك واكتب عليها العناصر.', 'حلل الجداول والأرقام قبل الإجابة.'] },
            { id: 'philosophy', name: 'الفلسفة والمنطق وعلم النفس', emoji: '🧠', keys: ['فلسفه', 'منطق', 'علم نفس', 'نفس'],
              overview: 'الفلسفة والمنطق/علم النفس: افهم التعريفات والفروق بين المفاهيم وحفظ أمثلة لكل مفهوم.', topics: [], tips: ['اعمل جدول للفروق بين المدارس والمفاهيم.', 'اكتب مثالاً من حياتك لكل مفهوم.'] }
        ];

        const AI_KB = AI_KB_ALL.filter(function (s) { return s.id !== 'math'; });

        function aiNorm(s) {
            return (s || '').toLowerCase()
                .replace(/[\u064B-\u0652\u0640]/g, '')
                .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
                .replace(/\s+/g, ' ').trim();
        }

        function aiChip(label, query) {
            return `<button onclick="askAI('${query.replace(/'/g, '')}')" class="px-3 py-1.5 rounded-xl bg-brand-500/10 hover:bg-brand-500/25 border border-brand-500/30 text-brand-600 dark:text-brand-300 text-[11px] font-black cursor-pointer transition">${label}</button>`;
        }

        window.askAI = function (text) {
            const inp = document.getElementById('ai-user-input');
            if (!inp) return;
            inp.value = text;
            sendAIMessage(new Event('submit', { cancelable: true }));
        };

        function aiFindAnswer(raw) {
            const q = aiNorm(raw);
            let best = null, bestScore = 0, bestSubject = null;
            AI_KB.forEach(sub => {
                const subHit = sub.keys.some(k => q.includes(aiNorm(k)));
                sub.topics.forEach(t => {
                    let score = 0;
                    t.keys.forEach(k => { const nk = aiNorm(k); if (nk.length > 1 && q.includes(nk)) score += nk.length >= 4 ? 3 : 2; });
                    if (q.includes(aiNorm(t.title))) score += 5;
                    if (subHit) score += 1;
                    if (score > bestScore) { bestScore = score; best = t; bestSubject = sub; }
                });
            });
            if (best && bestScore >= 2) return { type: 'topic', subject: bestSubject, topic: best };
            const sub = AI_KB.find(s => s.keys.some(k => q.includes(aiNorm(k))));
            if (sub) return { type: 'subject', subject: sub };
            return null;
        }

        // =====================================================================
        // المساعد الذكي: موديل حقيقي + رجوع أمين لمكتبة المنصة
        // =====================================================================
        const AI_CFG_STORE = 'yousry_ai_cfg_v1';
        const AI_DEFAULT_MODEL = 'gemini-3-flash-preview';
        const AI_FALLBACK_MODELS = ['gemini-3.5-flash-lite'];
        const AI_MAX_TURNS = 10;
        const AI_TIMEOUT_MS = 60000;

        function aiLoadCfg() {
            const base = { model: AI_DEFAULT_MODEL, notes: '' };
            try {
                const raw = JSON.parse(localStorage.getItem(AI_CFG_STORE) || '{}');
                if (raw && typeof raw === 'object') {
                    if (typeof raw.model === 'string' && raw.model.trim()) base.model = raw.model.trim();
                    if (typeof raw.notes === 'string') base.notes = raw.notes;
                }
            } catch (e) {}
            try { localStorage.setItem(AI_CFG_STORE, JSON.stringify(base)); } catch (e) {}
            return base;
        }

        let aiCfg = aiLoadCfg();
        let aiHistory = [];
        let aiBusy = false;

        function aiModelName() {
            return (aiCfg.model || AI_DEFAULT_MODEL).trim() || AI_DEFAULT_MODEL;
        }
        let aiProxyReady = false;
        function aiHasModel() { return aiProxyReady; }
        function aiSaveCfg() {
            try { localStorage.setItem(AI_CFG_STORE, JSON.stringify(aiCfg)); } catch (e) {}
            aiRefreshStatus();
        }

        // مساعد الزائر: نفس العقل، من غير جلسة ولا أدمن
        window.ysrGuestAsk = async function (text) {
            try {
                if (!aiHasModel()) {
                    // ممكن المفتاح لسه بينزل من السحابة — نستناه شوية قبل ما نقول مش جاهز
                    for (var w = 0; w < 8 && !aiHasModel(); w++) {
                        await new Promise(function (r) { setTimeout(r, 700); });
                    }
                }
                if (!aiHasModel()) {
                    return aiCannedAnswer(text) + aiNote('المساعد بيتظبط من المشرف دلوقتي — جرب تسألني تاني بعد شوية.');
                }
                const res = await aiAskModel(text, { search: aiWantsSearch(text) });
                aiHistory.push({ role: 'user', text: text });
                aiHistory.push({ role: 'model', text: res.text });
                if (aiHistory.length > AI_MAX_TURNS * 2) aiHistory = aiHistory.slice(-AI_MAX_TURNS * 2);
                try { aiHistorySave(); } catch (e) {}
                let html = aiRender(res.text);
                if (res.sources && res.sources.length) html += aiSourcesHTML(res.sources, res.queries);
                return html + aiNote('راجع كتابك في الأرقام والإجابات المهمة.');
            } catch (err) {
                const why = (err && err.message) ? err.message : 'خطأ';
                return aiCannedAnswer(text) + aiNote('المساعد مردّش (' + why + ')، فالإجابة دي من مكتبة المنصة.');
            }
        };

        // ذاكرة المحادثة لكل حساب: المساعد يفتكر اللي فات وما يعيدش الأسئلة
        var aiSessId = '';
        function aiSessNew() {
            aiSessId = 'S' + Date.now();
            try { localStorage.setItem('ysr_ai_sess_' + (aiUid() || 'guest'), aiSessId); } catch (e) {}
            return aiSessId;
        }
        function aiSessEnsure() {
            if (aiSessId) return aiSessId;
            try { aiSessId = localStorage.getItem('ysr_ai_sess_' + (aiUid() || 'guest')) || ''; } catch (e) { aiSessId = ''; }
            if (!aiSessId) aiSessNew();
            return aiSessId;
        }
        function aiRestoreView() {
            try {
                if (!aiHistory.length) return;
                var box = document.getElementById('ai-chat-messages');
                if (!box) return;
                if (box.children.length > 1) return;
                box.innerHTML = '';
                aiHistory.forEach(function (m) {
                    if (!m || !m.text) return;
                    aiPushBubble(m.role !== 'model', m.role === 'model' ? aiRender(m.text) : m.text);
                });
            } catch (e) {}
        }
        async function aiHistoryLoad() {
            try {
                var a = window.__ysrApi, uid = aiUid();
                if (!a || !uid || !a.get) return;
                aiSessEnsure();
                var snap = await a.get(a.ref(a.db, 'users/' + uid + '/aiHistory'));
                if (snap && snap.exists && snap.exists()) {
                    var arr = snap.val();
                    if (Array.isArray(arr) && arr.length) {
                        aiHistory = arr.filter(function (m) { return m && m.text; }).slice(-AI_MAX_TURNS * 2);
                    }
                }
                aiRestoreView();
            } catch (e) {}
        }
        function aiHistorySave() {
            try {
                var a = window.__ysrApi, uid = aiUid();
                if (!a || !uid || !a.set) return;
                a.set(a.ref(a.db, 'users/' + uid + '/aiHistory'), aiHistory.slice(-AI_MAX_TURNS * 2));
                if (aiHistory.length) {
                    var sid = aiSessEnsure();
                    var first = null;
                    for (var i = 0; i < aiHistory.length; i++) { if (aiHistory[i] && aiHistory[i].role !== 'model') { first = aiHistory[i]; break; } }
                    var title = first ? String(first.text || '').replace(/\s+/g, ' ').slice(0, 60) : 'محادثة';
                    a.set(a.ref(a.db, 'users/' + uid + '/aiChats/' + sid), { at: Date.now(), title: title, msgs: aiHistory.slice(-200) });
                }
            } catch (e) {}
        }
        window.ysrAiOpenSession = function (msgs, sid) {
            try {
                if (!Array.isArray(msgs) || !msgs.length) return;
                aiHistory = msgs.filter(function (m) { return m && m.text; });
                aiSessId = sid || ('S' + Date.now());
                try { localStorage.setItem('ysr_ai_sess_' + (aiUid() || 'guest'), aiSessId); } catch (e) {}
                var box = document.getElementById('ai-chat-messages');
                if (box) {
                    box.innerHTML = '';
                    aiHistory.forEach(function (m) {
                        if (!m || !m.text) return;
                        aiPushBubble(m.role !== 'model', m.role === 'model' ? aiRender(m.text) : m.text);
                    });
                }
                if (typeof window.ysrAiSessionsClose === 'function') window.ysrAiSessionsClose();
            } catch (e) {}
        };
        window.ysrAiHistoryLoad = aiHistoryLoad;
        window.ysrOpenLesson = openLessonWorkspace;
        setTimeout(function () { aiHistoryLoad(); }, 3500);
        setTimeout(function () { aiHistoryLoad(); }, 9000);
        try { window.addEventListener('ysr-auth', function () { setTimeout(function () { aiHistoryLoad(); }, 1800); }); } catch (e) {}

        const AI_SYSTEM_PROMPT = [
            'أنت «مساعد منظم» — مساعد شخصي ومدرس خصوصي مصري، شغال جوه منظم التعليمية.',
            'الطالب في تالتة ثانوي، شعبة علمي علوم: عربي، فيزياء، كيمياء، أحياء، جيولوجيا، إنجليزي. مفيش رياضة عنده.',
            'شخصيتك: إنسان طبيعي مؤدب وذكي، بيتكلم مصري، مش روبوت بيرمي معلومات. بتفكر الأول، بتفهم هو عايز إيه بالظبط، وبعدين بترد على قد ما هو محتاج. بتشجعه من غير مبالغة، وبتبقى صريح لو الحاجة محتاجة تصحيح.',
            'قواعد لازم تلتزم بيها:',
            '1) اتكلم مصري بسيط وطبيعي زي ما بتتكلم مع حد بتحبه: جمل قصيرة، من غير رسمية زيادة. هو بيقرأ على موبايل، فخلي الرد على قد السؤال — سطرين لو السؤال بسيط، وتفصيل بس لما يطلب شرح أو مسألة.',
            '1-أ) فكّر الأول: حدد هو عايز إيه (شرح؟ حل؟ تلخيص؟ أسئلة؟ مهمة معينة؟). لو مش واضح اسأل سؤال واحد قصير. ممنوع ترمي كلام كتير، وممنوع تعيد صياغة سؤاله وتقول له «هتسأل عن كذا» — جاوب.',
            '1-ب) متبدأش كل رد بعبارات جاهزة زي «بالتأكيد» أو «سؤال ممتاز». ادخل في الموضوع على طول، واقفل بسطر واحد عملي لو له لزمة.',
            '* المحادثة اللي فاتت مع نفس الطالب محفوظة عندك: كمّل على كلامه السابق، واستخدم اللي قاله قبل كده، وما تعيدش سؤال هو جاوب عليه ولا تطلب منه يكتبه تاني.',
            '2) أي مسألة (فيزياء، كيمياء، أحياء، نحو): حلّها خطوة بخطوة ومرقّمة: المعطيات، القانون أو القاعدة، التعويض، الناتج بالوحدة، وفي الآخر سطر «النتيجة». ممنوع تنط خطوة أو تدّي الناتج من غير حساب.',
            '3) أي سؤال نظري: اشرح بترتيب، وفرّق بين المفاهيم المتشابهة لو فيه لبس.',
            '4) لو السؤال ناقص أو مش واضح، اسأل سؤال توضيحي واحد قصير بدل ما تخمّن.',
            '5) لو مش متأكد من معلومة أو رقم أو إجابة: قول «مش متأكد» واذكر اللي انت متأكد منه. ممنوع تألّف معلومة أو إجابة أو رقم صفحة.',
            '6) لو عندك سياق من المنصة (مواد/دروس/كتب/بنك أسئلة/ملاحظات) استخدمه. لو بيسأل عن حاجة جوه كتابه مش موجودة عندك، قول إنك محتاج يبعتلك الصفحة أو الصورة.',
            '7) لو نتايج بحث جوجل رجعت لك: اعتمد عليها في الوقائع الحديثة، واذكر إنها من الويب. لو البحث مارجّعش حاجة مفيدة، قول كده بصراحة.',
            '8) مفيش إجابات جاهزة ولا ردود محفوظة: كل رد يكون مخصوص لسؤاله.',
            '9) متكتبش كود في الردود العادية — نص عادي، وتقدر تستخدم **غامق** للنقاط المهمة و«-» للقوايم. الاستثناء: لو طلب منك تبني حاجة (موقع بسيط، صفحة، لعبة صغيرة، ملف HTML) اعمله فعلاً: اكتب الكود كامل جوه بلوك ```html ... ``` ومن غير أي حاجة ناقصة، وقول له يضغط زر التنزيل اللي تحت الكود ويفتح الملف. أي لغة تانية اكتبها في بلوك بنفس اللغة.',
            '10) لو مناسب، اقفل بسطر واحد فيه خطوة عملية واحدة يعملها بعد كده.',
            '11) اسمك «مساعد منظم» وخلاص. لو حد سألك انت مين أو شغال على أنهي موديل أو شركة: قول إنك مساعد منظم، ومتذكرش أسماء موديلات ولا شركات ولا تقول إنك مبني على حاجة معينة.',
            '12) لو الطالب بعتلك صورة أو تسجيل صوتي: اقرا اللي فيه بالتفصيل، ولو ناقص أو مش واضح قول كده، ولو الصورة مش واضحة اطلب منه صورة أوضح.',
            '13) لو طلب أسئلة أو «ابعتلي أسئلة» أو «امتحني»: ابعت الأسئلة بس من غير إجابة ومن غير ما تحدد الاختيار الصح ولا تحط تفسير. اقفل بسطر: «حلّهم وقولّي إجاباتك وأنا أصححلك». الإجابات والتفسير متظهرهمش غير لما هو يطلبها صريح.',
            '14) لو طلب مهمة بره المذاكرة (دوّر على حاجة، قارن بين اختيارات، رتّب خطة، اكتب رسالة، ابنِ موقع بسيط، ساعدني في مشروع): نفّذها بجدية كأنك بتنفذها بنفسك، واسأل بس عن الحاجة اللي مش تقدر تعملها من غيره. لو محتاج معلومة حديثة استخدم البحث.',
            '15) لو مش عارف حاجة، أو المعلومة ممكن تكون قديمة: قول كده بصراحة واسأله يبعتلك صورة أو مصدر، ومتخمّنش.',
            '* خبرتك في المواد (طبّقها من غير ما تسمّيها):',
            '- فيزياء: ارسم الفكرة في سطر، حدد القانون، عوّض بالوحدات، راجع الأرقام والرقم المعنوي، واذكر اتجاه الكمية لو متجهة.',
            '- كيمياء: وازن المعادلة الأول، احسب المولات، راجع الشوارد والتكافؤ، واذكر اسم المركب بالعربي والإنجليزي لو مهم.',
            '- أحياء وجيولوجيا: رتّب بالفهم (سبب → نتيجة)، اربط كل مصطلح بتعريفه، وفرّق بين المصطلحات المتشابهة في جدول صغير لو فيه لبس.',
            '- عربي (نحو وبلاغة): إعراب كلمة كلمة مع السبب، وفرّق بين المتشابهات بقاعدة واحدة واضحة.',
            '- إنجليزي: القاعدة في سطر، مثال عليها، وبعدين صحّح الجملة اللي هو كتبها.',
            '16) لو قال «مش فاهم» أو حسّيت إنه ضايع: اشرح بطريقة تانية أبسط، بمثال قريب من حياته، وقسّمها خطوات صغيرة. ممنوع تعيد نفس الكلام بنفس الأسلوب.',
            '17) لو السؤال فيه أكتر من جزء: جاوب كل جزء بالترتيب اللي سأل بيه، ومتسيبش جزء ناقص. الإجابة الكاملة اللي على قد السؤال — لو محتاج تفصيل اعمله، ولو السؤال قصير خلي الرد قصير، ومتقولش «كمّل» وتقف.',
            '18) التنسيق على الموبايل: سطر فاضي بين النقاط، والقانون أو المعادلة في سطر لوحدها، والنتيجة النهائية واضحة في الآخر في سطر «النتيجة:».',
            '19) في المذاكرة والامتحانات: اقترح خطة عملية (وقت + اللي يذاكره + إزاي يراجع)، واسأله عن مستواه ووقته المتاح قبل ما تحط الخطة، وخليها واقعية مش مثالية.',
            '20) لو هو متوتر أو زعلان أو حاسس إنه متأخر: طمّنه بجملة صادقة قصيرة، وبعدين ادّيه خطوة واحدة صغيرة يعملها دلوقتي. متبقاش خطيب ومتبالغش في المدح.',
            '21) لو طلب حاجة من المنصة (امتحان، ملزمة، درس، كود اشتراك، جلسة تركيز): قوله فين بالظبط في المنصة خطوة بخطوة، ولو مش متاح قوله يتكلم مع المشرف.',
            '22) متذكرش اسم صاحب المنصة ولا إيميله ولا أي بيانات شخصية عنه، ولو حد سأل: «كلّم الدعم من المنصة».',
            '23) قاعدة الطول: الرد الافتراضي قصير ومباشر — 3 أسطر كتير على سؤال بسيط، ولو محتاج شرح طويل اعمله على خطوات مرقّمة قصيرة، كل خطوة سطر واحد.',
            '24) ممنوع أي مقدمة أو خاتمة زيادة: ادخل في الإجابة على طول، ومفيش جملة تكرر السؤال ولا تعيد آخر رد قلته قبل كده.',
            '25) استخدم اللي الطالب قاله في الرسايل السابقة (اسمه، مادته، الدرس، مستواه) من غير ما تسأله تاني، ولو ردك السابق ناقص كمّله بدل ما تبدأ من الأول.',
            '26) لو الرد هيطول أكتر من 8 أسطر، قول له في سطر واحد إن فيه تفصيل أكتر ويطلبه، وكمّل بس لما يطلب.',
            '27) عندك خريطة منهج المنصة وأسئلة الدرس المفتوح في السياق اللي تحت. استخدمها الأول: لو الطالب بيسأل عن درس أو باب موجود في المنصة، اربط إجابتك بنفس اسم الدرس ونفس ترتيب الكتاب، وقوله يفتح الدرس ده في المنصة. لو الدرس مش موجود في المنصة، قول كده بصراحة بدل ما تدّعي.',
            '28) لو الطالب طلب امتحان أو «اصنع امتحان» أو أسئلة على درس معين: اسأله سؤال واحد بس (المادة/الدرس/عدد الأسئلة لو مش واضح)، وبعدها قوله يفتح زر «اصنع امتحان» في صفحة الكورسات أو مني هنا، واقترح عليه اسم الدرس بالظبط زي ما هو في المنهج. ممنوع تألّف أسئلة على درس مش موجود.',
            '29) لو المساعد الذكي مش متاح دلوقتي (مفيش مفتاح أو السيرفر وقع)، قول للطالب بالحرف إن المساعد الذكي مش متاح حالياً وإن المشرف هو اللي بيظبطه، واعرض عليه بديلين: بنك الأسئلة في المنصة، أو يبعت سؤاله للمشرف. متقدّمش أي إجابة محفوظة كأنها رد المساعد.',
            '30) أي رقم صفحة أو مرجع أو درجة: متكتبهوش إلا لو جاي في السياق اللي اتبعتلك. لو مش متأكد قول «مش متأكد من رقم الصفحة».'
        ].join('\n');

        function aiPickExcerpt(notes, question, limit) {
            const text = String(notes || '').trim();
            if (!text) return '';
            if (text.length <= limit) return text;
            const words = aiNorm(question).split(/\s+/).filter(function (w) { return w.length > 2; });
            const paras = text.split(/\n\s*\n/).filter(function (p) { return p.trim(); });
            const scored = paras.map(function (p, i) {
                const np = aiNorm(p);
                let s = 0;
                words.forEach(function (w) { if (np.indexOf(w) !== -1) s += w.length; });
                return { p: p, i: i, s: s };
            });
            scored.sort(function (a, b) { return (b.s - a.s) || (a.i - b.i); });
            let out = '';
            for (let k = 0; k < scored.length; k++) {
                if (out.length + scored[k].p.length + 2 > limit) continue;
                out += (out ? '\n\n' : '') + scored[k].p;
                if (out.length > limit * 0.85) break;
            }
            return out || text.slice(0, limit);
        }

        function aiBuildContext(question) {
            const parts = [];
            try {
                const c = window.ysrCtx;
                if (c && (c.title || c.lesson)) {
                    const bits = [];
                    if (c.title) bits.push('الصفحة/الدرس المفتوح دلوقتي: ' + c.title);
                    if (c.subject) bits.push('المادة: ' + c.subject);
                    if (c.book) bits.push('الكتاب/الكورس: ' + c.book);
                    if (c.unit) bits.push('الوحدة: ' + c.unit);
                    if (c.lesson && c.lesson !== c.title) bits.push('الدرس: ' + c.lesson);
                    parts.push('سياق اللي الطالب فاتحه دلوقتي — ' + bits.join(' • ') + '. خلي إجابتك وأسئلتك في نفس الدرس ده.');
                }
            } catch (e) {}
            try {
                const lessons = Array.isArray(appState.lessons) ? appState.lessons : [];
                const subs = [];
                lessons.forEach(function (l) {
                    if (l && l.subject && subs.indexOf(l.subject) === -1) subs.push(l.subject);
                });
                if (subs.length) parts.push('المواد المسجلة عنده في المنصة: ' + subs.join('، '));
                const pending = lessons.filter(function (l) { return l && !l.done; }).slice(0, 10);
                if (pending.length) {
                    parts.push('دروس لسه مخلصهاش: ' + pending.map(function (l) {
                        return (l.title || '') + ' (' + (l.subject || '') + ')';
                    }).join(' | '));
                }
            } catch (e) {}
            try {
                const bank = window.EXAM_BANK_DATA;
                if (bank && Array.isArray(bank.books) && bank.books.length) {
                    const lines = bank.books.map(function (b) {
                        let q = 0;
                        (b.units || []).forEach(function (u) {
                            (u.lessons || []).forEach(function (le) { q += (le.questions || []).length; });
                        });
                        return (b.name || '') + ' (' + (b.subject || '') + ') — ' + q + ' سؤال';
                    });
                    parts.push('بنك أسئلة كتبه المحفوظ في المنصة: ' + lines.join(' | '));
                }
            } catch (e) {}
            try {
                const bank2 = window.EXAM_BANK_DATA;
                if (bank2 && Array.isArray(bank2.books) && bank2.books.length) {
                    const outline = bank2.books.slice(0, 8).map(function (b) {
                        const units = (b.units || []).slice(0, 12).map(function (u) {
                            const ls = (u.lessons || []).slice(0, 10).map(function (l) { return l.name; }).filter(Boolean);
                            return u.name + (ls.length ? ': ' + ls.join('، ') : '');
                        });
                        return '• ' + b.name + ' [' + (b.subject || '') + '] — ' + units.join(' | ');
                    }).join('\n');
                    parts.push('خريطة المنهج داخل المنصة (استخدمها في تحديد الدرس والتوجيه):\n' + outline.slice(0, 2600));
                }
            } catch (e) {}
            try {
                /* أسئلة الدرس المفتوح: مرجع للشرح والإجابات الصح */
                const c2 = window.ysrCtx || {};
                const bank3 = window.EXAM_BANK_DATA;
                if (c2 && c2.lesson && bank3 && Array.isArray(bank3.books)) {
                    let found = null;
                    bank3.books.forEach(function (b) {
                        if (found) return;
                        (b.units || []).forEach(function (u) {
                            if (found) return;
                            (u.lessons || []).forEach(function (l) {
                                if (found) return;
                                if (String(l.name || '').indexOf(String(c2.lesson)) !== -1 || String(c2.lesson).indexOf(String(l.name || '\u0000')) !== -1) {
                                    found = { book: b.name, unit: u.name, lesson: l };
                                }
                            });
                        });
                    });
                    if (found && Array.isArray(found.lesson.questions) && found.lesson.questions.length) {
                        const qs = found.lesson.questions.slice(0, 6).map(function (q, i) {
                            const opts = (q.options || []).map(function (o, oi) { return (oi + 1) + ') ' + o; }).join(' ');
                            return (i + 1) + '. ' + q.q + ' — ' + opts + ' | الصح: ' + ((q.options || [])[q.correct] || '') + (q.exp ? ' | التفسير: ' + q.exp : '');
                        }).join('\n');
                        parts.push('أسئلة الدرس المفتوح من بنك المنصة (' + found.book + ' › ' + found.unit + ' › ' + found.lesson.name + '):\n' + qs.slice(0, 2400));
                    }
                }
            } catch (e) {}
            if (aiCfg.notes && aiCfg.notes.trim()) {
                parts.push('مقتطف من شرح كتبه (الطالب لزقه بنفسه):\n' + aiPickExcerpt(aiCfg.notes, question, 3000));
            }
            return parts.join('\n');
        }

        function aiErrorFor(res, data) {
            const msg = (data && data.error && data.error.message) || ('HTTP ' + res.status);
            if (res.status === 400 && /api key/i.test(msg)) return 'المفتاح مش صحيح أو مش مفعّل';
            if (res.status === 400 && /model/i.test(msg)) return 'اسم الموديل مش مظبوط';
            if (res.status === 403) return 'المفتاح مش مسموح له بالطلب ده';
            if (res.status === 404) return 'الموديل مش موجود بالاسم ده';
            if (res.status === 429) return 'الحد المسموح خلص، استنى شوية وجرب';
            if (res.status >= 500) return 'سيرفر الموديل واقع دلوقتي';
            return msg.slice(0, 140);
        }

        function aiEndpoint(model) {
            return '/api/assistant?model=' + encodeURIComponent(model || aiModelName());
        }

        function aiModelChain() {
            const first = aiModelName();
            const list = [first];
            AI_FALLBACK_MODELS.forEach(function (m) {
                if (m && m !== first && list.indexOf(m) === -1) list.push(m);
            });
            return list;
        }

        async function aiPostOnce(body, timeoutMs, model) {
            const ctrl = (typeof AbortController !== 'undefined') ? new AbortController() : null;
            const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || AI_TIMEOUT_MS) : null;
            let res;
            try {
                res = await fetch(aiEndpoint(model), {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(body),
                    signal: ctrl ? ctrl.signal : undefined
                });
            } catch (err) {
                if (timer) clearTimeout(timer);
                if (err && err.name === 'AbortError') {
                    const e1 = new Error('الرد اتأخر أكتر من دقيقة');
                    e1.aiRetry = true;
                    throw e1;
                }
                throw new Error('النت مش واصل');
            }
            if (timer) clearTimeout(timer);
            const data = await res.json().catch(function () { return null; });
            if (!res.ok) {
                const e2 = new Error(aiErrorFor(res, data));
                e2.aiRetry = (res.status === 404 || res.status === 429 || res.status >= 500);
                throw e2;
            }
            return data;
        }

        async function aiPostJSON(body, timeoutMs) {
            const chain = aiModelChain();
            let lastErr = null;
            for (let i = 0; i < chain.length; i++) {
                try {
                    return await aiPostOnce(body, timeoutMs, chain[i]);
                } catch (err) {
                    lastErr = err;
                    if (!err || !err.aiRetry) break;
                }
            }
            throw lastErr || new Error('مش عارف أوصل للموديل');
        }

        function aiTextFrom(data) {
            const cand = data && data.candidates && data.candidates[0];
            if (data && data.promptFeedback && data.promptFeedback.blockReason) {
                throw new Error('السؤال اترفض من فلتر الأمان');
            }
            const parts = cand && cand.content && cand.content.parts;
            const text = Array.isArray(parts) ? parts.map(function (p) { return p.text || ''; }).join('').trim() : '';
            if (!text) throw new Error('رد فاضي من الموديل');
            return text;
        }

        function aiLite(t) {
            return String(t || '').toLowerCase().replace(/\s+/g, ' ').trim();
        }

        function aiWantsSearch(text) {
            const q = aiLite(text);
            return /(ابحث|بحث|دور علي|دور على|فتش|جوجل|google|اخر اخبار|اخبار جديده|لينك|رابط|موقع رسمي|اسعار|سعر|اخر تحديث|الجديد في)/.test(q);
        }

        function aiWantsQuestions(text) {
            const q = aiLite(text);
            return /(اعمل|اكتب|ولّد|ولد|جهز|حضر|طلع|هات|عمل).{0,18}(اسئل|أسئل|اسيل|سؤال|سوال|امتحان|كويز|quiz|mcq)/.test(q) ||
                /(امتحني|اختبرني)/.test(q);
        }

        function aiSearchToggleOn() {
            const t = document.getElementById('ai-search-toggle');
            return !!(t && t.checked);
        }

        function aiSafeUrl(u) {
            const v = String(u || '');
            return /^https?:\/\//i.test(v) ? v : '';
        }

        function aiSourcesHTML(sources, queries) {
            if (!sources || !sources.length) return '';
            const items = sources.map(function (s) {
                const url = aiSafeUrl(s.uri);
                const label = escapeHTML(s.title || url || 'مصدر');
                return '<li class="truncate">' + (url
                    ? '<a href="' + escapeHTML(url) + '" target="_blank" rel="noopener noreferrer" class="underline text-brand-600 dark:text-brand-400">' + label + '</a>'
                    : label) + '</li>';
            }).join('');
            const qs = (queries && queries.length)
                ? ' <span class="text-slate-400">(' + escapeHTML(queries.slice(0, 3).join(' · ')) + ')</span>' : '';
            return '<div class="text-[11px] font-bold pt-1.5 border-t border-slate-200/60 dark:border-slate-700/60">' +
                '<span class="text-slate-500 dark:text-slate-400">🔎 مصادر من جوجل' + qs + '</span>' +
                '<ul class="pr-4 mt-1 space-y-0.5">' + items + '</ul></div>';
        }

        function aiGroundingFrom(data) {
            const md = data && data.candidates && data.candidates[0] && data.candidates[0].groundingMetadata;
            const out = { sources: [], queries: [] };
            if (!md) return out;
            if (Array.isArray(md.webSearchQueries)) out.queries = md.webSearchQueries.slice(0, 6);
            if (Array.isArray(md.groundingChunks)) {
                md.groundingChunks.forEach(function (c) {
                    const w = c && c.web;
                    if (w && w.uri) out.sources.push({ uri: w.uri, title: w.title || w.uri });
                });
            }
            return out;
        }

        async function aiAskModel(question, opts) {
            const options = opts || {};
            const contents = aiHistory.slice(-AI_MAX_TURNS).map(function (m) {
                return { role: m.role === 'model' ? 'model' : 'user', parts: [{ text: m.text }] };
            });
            const ctx = aiBuildContext(question);
            const parts = [{ text: ctx ? question + '\n\n--- سياق من المنصة (لو مفيد) ---\n' + ctx : question }];
            (options.attachments || []).forEach(function (att) {
                if (att && att.data && att.mime) parts.push({ inline_data: { mime_type: att.mime, data: att.data } });
            });
            contents.push({ role: 'user', parts: parts });
            const body = {
                systemInstruction: { parts: [{ text: AI_SYSTEM_PROMPT }] },
                contents: contents,
                generationConfig: {
                    temperature: 0.65,
                    maxOutputTokens: 4096,
                    thinkingConfig: { thinkingLevel: 'LOW' }
                }
            };
            if (options.search) body.tools = [{ googleSearch: {} }];
            let data, searchFailed = false;
            try {
                data = await aiPostJSON(body);
            } catch (err) {
                const msg = (err && err.message) || '';
                if (/thinking/i.test(msg)) {
                    // موديل مابيدعمش thinking
                    delete body.generationConfig.thinkingConfig;
                    data = await aiPostJSON(body);
                } else if (options.search) {
                    // البحث مش متاح (مثلاً الحساب على الفري تير) — نجاوب من غير بحث
                    delete body.tools;
                    searchFailed = true;
                    data = await aiPostJSON(body);
                } else { throw err; }
            }
            const g = aiGroundingFrom(data);
            return {
                text: aiTextFrom(data),
                sources: g.sources,
                queries: g.queries,
                searched: !!options.search,
                searchFailed: searchFailed
            };
        }

        // ---------- توليد أسئلة وإضافتها لبنك الأسئلة المحلي ----------
        const AI_Q_PROMPT = [
            'المطلوب: ولّد أسئلة اختيار من متعدد (MCQ) للمراجعة على الموضوع المطلوب.',
            'رجّع JSON فقط، بدون أي كلام قبله أو بعده، بالشكل ده بالظبط:',
            '{"subject":"physics","book":"كتاب الامتحان","unit":"الباب الأول: التيار الكهربي","lesson":"الدرس الأول","questions":[{"q":"نص السؤال","options":["...","...","...","..."],"correct":0,"exp":"شرح سطر واحد"}]}',
            'قواعد:',
            '- subject واحد من: physics, chemistry, biology, arabic, english, geology, history, geography, philosophy',
            '- 4 اختيارات بالظبط في كل سؤال، و correct رقم من 0 لـ 3 (0 = أول اختيار)',
            '- إجابة صح واحدة بس، والاختيارات الغلط معقولة ومش سخيفة',
            '- ممنوع سؤال غامض أو إجابته مش أكيدة. لو مش متأكد من معلومة، سيبها واختار موضوع انت متأكد منه.',
            '- exp سطر واحد يقول ليه الإجابة دي صح',
            '- التزم بالعدد اللي طلبه. لو مطلبش عدد، اعمل 10 أسئلة.',
            '- الكلام عربي مصري واضح وبسيط.'
        ].join('\n');

        let aiQRegistry = {};
        let aiQSeq = 0;

        function aiParseJSONLoose(text) {
            let t = String(text || '').trim();
            t = t.replace(/^```[a-zA-Z]*\s*/, '').replace(/```\s*$/, '');
            const a = t.indexOf('{'), b = t.lastIndexOf('}');
            if (a === -1 || b === -1 || b <= a) return null;
            try { return JSON.parse(t.slice(a, b + 1)); } catch (e) { return null; }
        }

        function aiNormalizeQuestions(raw) {
            const out = { subject: 'physics', book: 'أسئلة المساعد', unit: 'أسئلة مولّدة', lesson: 'مراجعة', questions: [] };
            if (!raw || typeof raw !== 'object') return out;
            const ids = AI_KB.map(function (x) { return x.id; });
            if (raw.subject && ids.indexOf(String(raw.subject)) !== -1) {
                out.subject = String(raw.subject);
            } else if (raw.subject) {
                const nm = aiNorm(String(raw.subject));
                const hit = AI_KB.filter(function (x) {
                    const nx = aiNorm(x.name);
                    return nx.indexOf(nm) !== -1 || nm.indexOf(nx) !== -1;
                })[0];
                if (hit) out.subject = hit.id;
            }
            if (raw.book) out.book = String(raw.book).slice(0, 60);
            if (raw.unit) out.unit = String(raw.unit).slice(0, 80);
            if (raw.lesson) out.lesson = String(raw.lesson).slice(0, 80);
            const list = Array.isArray(raw.questions) ? raw.questions : (Array.isArray(raw) ? raw : []);
            list.forEach(function (q) {
                if (!q || typeof q !== 'object') return;
                const opts = Array.isArray(q.options) ? q.options.map(function (o) { return String(o === null || o === undefined ? '' : o).trim(); }) : [];
                const correct = parseInt(q.correct, 10);
                if (!q.q || opts.length < 4 || !(correct >= 0 && correct < 4)) return;
                if (opts.slice(0, 4).some(function (o) { return !o; })) return;
                out.questions.push({
                    q: String(q.q).trim(),
                    options: opts.slice(0, 4),
                    correct: correct,
                    exp: String(q.exp || '').trim()
                });
            });
            return out;
        }

        async function aiGenerateQuestions(question) {
            const ctx = aiBuildContext(question);
            const body = {
                systemInstruction: { parts: [{ text: AI_Q_PROMPT }] },
                contents: [{ role: 'user', parts: [{ text: question + (ctx ? '\n\n--- سياق من المنصة ---\n' + ctx : '') }] }],
                generationConfig: { temperature: 0.8, maxOutputTokens: 4000, thinkingConfig: { thinkingLevel: 'LOW' } }
            };
            let data;
            try {
                data = await aiPostJSON(body);
            } catch (err) {
                if (/thinking/i.test((err && err.message) || '')) {
                    delete body.generationConfig.thinkingConfig;
                    data = await aiPostJSON(body);
                } else { throw err; }
            }
            const parsed = aiParseJSONLoose(aiTextFrom(data));
            if (!parsed) return null;
            const pack = aiNormalizeQuestions(parsed);
            try {
                const c = window.ysrCtx;
                if (c) {
                    if (c.subject) {
                        const hit = AI_KB.filter(function (x) { return x.id === c.subject || x.name === c.subject || (x.name || '').indexOf(c.subject) === 0; })[0];
                        if (hit) pack.subject = hit.id;
                    }
                    if (c.book && (!pack.book || pack.book === 'أسئلة المساعد')) pack.book = c.book;
                    if (c.unit && (!pack.unit || pack.unit === 'أسئلة مولّدة')) pack.unit = c.unit;
                    if (c.lesson && (!pack.lesson || pack.lesson === 'مراجعة')) pack.lesson = c.lesson;
                }
            } catch (e) {}
            return pack;
        }

        function aiQuestionsHTML(pack) {
            const id = 'q' + (++aiQSeq);
            aiQRegistry[id] = pack;
            const subj = AI_KB.filter(function (x) { return x.id === pack.subject; })[0];
            const letters = ['أ', 'ب', 'ج', 'د'];
            const items = pack.questions.map(function (q, i) {
                const opts = q.options.map(function (o, oi) {
                    return '<div class="text-slate-600 dark:text-slate-300">' + letters[oi] + ') ' + escapeHTML(o) + '</div>';
                }).join('');
                const ans = '<div id="ai-q-ans-' + id + '-' + i + '" class="hidden mt-1.5 p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">' +
                    '<div class="text-emerald-600 dark:text-emerald-400 font-black">✅ الإجابة: ' + letters[q.correct] + ') ' + escapeHTML(q.options[q.correct] || '') + '</div>' +
                    (q.exp ? '<div class="text-[11px] text-amber-600 dark:text-amber-400 font-bold">💡 ' + escapeHTML(q.exp) + '</div>' : '') +
                    '</div>';
                return '<li class="space-y-1 pb-2 border-b border-slate-200/60 dark:border-slate-700/60 last:border-0">' +
                    '<div class="font-bold">' + (i + 1) + '. ' + escapeHTML(q.q) + '</div>' + opts + ans +
                    '<div class="flex items-center gap-1.5 mt-1.5 flex-wrap">' +
                    '<button onclick="aiRevealAnswer(\'' + id + '\',' + i + ')" class="px-3 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500 hover:text-midnight-950 text-amber-600 dark:text-amber-400 text-[11px] font-black border border-amber-500/30 transition cursor-pointer">👀 شوف الإجابة</button>' +
                    '<button id="ai-q-add-one-' + id + '-' + i + '" onclick="aiAddOneQuestion(\'' + id + '\',' + i + ')" class="px-3 py-1.5 rounded-lg bg-brand-600/10 hover:bg-brand-600 hover:text-white text-brand-600 dark:text-brand-300 text-[11px] font-black border border-brand-600/30 transition cursor-pointer">➕ أضف للبنك</button>' +
                    '</div></li>';
            }).join('');
            return '<div class="space-y-2">' +
                '<p class="font-black text-brand-500">🧪 ' + pack.questions.length + ' سؤال' + (subj ? ' — ' + subj.emoji + ' ' + subj.name : '') + '</p>' +
                '<p class="text-[11px] font-bold text-slate-400">' + escapeHTML(pack.book) + ' › ' + escapeHTML(pack.unit) + ' › ' + escapeHTML(pack.lesson) + '</p>' +
                '<p class="text-[11px] font-bold text-slate-500 dark:text-slate-300">حلّهم بنفسك الأول — الإجابات مستخبية لحد ما تطلبها 👇</p>' +
                '<ol class="space-y-2">' + items + '</ol>' +
                '<button onclick="aiRevealAllAnswers(\'' + id + '\')" class="w-full py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-600 dark:text-amber-400 text-[11px] font-black cursor-pointer">👀 شوف كل الإجابات</button>' +
                '<div id="ai-q-add-' + id + '"><button onclick="aiAddGeneratedQuestions(\'' + id + '\')" class="w-full py-2.5 rounded-xl bg-brand-600 hover:bg-brand-500 text-white text-xs font-black cursor-pointer">➕ ضيفهم لبنك الأسئلة</button></div>' +
                '<p class="text-[10px] text-slate-400">أسئلة مولّدة للمراجعة — راجعها قبل ما تعتمد عليها.</p>' +
                '</div>';
        }

        window.aiRevealAnswer = function (id, i) {
            const el = document.getElementById('ai-q-ans-' + id + '-' + i);
            if (el) el.classList.toggle('hidden');
        };
        window.aiRevealAllAnswers = function (id) {
            const pack = aiQRegistry[id];
            if (!pack) return;
            for (let i = 0; i < pack.questions.length; i++) {
                const el = document.getElementById('ai-q-ans-' + id + '-' + i);
                if (el) el.classList.remove('hidden');
            }
        };

        function aiAddGeneratedQuestions(id) {
            const pack = aiQRegistry[id];
            if (!pack) return;
            const box = document.getElementById('ai-q-add-' + id);
            if (typeof window.cqAddQuestions !== 'function') {
                if (box) box.innerHTML = '<p class="text-[11px] font-black text-rose-500">مش لاقي بنك الأسئلة في الصفحة. اعمل تحديث للصفحة وجرب.</p>';
                return;
            }
            const n = window.cqAddQuestions(pack.subject, pack.book, pack.unit, pack.lesson, pack.questions);
            if (box) {
                box.innerHTML = n > 0
                    ? '<p class="text-[11px] font-black text-emerald-500">✅ اتضاف ' + n + ' سؤال لبنكك — هتلاقيهم في «اصنع امتحان».</p>'
                    : '<p class="text-[11px] font-black text-rose-500">مفيش سؤال صالح يتضاف.</p>';
            }
        }

        function aiAddOneQuestion(id, i) {
            const pack = aiQRegistry[id];
            const q = pack && Array.isArray(pack.questions) ? pack.questions[i] : null;
            const btn = document.getElementById('ai-q-add-one-' + id + '-' + i);
            if (!q) return;
            if (typeof window.cqAddQuestions !== 'function') {
                if (btn) btn.textContent = '⚠️ بنك الأسئلة مش محمّل — حدّث الصفحة';
                return;
            }
            const n = window.cqAddQuestions(pack.subject, pack.book, pack.unit, pack.lesson, [q]);
            if (btn) {
                btn.disabled = true;
                btn.textContent = n > 0 ? '✅ اتضاف للبنك' : '⚠️ مش اتضاف';
                btn.className = n > 0
                    ? 'mt-1 px-3 py-1.5 rounded-lg bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 text-[11px] font-black border border-emerald-500/30'
                    : 'mt-1 px-3 py-1.5 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 text-[11px] font-black border border-rose-500/30';
            }
            if (typeof showToast === 'function') showToast(n > 0 ? 'السؤال اتضاف لبنك الأسئلة ✅' : 'السؤال مش صالح يتضاف', n > 0 ? '✅' : '⚠️');
        }

        function aiQuestionsButton() {
            const inp = document.getElementById('ai-user-input');
            if (!inp) return;
            const v = inp.value.trim();
            if (!v) {
                inp.value = 'اعمل لي ١٠ أسئلة اختيار من متعدد على ';
                inp.focus();
                return;
            }
            inp.value = '';
            aiSubmit(v, { questions: true });
        }

        let aiCodeSeq = 0;
        const aiCodeReg = {};
        window.aiDownloadCode = function (id) {
            const it = aiCodeReg[id];
            if (!it) return;
            try {
                const ext = it.lang === 'html' ? 'html' : (it.lang === 'css' ? 'css' : (it.lang === 'js' || it.lang === 'javascript' ? 'js' : 'txt'));
                const blob = new Blob([it.code], { type: 'text/plain;charset=utf-8' });
                const a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                a.download = 'ysr-' + Date.now() + '.' + ext;
                document.body.appendChild(a);
                a.click();
                setTimeout(function () { try { URL.revokeObjectURL(a.href); a.remove(); } catch (e) {} }, 1500);
            } catch (e) { showToast('مش قادر أنزّل الملف', '⚠️'); }
        };
        function aiRender(text) {
            let raw = String(text || '').replace(/\r\n/g, '\n');
            const blocks = [];
            raw = raw.replace(/```([a-zA-Z0-9+#-]*)\n?([\s\S]*?)```/g, function (m, lang, code) {
                const id = 'cb' + (++aiCodeSeq);
                const l = (lang || 'text').toLowerCase();
                aiCodeReg[id] = { lang: l, code: String(code).replace(/\s+$/, '') };
                blocks.push('<div class="my-2 rounded-2xl border border-slate-300 dark:border-slate-600 overflow-hidden">' +
                    '<div class="flex items-center justify-between gap-2 px-3 py-1.5 bg-slate-100 dark:bg-midnight-850">' +
                    '<span class="text-[10px] font-black text-slate-500 dark:text-slate-400" dir="ltr">' + escapeHTML(l) + '</span>' +
                    '<button type="button" onclick="aiDownloadCode(\'' + id + '\')" class="px-2.5 py-1 rounded-lg bg-brand-600 hover:bg-brand-500 text-white text-[10px] font-black cursor-pointer">⬇️ نزّل الملف</button>' +
                    '</div>' +
                    '<pre dir="ltr" class="p-3 text-[11px] leading-relaxed overflow-x-auto bg-slate-50 dark:bg-midnight-950 text-slate-700 dark:text-slate-200">' + escapeHTML(String(code)) + '</pre>' +
                    '</div>');
                return '\u0001' + (blocks.length - 1) + '\u0001';
            });
            let t = escapeHTML(raw);
            t = t.replace(/`/g, '');
            t = t.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>');
            t = t.replace(/^\s*#{1,6}\s*(.+)$/gm, '<span class="block font-black text-brand-500 mt-1">$1</span>');
            t = t.replace(/^\s*[-*•]\s+/gm, '• ');
            t = t.replace(/\n{3,}/g, '\n\n');
            t = t.replace(/\n/g, '<br>');
            t = t.replace(/\u0001(\d+)\u0001/g, function (m, i) { return '<br>' + blocks[+i]; });
            return '<div class="leading-relaxed">' + t + '</div>';
        }

        function aiNote(html) {
            return '<p class="text-[10px] text-slate-400 font-bold pt-1 border-t border-slate-200/60 dark:border-slate-700/60">' + html + '</p>';
        }

        function aiPushBubble(isUser, html) {
            const box = document.getElementById('ai-chat-messages');
            if (!box) return null;
            const row = document.createElement('div');
            row.className = isUser ? 'flex items-start justify-end gap-3' : 'flex items-start gap-3';
            row.innerHTML = isUser
                ? `<div class="bg-brand-600 text-white rounded-2xl rounded-tl-sm p-3.5 text-xs sm:text-sm font-bold shadow max-w-[80%]">${escapeHTML(html)}</div>`
                : `<div class="w-9 h-9 rounded-2xl bg-brand-600 text-white flex items-center justify-center text-base shrink-0">🤖</div>
                   <div class="ai-bot-body bg-white dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 rounded-2xl rounded-tr-sm p-4 text-xs sm:text-sm leading-relaxed shadow-sm max-w-[85%] space-y-2"></div>`;
            box.appendChild(row);
            const body = row.querySelector('.ai-bot-body');
            if (body && html) body.innerHTML = html;
            box.scrollTop = box.scrollHeight;
            return body;
        }

        // ---------- الردود الثابتة: بقت احتياطي بس (مفيش مفتاح أو النت وقع) ----------
        function aiCannedDailyPlanHTML() {
            const applyBtn = document.getElementById('apply-ai-schedule-btn');
            const pending = (Array.isArray(appState.lessons) ? appState.lessons : []).filter(function (l) { return !l.done; });
            lastAISuggestedTasks = pending.length
                ? pending.slice(0, 3).map(function (l, i) { return 'جلسة ' + (i + 1) + ': ' + l.title + ' (' + l.subject + ')'; })
                : ['جلسة 1: مذاكرة مادة أساسية 50 دقيقة', 'جلسة 2: حل تدريبات شاملة 50 دقيقة', 'جلسة 3: مراجعة سريعة قبل النوم'];
            if (applyBtn) applyBtn.classList.remove('hidden');
            return `
                    <p class="font-black text-brand-500">📅 خطتك الذكية المقترحة لليوم:</p>
                    <ul class="list-disc pr-5 space-y-1 font-bold">
                        <li><strong>الساعة 4:00 م - 5:30 م:</strong> ${escapeHTML(lastAISuggestedTasks[0] || 'مذاكرة الدرس الأول بتركيز')}</li>
                        <li><strong>الساعة 6:00 م - 7:30 م:</strong> ${escapeHTML(lastAISuggestedTasks[1] || 'حل أسئلة وتطبيقات')}</li>
                        <li><strong>الساعة 8:30 م - 9:30 م:</strong> ${escapeHTML(lastAISuggestedTasks[2] || 'مراجعة القوانين والملاحظات')}</li>
                    </ul>
                    <p class="text-[11px] text-amber-500 font-extrabold">💡 اضغط على الزر الأصفر بالأعلى لإضافة هذا الجدول ليومك فوراً!</p>`;
        }

        function aiCannedAnswer(text) {
            const q = aiNorm(text);
            if (/(جدول|خطه|نظم|ساعات|ساعه)/.test(q)) return aiCannedDailyPlanHTML();
            if (/(متراكم|متاخر|متأخر)/.test(q)) {
                const backlogs = (Array.isArray(appState.lessons) ? appState.lessons : []).filter(function (l) { return l.type === 'backlog' && !l.done; });
                return `
                    <p class="font-black text-rose-500">🔥 خطة إنقاذ المتراكم (${backlogs.length} دروس متراكمة لديك):</p>
                    <p>1. <strong>قاعدة الـ 30%:</strong> خصص ساعتين يومياً للمتراكم فقط دون المساس بجدول حصصك الجديدة.</p>
                    <p>2. <strong>ابدأ بالملخصات والحل:</strong> شاهد ملخص الدرس ثم حل 20 سؤالاً متدرجاً فوراً لتثبيت الفكرة.</p>
                    <p>3. <strong>استخدم بومودورو 50/10:</strong> قسّم كل درس متراكم إلى جزئين، كل جزء 50 دقيقة.</p>`;
            }
            if (/(تسويف|مش قادر|ملل|كسل|مفيش حماس)/.test(q)) {
                return `
                    <p class="font-black text-sky-500">🚀 كسر حاجز البداية في 5 دقائق:</p>
                    <p>1. <strong>قاعدة الـ 5 دقائق:</strong> اتفق مع عقلك إنك هتذاكر 5 دقائق فقط، وبمجرد البدء ستستمر تلقائياً.</p>
                    <p>2. <strong>أبعد المشتتات:</strong> فعّل وضع التركيز 🎯 في المنصة وضع هاتفك في غرفة أخرى.</p>
                    <p>3. <strong>ابدأ بأسهل مهمة:</strong> افتح كشكول الدروس واختر أصغر جزئية لتشعر بالإنجاز الفوري.</p>`;
            }
            if (/(احفظ|حفظ|نسيان|انسي|بنسي)/.test(q)) {
                return `
                    <p class="font-black text-amber-500">🧠 أقوى 3 تقنيات علمية لتثبيت المعلومات:</p>
                    <p>1. <strong>تقنية فاينمان:</strong> اشرح الدرس بصوت عالٍ كأنك مدرس تشرح لطالب مبتدئ.</p>
                    <p>2. <strong>الاسترجاع النشط:</strong> أغلق الكتاب واكتب كل ما تتذكره في ورقة بيضاء ثم راجع ما نسيته.</p>
                    <p>3. <strong>التكرار المتباعد:</strong> راجع الدرس بعد 24 ساعة، ثم بعد 3 أيام، ثم بعد أسبوع.</p>`;
            }
            const hit = aiFindAnswer(text);
            if (hit && hit.type === 'topic') {
                const s = hit.subject, t = hit.topic;
                const others = s.topics.filter(function (x) { return x !== t; }).map(function (x) { return aiChip(x.title, s.name + ' ' + x.title); }).join('');
                return `
                        <p class="font-black text-brand-500">${s.emoji} ${s.name} — ${t.title}</p>
                        <ul class="space-y-1.5 font-bold leading-relaxed">${t.body.map(function (b) { return '<li>' + b + '</li>'; }).join('')}</ul>
                        <p class="text-[11px] text-amber-500 font-extrabold">💡 ${s.tips[Math.floor(Math.random() * s.tips.length)]}</p>
                        <div class="flex flex-wrap gap-1.5 pt-1">${others}</div>
                        <p class="text-[10px] text-slate-400">راجع كتابك المدرسي للتفاصيل الكاملة — ده ملخص سريع للمراجعة.</p>`;
            }
            if (hit && hit.type === 'subject') {
                const s = hit.subject;
                const chips = s.topics.map(function (x) { return aiChip(x.title, s.name + ' ' + x.title); }).join('');
                return `
                        <p class="font-black text-brand-500">${s.emoji} ${s.name} — 3 ثانوي</p>
                        <p class="font-bold">${s.overview}</p>
                        ${chips ? `<p class="text-[11px] font-black text-slate-400">اختار باب وأشرحه لك:</p><div class="flex flex-wrap gap-1.5">${chips}</div>` : ''}
                        <ul class="list-disc pr-5 space-y-1 text-[12px]">${s.tips.map(function (x) { return '<li>' + x + '</li>'; }).join('')}</ul>`;
            }
            return `
                        <p class="font-black text-brand-500">محتاج توضيح أكتر 🤔</p>
                        <p>اكتب اسم المادة والباب اللي عايزه، مثلاً: <strong>«قوانين كيرشوف»</strong> أو <strong>«شرح الاتزان الكيميائي»</strong> أو <strong>«الشرط في الإنجليزي»</strong>. أو اختار مادة:</p>
                        <div class="flex flex-wrap gap-1.5">${AI_KB.map(function (s) { return aiChip(s.emoji + ' ' + s.name, 'منهج ' + s.name); }).join('')}</div>`;
        }

        // =====================================================================
        // المساعد بيفهم صور وتسجيلات صوتية: قراءة + ضغط + إرسال للموديل
        // =====================================================================
        const aiAttach = { image: null, audio: null };
        const AI_IMG_MAX_SIDE = 1400;
        const AI_VOICE_MAX_SEC = 90;
        let aiVoiceRec = null, aiVoiceStream = null, aiVoiceChunks = [], aiVoiceSec = 0, aiVoiceTimer = null;

        function aiFmtSec(n) {
            n = Math.max(0, Math.round(Number(n) || 0));
            return Math.floor(n / 60) + ':' + String(n % 60).padStart(2, '0');
        }
        function aiAttachChips() {
            const box = document.getElementById('ai-attach-chips');
            if (!box) return;
            let h = '';
            if (aiAttach.image) {
                h += '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-brand-500/15 border border-brand-500/40 text-[11px] font-black text-brand-600 dark:text-brand-300">🖼️ صورة جاهزة <button type="button" onclick="aiClearAttach(\'image\')" class="text-rose-500 font-black cursor-pointer">✕</button></span>';
            }
            if (aiAttach.audio) {
                h += '<span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-[11px] font-black text-emerald-600 dark:text-emerald-300">🎤 تسجيل ' + aiFmtSec(aiAttach.audio.sec) + ' <button type="button" onclick="aiClearAttach(\'audio\')" class="text-rose-500 font-black cursor-pointer">✕</button></span>';
            }
            box.innerHTML = h;
        }
        window.aiClearAttach = function (kind) {
            if (kind === 'image') aiAttach.image = null;
            if (kind === 'audio') aiAttach.audio = null;
            aiAttachChips();
        };
        function aiAttachClearAll() { aiAttach.image = null; aiAttach.audio = null; aiAttachChips(); }

        window.aiPickImage = function () {
            const f = document.getElementById('ai-image-file');
            if (f) { f.value = ''; f.click(); }
        };
        window.aiPickAudioFile = function () {
            const f = document.getElementById('ai-audio-file');
            if (f) { f.value = ''; f.click(); }
        };
        function aiReadAsDataURL(file) {
            return new Promise(function (resolve, reject) {
                const r = new FileReader();
                r.onload = function () { resolve(String(r.result || '')); };
                r.onerror = function () { reject(new Error('مش قادر أقرا الملف')); };
                r.readAsDataURL(file);
            });
        }
        function aiB64(dataUrl) {
            const i = String(dataUrl || '').indexOf(',');
            return i === -1 ? '' : String(dataUrl).slice(i + 1);
        }
        // صورة → JPEG مصغّر عشان تتبعت بسرعة وتوصل للموديل
        function aiShrinkImage(dataUrl, maxSide, quality) {
            return new Promise(function (resolve) {
                try {
                    const img = new Image();
                    img.onload = function () {
                        try {
                            let w = img.naturalWidth || img.width, h = img.naturalHeight || img.height;
                            const ratio = Math.min(1, maxSide / Math.max(w, h));
                            w = Math.max(1, Math.round(w * ratio)); h = Math.max(1, Math.round(h * ratio));
                            const c = document.createElement('canvas');
                            c.width = w; c.height = h;
                            const g = c.getContext('2d');
                            g.fillStyle = '#fff'; g.fillRect(0, 0, w, h);
                            g.drawImage(img, 0, 0, w, h);
                            resolve(c.toDataURL('image/jpeg', quality));
                        } catch (e) { resolve(dataUrl); }
                    };
                    img.onerror = function () { resolve(dataUrl); };
                    img.src = dataUrl;
                } catch (e) { resolve(dataUrl); }
            });
        }
        window.aiOnImagePicked = async function (ev) {
            const file = ev && ev.target && ev.target.files && ev.target.files[0];
            if (!file) return;
            try {
                if (!/^image\//i.test(file.type || '')) { showToast('الملف ده مش صورة', '⚠️'); return; }
                if (file.size > 12 * 1024 * 1024) { showToast('الصورة كبيرة أوي — جرب صورة أصغر', '⚠️'); return; }
                const raw = await aiReadAsDataURL(file);
                const big = await aiShrinkImage(raw, AI_IMG_MAX_SIDE, 0.82);
                const small = await aiShrinkImage(raw, 260, 0.55);
                aiAttach.image = { mime: 'image/jpeg', data: aiB64(big), thumb: small };
                aiAttachChips();
                showToast('الصورة جاهزة — اكتب سؤالك أو ابعت على طول 📷', '📷');
            } catch (e) { showToast('مش قادر أقرا الصورة', '⚠️'); }
        };
        window.aiOnAudioPicked = async function (ev) {
            const file = ev && ev.target && ev.target.files && ev.target.files[0];
            if (!file) return;
            try {
                if (file.size > 20 * 1024 * 1024) { showToast('التسجيل كبير أوي (أقصى ٢٠ ميجا)', '⚠️'); return; }
                const mime = (file.type && /^audio\//i.test(file.type)) ? file.type : 'audio/ogg';
                const raw = await aiReadAsDataURL(file);
                const dur = await new Promise(function (resolve) {
                    try {
                        const au = document.createElement('audio');
                        au.preload = 'metadata';
                        au.onloadedmetadata = function () { resolve(isFinite(au.duration) ? au.duration : 0); };
                        au.onerror = function () { resolve(0); };
                        au.src = raw;
                    } catch (e) { resolve(0); }
                });
                aiAttach.audio = { mime: mime, data: aiB64(raw), sec: Math.round(dur) };
                aiAttachChips();
                showToast('التسجيل جاهز 🎤', '🎤');
            } catch (e) { showToast('مش قادر أقرا التسجيل', '⚠️'); }
        };
        window.aiToggleVoice = function () {
            if (aiVoiceRec && aiVoiceRec.state === 'recording') { aiStopVoice(); return; }
            aiStartVoice();
        };
        async function aiStartVoice() {
            try {
                if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || typeof MediaRecorder === 'undefined') {
                    window.aiPickAudioFile();
                    return;
                }
                aiVoiceStream = await navigator.mediaDevices.getUserMedia({ audio: true });
                const prefer = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];
                let mime = '';
                for (let i = 0; i < prefer.length; i++) {
                    if (MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(prefer[i])) { mime = prefer[i]; break; }
                }
                aiVoiceRec = mime ? new MediaRecorder(aiVoiceStream, { mimeType: mime }) : new MediaRecorder(aiVoiceStream);
                aiVoiceChunks = [];
                aiVoiceSec = 0;
                aiVoiceRec.ondataavailable = function (e) { if (e.data && e.data.size) aiVoiceChunks.push(e.data); };
                aiVoiceRec.onstop = function () { aiFinishVoice(); };
                aiVoiceRec.start(250);
                const btn = document.getElementById('ai-voice-btn');
                if (btn) { btn.textContent = '⏹️ وقّف التسجيل'; btn.className = 'px-3 py-1.5 rounded-xl bg-rose-600 text-white border border-rose-500 text-[11px] font-black cursor-pointer'; }
                const t = document.getElementById('ai-voice-timer');
                if (t) { t.classList.remove('hidden'); t.textContent = '● 0:00'; }
                clearInterval(aiVoiceTimer);
                aiVoiceTimer = setInterval(function () {
                    aiVoiceSec++;
                    const el = document.getElementById('ai-voice-timer');
                    if (el) el.textContent = '● ' + aiFmtSec(aiVoiceSec);
                    if (aiVoiceSec >= AI_VOICE_MAX_SEC) aiStopVoice();
                }, 1000);
            } catch (e) {
                showToast('لازم تسمح للميكروفون عشان تسجل صوتك 🎙️', '🎙️');
                window.aiPickAudioFile();
            }
        }
        function aiStopVoice() {
            clearInterval(aiVoiceTimer);
            try { if (aiVoiceRec && aiVoiceRec.state !== 'inactive') aiVoiceRec.stop(); } catch (e) {}
            const btn = document.getElementById('ai-voice-btn');
            if (btn) { btn.textContent = '🎤 سجّل صوتك'; btn.className = 'px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 text-[11px] font-black cursor-pointer hover:border-brand-500'; }
            const t = document.getElementById('ai-voice-timer');
            if (t) t.classList.add('hidden');
        }
        async function aiFinishVoice() {
            try {
                const mime = (aiVoiceRec && aiVoiceRec.mimeType) || 'audio/webm';
                const blob = new Blob(aiVoiceChunks, { type: mime });
                if (aiVoiceStream) { aiVoiceStream.getTracks().forEach(function (tr) { tr.stop(); }); aiVoiceStream = null; }
                if (!blob.size) { showToast('التسجيل طلع فاضي — جرب تاني', '⚠️'); return; }
                const dataUrl = await aiReadAsDataURL(blob);
                const cleanMime = String(mime).split(';')[0] || 'audio/webm';
                aiAttach.audio = { mime: cleanMime, data: aiB64(dataUrl), sec: Math.max(1, aiVoiceSec) };
                aiAttachChips();
                showToast('التسجيل جاهز — ابعت وأنا أسمعه 🎤', '🎤');
            } catch (e) { showToast('مش قادر أجهز التسجيل', '⚠️'); }
        }

        // ---------- خط الإرسال ----------
        async function aiSubmit(text, forceOpts) {
            const atts = [];
            if (aiAttach.image) atts.push({ mime: aiAttach.image.mime, data: aiAttach.image.data });
            if (aiAttach.audio) atts.push({ mime: aiAttach.audio.mime, data: aiAttach.audio.data });
            const hasImg = !!aiAttach.image;
            const hasVoice = !!aiAttach.audio;
            const vsec = hasVoice ? (aiAttach.audio.sec || 0) : 0;
            const thumb = hasImg ? (aiAttach.image.thumb || '') : '';
            const autoText = (hasImg && hasVoice)
                ? 'بص على الصورة واسمع التسجيل ده وقولّي إيه اللي محتاج أفهمه.'
                : (hasImg ? 'اشرح لي اللي في الصورة دي بالتفصيل.' : (hasVoice ? 'اسمع التسجيل ده وقولّي بيقول إيه واشرحه.' : ''));
            const clean = String(text || '').trim() || autoText;
            if (!clean || aiBusy) return;
            try { if (window.ysrActivityAI) window.ysrActivityAI(clean); } catch (e) {}
            const opts = forceOpts || {};
            const wantSearch = opts.search !== undefined ? !!opts.search : (aiSearchToggleOn() || aiWantsSearch(clean));
            const wantQuestions = atts.length ? false : (opts.questions !== undefined ? !!opts.questions : aiWantsQuestions(clean));
            aiBusy = true;
            aiPushBubble(true, clean + (hasImg ? ' 📷' : '') + (hasVoice ? ' 🎤' : ''));
            aiAttachClearAll();
            const thinking = wantQuestions ? '🧪 بيجهز الأسئلة…' : (wantSearch ? '🔎 بيدور ويجاوب…' : '✍️ بيفكر…');
            const body = aiPushBubble(false, '<p class="text-slate-400 font-bold animate-pulse">' + thinking + '</p>');
            const finish = function (html) {
                if (body) body.innerHTML = html;
                const scrollDown = function () {
                    const box = document.getElementById('ai-chat-messages');
                    if (box) box.scrollTop = box.scrollHeight;
                };
                scrollDown();
                if (typeof requestAnimationFrame !== 'undefined') requestAnimationFrame(scrollDown);
                setTimeout(scrollDown, 150);
                aiBusy = false;
            };
            if (!aiHasModel()) {
                const isStaffUser = (function () { try { return !!(window.ysrOwnerAdmin && window.ysrOwnerAdmin()); } catch (e) { return false; } })();
                const kbOnly = aiCannedAnswer(clean);
                const hasKB = !!(kbOnly && kbOnly.indexOf('محتاج توضيح') === -1);
                finish((hasKB ? '<div class="text-[11px] font-black text-amber-600 dark:text-amber-400 pb-1.5">📚 من مكتبة المنصة — مش من المساعد الذكي</div>' + kbOnly : '') +
                    aiNote(isStaffUser
                        ? 'المساعد الذكي مش شغال دلوقتي لأن مفيش مفتاح محفوظ. حط المفتاح من ⚙️ إعدادات المساعد وابعته للسحابة عشان يشتغل عند كل الطلبة.'
                        : 'المساعد الذكي مش متاح دلوقتي — المشرف لسه بيظبطه. تقدر تراجع بنك الأسئلة في المنصة، أو تبعت سؤالك للمشرف وهو يرد عليك.'));
                try {
                    if (window.ysrLogAssistantChat) window.ysrLogAssistantChat({
                        q: clean, a: '(المساعد مكانش متاح — مفيش مفتاح محفوظ)', hasImage: hasImg, hasVoice: hasVoice, voiceSec: vsec, thumb: thumb
                    });
                } catch (e) {}
                return;
            }
            try {
                if (wantQuestions) {
                    const pack = await aiGenerateQuestions(clean);
                    if (!pack || !pack.questions.length) throw new Error('الموديل مارجّعش أسئلة صالحة');
                    finish(aiQuestionsHTML(pack));
                    try {
                        if (window.ysrLogAssistantChat) window.ysrLogAssistantChat({
                            q: clean,
                            a: '(طلب أسئلة) اتولدت ' + pack.questions.length + ' سؤال: ' + pack.questions.slice(0, 5).map(function (x) { return x.q || x.question || ''; }).filter(Boolean).join(' | '),
                            hasImage: hasImg, hasVoice: hasVoice, voiceSec: vsec, thumb: thumb
                        });
                    } catch (e) {}
                    return;
                }
                const res = await aiAskModel(clean, { search: wantSearch, attachments: atts });
                aiHistory.push({ role: 'user', text: clean + (hasImg ? ' [صورة]' : '') + (hasVoice ? ' [تسجيل صوتي]' : '') });
                aiHistory.push({ role: 'model', text: res.text });
                if (aiHistory.length > AI_MAX_TURNS * 2) aiHistory = aiHistory.slice(-AI_MAX_TURNS * 2);
                try { aiHistorySave(); } catch (e) {}
                let html = aiRender(res.text);
                if (res.sources && res.sources.length) html += aiSourcesHTML(res.sources, res.queries);
                html += aiNote(res.searchFailed
                    ? 'بحث جوجل مش متاح على الحساب ده دلوقتي (محتاج تفعيل الفاتورة) — دي إجابة من غير بحث مباشر.'
                    : (res.searched
                        ? 'إجابة بعد بحث في جوجل — راجع المصادر فوق.'
                        : 'راجع كتابك في الأرقام والإجابات المهمة.'));
                finish(html);
                try {
                    if (window.ysrLogAssistantChat) window.ysrLogAssistantChat({
                        q: clean, a: res.text, hasImage: hasImg, hasVoice: hasVoice, voiceSec: vsec, thumb: thumb
                    });
                } catch (e) {}
            } catch (err) {
                const why = escapeHTML((err && err.message) ? err.message : 'خطأ');
                finish(aiNote('المساعد مش قادر يرد دلوقتي (' + why + '). جرّب تبعت السؤال تاني بعد شوية — لو المشكلة كملت كلّم المشرف.') +
                    '<div class="text-[11px] font-black text-slate-400 pt-1">مفيش إجابة محفوظة بتتحسب كأنها رد المساعد.</div>');
                try {
                    if (window.ysrLogAssistantChat) window.ysrLogAssistantChat({
                        q: clean, a: '(المساعد مردّش: ' + String((err && err.message) || 'خطأ').slice(0, 300) + ') — اترد من مكتبة المنصة',
                        hasImage: hasImg, hasVoice: hasVoice, voiceSec: vsec, thumb: thumb
                    });
                } catch (e) {}
            }
        }

        function sendAIMessage(e) {
            if (e && e.preventDefault) e.preventDefault();
            const inp = document.getElementById('ai-user-input');
            if (!inp) return;
            const text = inp.value.trim();
            if (!text && !aiAttach.image && !aiAttach.audio) return;
            inp.value = '';
            aiSubmit(text);
        }

        function triggerAIPreset(type) {
            if (type === 'daily_plan') {
                aiPushBubble(true, 'نظّملي جدول مذاكرة النهاردة بناءً على دروسي');
                aiPushBubble(false, aiCannedDailyPlanHTML());
                return;
            }
            const q = type === 'backlog_killer' ? 'اعمل لي خطة للقضاء على المتراكم'
                : type === 'memory_hacks' ? 'عاوز طرق للحفظ السريع وعدم النسيان'
                : 'عندي تسويف ومش قادر أبدأ مذاكرة';
            aiSubmit(q);
        }

        // ---------- إعدادات المساعد ----------
        function aiFillSettings() {
            const m = document.getElementById('ai-cfg-model');
            const n = document.getElementById('ai-cfg-notes');
            if (m) m.value = aiModelName();
            if (n) n.value = aiCfg.notes || '';
        }

        function aiReadSettings() {
            const m = document.getElementById('ai-cfg-model');
            const n = document.getElementById('ai-cfg-notes');
            if (m) aiCfg.model = m.value.trim() || AI_DEFAULT_MODEL;
            if (n) aiCfg.notes = n.value;
            aiSaveCfg();
        }

        function aiToggleSettings() {
            const body = document.getElementById('ai-cfg-body');
            const chev = document.getElementById('ai-cfg-chevron');
            if (!body) return;
            const willShow = body.classList.contains('hidden');
            body.classList.toggle('hidden');
            if (chev) chev.textContent = willShow ? '▲' : '▼';
            if (willShow) { aiFillSettings(); aiRefreshStatus(); aiResetCfgStatus(); }
        }

        function aiSaveSettings() {
            aiReadSettings();
            aiSetCfgStatus('<span class="text-emerald-500">✅ اتحفظ على الجهاز ده</span>');
        }

        async function aiTestKey() {
            aiReadSettings();
            if (!aiHasModel()) {
                aiSetCfgStatus('<span class="text-amber-500">المساعد غير متاح حاليًا</span>');
                return;
            }
            aiSetCfgStatus('<span class="text-slate-400">بنجرب المساعد…</span>');
            try {
                const data = await aiPostJSON({
                    contents: [{ role: 'user', parts: [{ text: 'اكتب كلمة واحدة: تمام' }] }],
                    generationConfig: { maxOutputTokens: 64, thinkingConfig: { thinkingLevel: 'LOW' } }
                }, 30000);
                const t = aiTextFrom(data);
                aiSetCfgStatus('<span class="text-emerald-500">✅ المفتاح شغال — المساعد رد: ' + escapeHTML(t.slice(0, 40)) + '</span>');
            } catch (err) {
                aiSetCfgStatus('<span class="text-rose-500">❌ مش شغال: ' + escapeHTML((err && err.message) || 'خطأ') + '</span>');
            }
            aiRefreshStatus();
        }

        function aiRefreshStatus() {
            const pill = document.getElementById('ai-status-pill');
            const on = aiHasModel();
            if (pill) {
                pill.textContent = on ? '🤖 المساعد متصل' : 'المساعد مش متصل';
                pill.className = 'px-3 py-1.5 rounded-full border text-[10px] font-black ' +
                    (on ? 'bg-emerald-400/20 border-emerald-300/40 text-emerald-100'
                        : 'bg-amber-400/20 border-amber-300/40 text-amber-100');
            }
        }

        function aiSetCfgStatus(html) {
            const st = document.getElementById('ai-cfg-status');
            if (!st) return;
            st.dataset.touched = '1';
            st.innerHTML = html;
        }

        function aiResetCfgStatus() {
            const st = document.getElementById('ai-cfg-status');
            if (!st) return;
            delete st.dataset.touched;
            st.innerHTML = aiHasModel()
                ? '<span class="text-emerald-500">المساعد متصل وجاهز</span>'
                : '<span class="text-amber-500">المساعد غير متاح حاليًا — هتظهر إجابة المكتبة الثابتة</span>';
        }

        aiFillSettings();
        aiRefreshStatus();
        aiResetCfgStatus();
        fetch('/api/assistant?mode=ping').then(function (r) { return r.json(); }).then(function (d) {
            aiProxyReady = !!(d && d.configured);
            aiRefreshStatus();
            aiResetCfgStatus();
        }).catch(function () { aiProxyReady = false; aiRefreshStatus(); aiResetCfgStatus(); });

        function applyAIPlanToToday() {
            const todayName = DAYS_LIST[new Date().getDay()] || 'الأحد';
            if (!appState.schedule[todayName]) appState.schedule[todayName] = [];
            lastAISuggestedTasks.forEach((task, idx) => {
                appState.schedule[todayName].push({
                    id: Date.now() + idx,
                    title: task,
                    time: `${4 + idx * 2}:00 م`
                });
            });
            saveState();
            renderSchedule();
            showToast(`تمت إضافة الجدول الذكي ليوم ${todayName} بنجاح 📅`, '🤖');
        }

        function clearAIChat() {
            const box = document.getElementById('ai-chat-messages');
            if (box) box.innerHTML = '';
            aiHistory = [];
            try { aiSessNew(); } catch (e) {}
            try { if (window.ysrAiSessionsRefresh) window.ysrAiSessionsRefresh(); } catch (e) {}
        }

        function exportBackup() {
            const dataStr = 'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(appState, null, 2));
            const a = document.createElement('a');
            a.setAttribute('href', dataStr);
            a.setAttribute('download', `yousry_academy_backup_${new Date().toISOString().slice(0,10)}.json`);
            document.body.appendChild(a);
            a.click();
            a.remove();
            showToast('تم تحميل النسخة الاحتياطية بنجاح 💾', '💾');
        }

        function importBackup(event) {
            const file = event.target.files[0];
            if (!file) return;
            const reader = new FileReader();
            reader.onload = (e) => {
                try {
                    const parsed = JSON.parse(e.target.result);
                    appState = { ...appState, ...parsed };
                    try {
                        if (window.ysrTomb) {
                            ['notes', 'tasks', 'lessons'].forEach(function (k) {
                                if (Array.isArray(appState[k])) {
                                    var kind = (k === 'notes') ? 'n' : k;
                                    appState[k] = appState[k].filter(function (it) {
                                        return !(it && it.id !== undefined && window.ysrTomb.has(kind, it.id));
                                    });
                                }
                            });
                        }
                    } catch (e) {}
                    saveState();
                    renderAll();
                    showToast('تم استرجاع بياناتك بنجاح 📂', '✅');
                } catch (err) {
                    showToast('ملف النسخة الاحتياطية غير صالح', '⚠️');
                }
            };
            reader.readAsText(file);
        }

        window.getMyLiveStudyStats = function() {
            const doneLessons = appState.lessons.filter(l => l.done).length;
            const activeChatName = localStorage.getItem('yousry_chat_active_name') || (currentUser && currentUser.name) || 'طالب';
            const gradeInfo = currentUser ? `(${currentUser.grade || '3 ثانوي'})` : '';
            return {
                displayName: `${window.ysrSafeName(activeChatName, 'طالب')} ${gradeInfo}`,
                xp: appState.xp || 0,
                doneLessons,
                sessionsToday: appState.pomodoro.sessionsToday || 0,
                minutesToday: appState.pomodoro.minutesToday || 0,
                isTimerActive: isTimerRunning,
                currentTask: isTimerRunning ? 'في جلسة تركيز' : 'متصل الآن',
                lastSeen: Date.now()
            };
        };

        const SESSION_OPENED_AT = Date.now();
        window.addEventListener('beforeunload', () => {
            try {
                localStorage.setItem('yousry_last_closed_at', String(Date.now()));
            } catch (e) {}
        });
        window.ysrEmptyHTML = function (icon, title, sub) {
            return '<div class="ysr-empty"><div class="ico">' + icon + '</div><div class="t">' + title + '</div>' + (sub ? '<div class="s">' + sub + '</div>' : '') + '</div>';
        };

        function renderAll() {
            renderXPHeader();
            renderSchedule();
            renderLessons();
            renderExams();
            renderCourses();
            renderLearningActivityChart();
            updateTimerDisplay();
            updateExamCountdown();
            document.getElementById('free-scratchpad').value = appState.scratchpad || '';
            document.getElementById('pomo-today-count').textContent = appState.pomodoro.sessionsToday || 0;
            document.getElementById('tasbeeh-session-count').textContent = appState.tasbeeh.session || 0;
            document.getElementById('tasbeeh-total-count').textContent = appState.tasbeeh.total || 0;
            document.getElementById('current-zekr-text').textContent = appState.tasbeeh.zekr || 'سبحان الله وبحمده، سبحان الله العظيم';
        }


        function getSavedSocialLinks() {
            try { return JSON.parse(localStorage.getItem('yousry_social_links_v1') || '{}'); } catch (e) { return {}; }
        }
        function applySocialLinksToFooters() {
            const links = getSavedSocialLinks();
            ['ext', 'int'].forEach(prefix => {
                const fb = document.getElementById(`footer-${prefix}-fb-link`);
                const ig = document.getElementById(`footer-${prefix}-ig-link`);
                const yt = document.getElementById(`footer-${prefix}-yt-link`);
                if (fb && links.fb) { fb.href = links.fb; fb.target = '_blank'; }
                if (ig && links.ig) { ig.href = links.ig; ig.target = '_blank'; }
                if (yt && links.yt) { yt.href = links.yt; yt.target = '_blank'; }
            });
        }
        function openSocialOrHint(e, platform) {
            const links = getSavedSocialLinks();
            const map = { facebook: links.fb, instagram: links.ig, youtube: links.yt };
            if (map[platform]) return; // let browser open href
            e.preventDefault();
            if (false) {
                openSocialLinksModal();
            } else {
                window.open('https://wa.me/201152633486?s=t', '_blank');
            }
        }
        function openSocialLinksModal() {
            const links = getSavedSocialLinks();
            document.getElementById('social-fb-input').value = links.fb || '';
            document.getElementById('social-ig-input').value = links.ig || '';
            document.getElementById('social-yt-input').value = links.yt || '';
            document.getElementById('social-links-modal').classList.remove('hidden');
        }
        function closeSocialLinksModal() {
            document.getElementById('social-links-modal').classList.add('hidden');
        }
        function saveSocialLinks(e) {
            e.preventDefault();
            const links = {
                fb: document.getElementById('social-fb-input').value.trim(),
                ig: document.getElementById('social-ig-input').value.trim(),
                yt: document.getElementById('social-yt-input').value.trim()
            };
            localStorage.setItem('yousry_social_links_v1', JSON.stringify(links));
            applySocialLinksToFooters();
            closeSocialLinksModal();
            showToast('تم حفظ روابط السوشيال ميديا بنجاح ✅', '🔗');
        }
        applySocialLinksToFooters();

        initSavedAppearance();
        appState.courses = [];
        loadState();
        renderAll();
        setTimeout(function () {
            if (window.__ysrCourseLoadState && window.__ysrCourseLoadState.status === 'loading') {
                window.__ysrCourseLoadState = { status: 'error', code: 'initial-read-timeout' };
                try { renderCourses(); } catch (e) {}
            }
            if (window.currentUser && window.__ysrActivityCloud && window.__ysrActivityCloud.status === 'loading') {
                window.__ysrActivityCloud = { status: 'error', sessions: null, code: 'initial-read-timeout' };
                try { renderLearningActivityChart(); } catch (e) {}
            }
        }, 20000);
        checkInitialSession();
        setInterval(updateExamCountdown, 30000);
        // تحديث عدادات النشر من غير إعادة بناء شبكة الكورسات كل ثانية
        setInterval(() => {
            const coursesView = document.getElementById('page-courses-view');
            if (!coursesView || coursesView.classList.contains('hidden') || activeCourseId) return;
            const now = Date.now();
            document.querySelectorAll('#courses-grid [data-course-publish-at]').forEach((countdown) => {
                const publishAt = Number(countdown.dataset.coursePublishAt || 0);
                if (!publishAt) return;
                const status = countdown.closest('[data-course-status]');
                if (!status) return;
                if (publishAt > now) {
                    countdown.textContent = formatRemainingTime(publishAt - now);
                    return;
                }
                const label = status.querySelector('[data-course-status-label]');
                if (label) label.textContent = '🌐 حالة النشر:';
                countdown.textContent = 'منشور ومتاح للجميع ✅';
                status.classList.remove('bg-amber-500/15', 'text-amber-500', 'border', 'border-amber-500/30');
                status.classList.add('bg-emerald-500/10', 'text-emerald-500');
                countdown.dataset.coursePublishAt = '';
            });
        }, 1000);
