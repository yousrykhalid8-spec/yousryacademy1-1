/* =====================================================================
   منظم — إشعارات الموبايل الحقيقية (Web Push / VAPID)
   بتوصل على كروم أندرويد والتطبيق مقفول — سواء مثبّت PWA أو مفتوح في المتصفح.
   الملف ده بياخد مكان دالة الإشعارات القديمة (app-16) من غير ما يلمسها.
   ===================================================================== */
(function () {
    'use strict';

    var VAPID_CACHE = 'ysr_vapid_pub_v1';
    var DEVICE_KEY = 'yousry_academy_device_id_v1';
    var OK_KEY = 'ysr_push_ok_v1';

    function api() { return window.__ysrApi || null; }
    function me() {
        try { var u = (typeof currentUser !== 'undefined' && currentUser) ? currentUser : null; return u || window.currentUser || null; }
        catch (e) { return window.currentUser || null; }
    }
    function uid() { var u = me(); return (u && (u.uid || u.email)) || ''; }
    function devId() {
        try {
            var v = localStorage.getItem(DEVICE_KEY);
            if (v) return v;
            if (typeof CURRENT_DEVICE_ID !== 'undefined' && CURRENT_DEVICE_ID) return CURRENT_DEVICE_ID;
        } catch (e) {}
        return 'dev';
    }
    function roomKey() {
        try { return (typeof getSafeRoomKey === 'function') ? (getSafeRoomKey() || '') : ''; } catch (e) { return ''; }
    }
    function toast(m, i) { try { if (typeof window.showToast === 'function') window.showToast(m, i || '🔔'); } catch (e) {} }
    function supported() {
        return ('serviceWorker' in navigator) && ('PushManager' in window) && ('Notification' in window);
    }

    function b64ToBytes(s) {
        var t = String(s || '').replace(/-/g, '+').replace(/_/g, '/');
        while (t.length % 4) t += '=';
        var raw = atob(t);
        var out = new Uint8Array(raw.length);
        for (var i = 0; i < raw.length; i++) out[i] = raw.charCodeAt(i);
        return out;
    }
    function bytesToB64(b) {
        var s = '';
        for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
        return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
    }
    function sameKey(sub, keyB64) {
        try {
            var cur = sub && sub.options && sub.options.applicationServerKey;
            if (!cur) return false;
            return bytesToB64(new Uint8Array(cur)) === keyB64;
        } catch (e) { return false; }
    }

    async function swReg() {
        if (!('serviceWorker' in navigator)) return null;
        try {
            var reg = await navigator.serviceWorker.getRegistration();
            if (!reg) reg = await navigator.serviceWorker.register('sw.js?v=2026-12-28b', { scope: './', updateViaCache: 'none' });
            if (navigator.serviceWorker.ready) { try { await navigator.serviceWorker.ready; } catch (e) {} }
            return reg;
        } catch (e) { return null; }
    }

    async function vapidKey() {
        try { var c = localStorage.getItem(VAPID_CACHE); if (c && c.length > 40) return c; } catch (e) {}
        try {
            var r = await fetch('/api/push?mode=vapid', { cache: 'no-store' });
            var j = await r.json();
            var k = (j && j.key) || '';
            if (k && k.length > 40) { try { localStorage.setItem(VAPID_CACHE, k); } catch (e) {} }
            return k;
        } catch (e) { return ''; }
    }

    function paint(on) {
        try {
            var b = document.getElementById('ysr-push-btn');
            if (b) b.textContent = on ? '🔔 الإشعارات مفعّلة' : '🔔 الإشعارات';
            var lb = document.getElementById('ysr-bell-label');
            if (lb) lb.textContent = on ? 'الإشعارات مفعّلة' : 'الإشعارات';
            var dot = document.getElementById('ysr-bell-dot');
            if (dot) dot.classList.toggle('hidden', !!on);
            var bell = document.getElementById('ysr-bell-btn');
            if (bell) bell.title = on ? 'الإشعارات مفعّلة على الجهاز ده ✅' : 'دوس لتفعيل إشعارات المنصة 🔔';
        } catch (e) {}
    }

    var savedThisPage = false;

    /* تفعيل الإشعارات على الجهاز ده */
    async function subscribe(silent) {
        if (silent && savedThisPage) return true;
        if (!supported()) {
            if (!silent) toast('المتصفح ده مش بيدعم الإشعارات — افتح المنصة من كروم', '⚠️');
            return false;
        }
        var u = uid();
        if (!u) { if (!silent) toast('سجّل دخول الأول وبعدها فعّل الإشعارات', '⚠️'); return false; }
        var a = api();
        if (!a || !a.set || !a.ref) return false;

        if (Notification.permission !== 'granted') {
            if (silent) return false;   // مفيش إذن؟ ما نطلبش إذن من غير ما الطالب يدوس
            var p = 'default';
            try { p = await Notification.requestPermission(); } catch (e) { p = 'denied'; }
            if (p !== 'granted') { if (!silent) toast('الإشعارات مرفوضة — فعّلها من إعدادات المتصفح', '🔕'); return false; }
        }

        var reg = await swReg();
        if (!reg || !reg.pushManager) { if (!silent) toast('مش قادر أشغّل خدمة الإشعارات', '⚠️'); return false; }

        var key = await vapidKey();
        if (!key) { if (!silent) toast('الإشعارات مش متظبطة على السيرفر — كلّم المشرف', '⚠️'); return false; }

        var sub = await reg.pushManager.getSubscription();
        // لو فيه اشتراك قديم بمفتاح تاني (من النسخة القديمة) بنلغيه ونعمل واحد جديد
        if (sub && !sameKey(sub, key)) {
            try { await sub.unsubscribe(); } catch (e) {}
            sub = null;
        }
        if (!sub) {
            try {
                sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
            } catch (e) {
                if (!silent) toast('مش قادر أفعّل الإشعارات: ' + ((e && e.message) || 'خطأ'), '⚠️');
                return false;
            }
        }

        var json = {};
        try { json = sub.toJSON ? sub.toJSON() : {}; } catch (e) { json = {}; }
        var device = devId();
        try {
            await a.set(a.ref(a.db, 'users/' + u + '/pushSubs/' + device), {
                endpoint: json.endpoint || '',
                p256dh: (json.keys && json.keys.p256dh) || '',
                auth: (json.keys && json.keys.auth) || '',
                ua: String(navigator.userAgent || '').slice(0, 160),
                device: device,
                room: roomKey(),
                name: (me() && me().name) || '',
                at: Date.now()
            });
        } catch (e) {
            if (!silent) toast('مش قادر أحفظ الإشعارات على حسابك', '⚠️');
            return false;
        }
        try { localStorage.setItem(OK_KEY, '1'); } catch (e) {}
        savedThisPage = true;
        paint(true);
        if (!silent) toast('الإشعارات اتفعّلت ✅ هتوصلك حتى لو التطبيق مقفول', '🔔');
        return true;
    }

    /* إشعار تجريبي من السيرفر — بيتأكد إن الإشعار بيوصل فعلًا */
    window.ysrPushTest = async function () {
        try {
            var a = api();
            var au = a && a.auth && a.auth.currentUser;
            if (!au || typeof au.getIdToken !== 'function') { toast('سجّل دخول الأول', '⚠️'); return; }
            var tok = await au.getIdToken();
            toast('بنجرّب الإشعارات…', '🔔');
            var r = await fetch('/api/push', {
                method: 'POST', headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ event: 'push-test', idToken: tok })
            });
            var j = await r.json().catch(function () { return {}; });
            if (j && j.ok) {
                toast('اتبعت لـ ' + ((j.subs || 0) + (j.tokens || 0)) + ' جهاز — وصل ' + (j.sent || 0), j.sent ? '✅' : '⚠️');
            } else {
                toast('الاختبار ما نجحش: ' + ((j && j.error) || 'خطأ'), '⚠️');
            }
            return j;
        } catch (e) { toast('الاختبار ما نجحش', '⚠️'); return null; }
    };

    /* بناخد مكان دوال الإشعارات القديمة */
    window.ysrPushRegister = function (silent) { return subscribe(silent !== false); };
    window.ysrEnablePush = function () { return subscribe(false); };
    window.ysrBellTap = function () { return subscribe(false); };

    /* تصليح ذاتي: لو الإشعارات متفعّلة قبل كده، بنعيد تسجيل الاشتراك بهدوء */
    function autoHeal() {
        try {
            if (!supported() || Notification.permission !== 'granted') return;
            if (savedThisPage) return;
            // بنحاول كذا مرة: الجلسة ممكن تكون لسه بتحمّل أو الطالب بيسجّل دخول دلوقتي
            [2500, 8000, 20000, 45000].forEach(function (ms) {
                setTimeout(function () {
                    try { if (!savedThisPage && uid()) subscribe(true); } catch (e) {}
                }, ms);
            });
        } catch (e) {}
    }
    if (document.readyState === 'complete') autoHeal();
    else window.addEventListener('load', autoHeal);
    document.addEventListener('visibilitychange', function () {
        try {
            if (document.visibilityState === 'visible' && !savedThisPage && uid() && Notification.permission === 'granted') subscribe(true);
        } catch (e) {}
    });

    /* نبض الجدولة: أي نسخة مفتوحة من المنصة بتخلي السيرفر يفحص الإشعارات المجدولة
       كل ١٠ دقايق — بيساعد لو الكرون الخارجي اتأخر. الإرسال نفسه idempotent. */
    var lastTick = 0;
    function heartbeat() {
        try {
            if (document.visibilityState && document.visibilityState !== 'visible') return;
            if (Date.now() - lastTick < 10 * 60 * 1000) return;
            lastTick = Date.now();
            fetch('/api/push?mode=tick', { cache: 'no-store', keepalive: true }).catch(function () {});
        } catch (e) {}
    }
    setTimeout(heartbeat, 20000);
    setInterval(heartbeat, 60 * 1000);
    document.addEventListener('visibilitychange', heartbeat);

    try {
        if (navigator.serviceWorker) {
            navigator.serviceWorker.addEventListener('message', function (ev) {
                var d = (ev && ev.data) || {};
                if (d && d.type === 'ysr-resubscribe') subscribe(true);
            });
        }
    } catch (e) {}
})();
