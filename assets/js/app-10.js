/* ===== النقاط والمستويات + سلسلة المذاكرة + شهادة الإنجاز + تذكير المذاكرة ===== */
(function () {
    'use strict';
    var LEVELS = [
        { min: 0, name: 'طالب طموح 🌱' },
        { min: 50, name: 'منطلق بقوة 🚀' },
        { min: 200, name: 'دحيح مجتهد ⭐' },
        { min: 500, name: 'بطل متفوق 🔥' },
        { min: 1000, name: 'أسطورة الثانوية 👑' },
        { min: 2000, name: 'نجم المنصة 💎' },
        { min: 3500, name: 'عبقري منظم 🧠' }
    ];
    window.ysrLevels = LEVELS;
    window.ysrLevelOf = function (xp) {
        xp = Number(xp) || 0;
        var i = 0;
        for (var k = 0; k < LEVELS.length; k++) { if (xp >= LEVELS[k].min) i = k; }
        var cur = LEVELS[i], next = LEVELS[i + 1] || null;
        var pct = next ? Math.max(0, Math.min(100, Math.round((xp - cur.min) / (next.min - cur.min) * 100))) : 100;
        return { index: i, no: i + 1, name: cur.name, next: next, pct: pct, toNext: next ? Math.max(0, next.min - xp) : 0 };
    };

    function st() { try { return appState; } catch (e) { return null; } }
    function persist() { try { if (typeof saveState === 'function') saveState(); } catch (e) {} }
    function key(d) {
        d = d || new Date();
        return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
    }
    function today() { return key(new Date()); }
    function yesterday() { return key(new Date(Date.now() - 86400000)); }
    function timeAr(hm) {
        var p = String(hm || '18:00').split(':');
        var h = parseInt(p[0], 10) || 0, m = p[1] || '00';
        var suffix = h >= 12 ? 'م' : 'ص';
        var h12 = h % 12; if (h12 === 0) h12 = 12;
        return h12 + ':' + m + ' ' + suffix;
    }

    /* ---------- سلسلة المذاكرة ---------- */
    window.ysrTouchStreak = function () {
        var s = st(); if (!s) return;
        if (!s.streak || typeof s.streak !== 'object') s.streak = { count: 0, best: 0, last: '', days: [] };
        var k = s.streak, t = today();
        if (k.last !== t) {
            k.count = (k.last === yesterday()) ? ((k.count || 0) + 1) : 1;
            k.last = t;
            if (!Array.isArray(k.days)) k.days = [];
            if (k.days.indexOf(t) === -1) k.days.push(t);
            k.days = k.days.slice(-120);
            k.best = Math.max(k.best || 0, k.count);
            persist();
        }
        window.ysrRenderStreak();
    };

    window.ysrRenderStreak = function () {
        var s = st(); if (!s) return;
        var k = s.streak || { count: 0, best: 0, last: '', days: [] };
        var studiedToday = (k.last === today());
        var c = document.getElementById('ysr-streak-count'); if (c) c.textContent = (k.count || 0);
        var b = document.getElementById('ysr-streak-best'); if (b) b.textContent = (k.best || 0);
        var hd = document.getElementById('user-streak-label'); if (hd) hd.textContent = (k.count || 0) + ' يوم';
        var hint = document.getElementById('ysr-streak-hint');
        if (hint) {
            hint.textContent = studiedToday
                ? 'ذاكرت النهاردة ✅ كمّل بكرة تحافظ على السلسلة'
                : ((k.count || 0) > 0 ? 'لسه ما ذاكرتش النهاردة — أي درس أو امتحان بيحافظ على السلسلة 🔥' : 'ابدأ سلسلتك النهاردة: خلّص درس أو امتحان');
        }
        var dots = document.getElementById('ysr-streak-dots');
        if (dots) {
            var names = ['أحد', 'اثن', 'ثلا', 'أرب', 'خمي', 'جمع', 'سبت'];
            var out = '';
            for (var i = 6; i >= 0; i--) {
                var d = new Date(Date.now() - i * 86400000), kk = key(d);
                var on = (k.days || []).indexOf(kk) !== -1;
                out += '<div class="flex flex-col items-center gap-1">' +
                    '<span class="w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-black ' +
                    (on ? 'bg-amber-500 text-white shadow' : 'bg-slate-200 dark:bg-midnight-800 text-slate-400') + '">' +
                    (on ? '🔥' : '•') + '</span>' +
                    '<span class="text-[9px] font-bold text-slate-400">' + names[d.getDay()] + '</span></div>';
            }
            dots.innerHTML = out;
        }
    };

    /* ---------- تذكير المذاكرة: لكل حساب + محفوظ في users/{uid}/reminder ---------- */
    var remState = { enabled: true, time: '18:00', lastFired: '' };
    var remLoaded = false;

    function remUid() {
        try { return (window.currentUser && (currentUser.uid || currentUser.email)) || ''; } catch (e) { return ''; }
    }
    function remApi() { return window.__ysrApi || null; }
    function remLocalKey() { return 'ysr_reminder_' + (remUid() || 'guest'); }
    function remSaveLocal() { try { localStorage.setItem(remLocalKey(), JSON.stringify(remState)); } catch (e) {} }
    function remLoadLocal() {
        try {
            var raw = JSON.parse(localStorage.getItem(remLocalKey()) || 'null');
            if (raw && typeof raw === 'object') {
                remState.enabled = raw.enabled !== false;
                remState.time = raw.time || '18:00';
                remState.lastFired = raw.lastFired || '';
            }
        } catch (e) {}
    }
    function remCloudSave() {
        var a = remApi(), uid = remUid();
        if (!a || !uid) return;
        try {
            a.set(a.ref(a.db, 'users/' + uid + '/reminder'), {
                enabled: remState.enabled, time: remState.time, lastFired: remState.lastFired || ''
            });
        } catch (e) {}
        // جدولة إشعار حقيقي على السيرفر: يتنفّذ حتى لو التطبيق مقفول (محتاج /api/push?mode=tick)
        try {
            if (remState.enabled === false) return;
            var parts = String(remState.time || '18:00').split(':');
            var d = new Date();
            d.setHours(Number(parts[0]) || 18, Number(parts[1]) || 0, 0, 0);
            if (d.getTime() <= Date.now()) d = new Date(d.getTime() + 86400000);
            var dayKey = d.getFullYear() + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2);
            a.set(a.ref(a.db, 'settings/platform/pushQueue/rem-' + uid + '-' + dayKey), {
                title: 'منظم',
                body: 'منظم بيقولك: ذاكر النهاردة',
                at: d.getTime(),
                uid: uid,
                tag: 'ysr-reminder'
            });
        } catch (e) {}
        try { window.ysrScheduleLocalReminder && window.ysrScheduleLocalReminder(); } catch (e) {}
    }
    function remCloudLoad() {
        var a = remApi(), uid = remUid();
        if (!a || !uid) { remLoaded = true; try { window.ysrRenderReminder(); } catch (e) {} return; }
        try {
            a.get(a.ref(a.db, 'users/' + uid + '/reminder')).then(function (snap) {
                if (snap && snap.exists && snap.exists()) {
                    var v = snap.val() || {};
                    remState.enabled = v.enabled !== false;
                    remState.time = v.time || '18:00';
                    remState.lastFired = v.lastFired || '';
                    remSaveLocal();
                }
                remLoaded = true;
                try { window.ysrRenderReminder(); } catch (e) {}
            }).catch(function () { remLoaded = true; try { window.ysrRenderReminder(); } catch (e) {} });
        } catch (e) { remLoaded = true; }
    }
    function rem() {
        if (!remLoaded) { remLoadLocal(); remCloudLoad(); }
        return remState;
    }

    window.ysrRenderReminder = function () {
        var r = rem();
        var inp = document.getElementById('ysr-rem-time');
        if (inp && document.activeElement !== inp) inp.value = r.time || '18:00';
        var tg = document.getElementById('ysr-rem-toggle');
        if (tg) tg.checked = (r.enabled !== false);
        var sEl = document.getElementById('ysr-rem-status');
        if (sEl) {
            sEl.textContent = (r.enabled === false)
                ? 'التذكير مقفول — فعّله من المفتاح فوق'
                : ('هنفكّرك كل يوم الساعة ' + timeAr(r.time) + ' — «منظم بيقولك: ذاكر النهاردة 💪»');
        }
    };
    window.ysrSetReminderTime = function (v) {
        remState.time = v || '18:00';
        remState.lastFired = '';
        remSaveLocal(); remCloudSave(); window.ysrRenderReminder();
        if (typeof showToast === 'function') showToast('تمام — هفكّرك كل يوم الساعة ' + timeAr(remState.time), '⏰');
    };
    window.ysrToggleReminder = function (on) {
        remState.enabled = (on !== false);
        remState.lastFired = '';
        remSaveLocal(); remCloudSave(); window.ysrRenderReminder();
        if (typeof showToast === 'function') showToast(remState.enabled ? 'التذكير اتفعّل ⏰' : 'التذكير اتقفل', remState.enabled ? '⏰' : '🔕');
    };
    window.ysrEnableNotify = function () {
        try {
            if (!('Notification' in window)) { if (typeof showToast === 'function') showToast('المتصفح ده مش بيدعم الإشعارات', '⚠️'); return; }
            Notification.requestPermission().then(function (p) {
                if (typeof showToast === 'function') showToast(p === 'granted' ? 'الإشعارات اتفعّلت 🔔' : 'الإشعارات مرفوضة من المتصفح', '🔔');
            });
        } catch (e) {}
    };

    function remBeep() {
        try {
            var C = window.AudioContext || window.webkitAudioContext;
            if (!C) return;
            var ctx = new C();
            var o = ctx.createOscillator(), g = ctx.createGain();
            o.type = 'sine'; o.frequency.value = 880; g.gain.value = 0.07;
            o.connect(g); g.connect(ctx.destination);
            o.start();
            setTimeout(function () { try { o.stop(); ctx.close(); } catch (e) {} }, 500);
        } catch (e) {}
    }
    function remFlash() {
        try {
            var n = 0, base = document.title;
            var t = setInterval(function () {
                document.title = (n % 2 === 0) ? '⏰ ذاكر النهاردة' : base;
                n++;
                if (n > 6) { clearInterval(t); document.title = base; }
            }, 600);
        } catch (e) {}
    }
    function tick() {
        if (!remLoaded) { remLoadLocal(); remCloudLoad(); }
        if (remState.enabled === false) return;
        var t = today();
        if (remState.lastFired === t) return;
        var now = new Date();
        var hm = String(now.getHours()).padStart(2, '0') + ':' + String(now.getMinutes()).padStart(2, '0');
        if (hm < (remState.time || '18:00')) return;
        var s = st();
        if (s && s.streak && s.streak.last === t) return;
        remState.lastFired = t; remSaveLocal(); remCloudSave();
        var __rt = '';
        try { __rt = (YSR_SETTINGS && YSR_SETTINGS.reminderText) ? String(YSR_SETTINGS.reminderText) : ''; } catch (e) {}
        var msg = __rt || 'منظم بيقولك: ذاكر النهاردة 💪';
        if (typeof showToast === 'function') showToast(msg, '⏰');
        try {
            var __pushOn = false;
            try { __pushOn = !!localStorage.getItem('ysr_push_token_v1'); } catch (e) {}
            if (window.Notification && Notification.permission === 'granted' && !__pushOn) {
                if (navigator.serviceWorker && navigator.serviceWorker.ready) {
                    navigator.serviceWorker.ready.then(function (reg) {
                        try {
                            reg.showNotification(platformName(), { body: msg, tag: 'ysr-reminder', icon: 'icon-192.png', badge: 'icon-192.png', dir: 'rtl', lang: 'ar' });
                        } catch (e) {}
                    });
                } else {
                    new Notification(platformName(), { body: msg, tag: 'ysr-reminder' });
                }
            }
        } catch (e) {}
        remBeep(); remFlash();
    }

    /* ---------- شهادة الإنجاز ---------- */
    function platformName() {
        try {
            var s = JSON.parse(localStorage.getItem('ysr_platform_settings_v1') || '{}');
            if (s && s.name) return s.name;
            if (s && s.platformName) return s.platformName;
        } catch (e) {}
        return 'منظم';
    }
    function studentName() {
        try { if (window.currentUser && currentUser.name) return currentUser.name; } catch (e) {}
        return localStorage.getItem('yousry_chat_active_name') || 'طالب';
    }
    function arDate() {
        try { return new Date().toLocaleDateString('ar-EG', { day: 'numeric', month: 'long', year: 'numeric' }); }
        catch (e) { return ''; }
    }
    function clip(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }

    window.ysrBuildCertificate = function (o) {
        var W = 1240, H = 877;
        var cv = document.createElement('canvas'); cv.width = W; cv.height = H;
        var x = cv.getContext('2d');
        var bg = x.createLinearGradient(0, 0, W, H);
        bg.addColorStop(0, '#052e22'); bg.addColorStop(0.55, '#064e3b'); bg.addColorStop(1, '#0b1220');
        x.fillStyle = bg; x.fillRect(0, 0, W, H);

        x.strokeStyle = '#d4af37'; x.lineWidth = 8; x.strokeRect(26, 26, W - 52, H - 52);
        x.lineWidth = 2; x.strokeRect(46, 46, W - 92, H - 92);

        x.textAlign = 'center';
        x.fillStyle = '#fbbf24'; x.font = '900 40px Tajawal, Arial, sans-serif';
        x.fillText('🏆', W / 2, 122);
        x.fillStyle = '#ffffff'; x.font = '900 28px Tajawal, Arial, sans-serif';
        x.fillText(platformName(), W / 2, 172);
        x.fillStyle = '#fbbf24'; x.font = '900 62px Tajawal, Arial, sans-serif';
        x.fillText('شهادة إنجاز', W / 2, 262);
        x.fillStyle = '#cbd5e1'; x.font = '700 24px Tajawal, Arial, sans-serif';
        x.fillText('تُمنح هذه الشهادة إلى', W / 2, 320);
        x.fillStyle = '#ffffff'; x.font = '900 54px Tajawal, Arial, sans-serif';
        x.fillText(clip(studentName(), 34), W / 2, 396);

        x.strokeStyle = 'rgba(212,175,55,.75)'; x.lineWidth = 3;
        x.beginPath(); x.moveTo(W / 2 - 300, 430); x.lineTo(W / 2 + 300, 430); x.stroke();

        x.fillStyle = '#e2e8f0'; x.font = '700 24px Tajawal, Arial, sans-serif';
        x.fillText('لاجتيازه ' + (o.kind || 'امتحان') + ' بعنوان', W / 2, 480);
        x.fillStyle = '#ffffff'; x.font = '900 32px Tajawal, Arial, sans-serif';
        x.fillText(clip(o.title || 'امتحان', 46), W / 2, 526);

        var color = o.pct >= 85 ? '#10b981' : (o.pct >= 50 ? '#f59e0b' : '#f43f5e');
        x.beginPath(); x.arc(W / 2, 640, 74, 0, Math.PI * 2);
        x.fillStyle = 'rgba(255,255,255,.06)'; x.fill();
        x.lineWidth = 10; x.strokeStyle = color; x.stroke();
        x.fillStyle = '#ffffff'; x.font = '900 44px Tajawal, Arial, sans-serif';
        x.fillText(o.pct + '%', W / 2, 656);
        x.fillStyle = '#94a3b8'; x.font = '700 18px Tajawal, Arial, sans-serif';
        x.fillText('النتيجة', W / 2, 686);

        if (typeof o.correct === 'number' && typeof o.total === 'number' && o.total > 0) {
            x.fillStyle = '#cbd5e1'; x.font = '700 20px Tajawal, Arial, sans-serif';
            x.fillText('صح ' + o.correct + ' من ' + o.total, W / 2, 742);
        }
        x.fillStyle = '#cbd5e1'; x.font = '700 20px Tajawal, Arial, sans-serif';
        x.fillText(arDate(), W / 2, 786);
        x.fillStyle = '#94a3b8'; x.font = '700 17px Tajawal, Arial, sans-serif';
        x.fillText('منظم — ' + platformName(), W / 2, 818);
        return cv;
    };

    window.ysrCertOpen = function (o) {
        o = o || {};
        if (typeof o.pct !== 'number' || isNaN(o.pct)) o.pct = 0;
        window.__ysrLastCert = o;
        try {
            var cv = window.ysrBuildCertificate(o);
            var modal = document.getElementById('ysr-cert-modal');
            var img = document.getElementById('ysr-cert-img');
            var dl = document.getElementById('ysr-cert-dl');
            if (!modal || !img) return;
            var url = cv.toDataURL('image/png');
            img.src = url;
            if (dl) {
                var safe = String(o.title || 'شهادة').replace(/[\\/:*?"<>|]+/g, ' ').slice(0, 40).trim();
                dl.href = url;
                dl.download = 'شهادة-إنجاز-' + (safe || 'شهادة') + '.png';
            }
            modal.classList.remove('hidden');
            modal.classList.add('flex');
        } catch (e) {}
    };
    window.ysrCertClose = function () {        var m = document.getElementById('ysr-cert-modal');
        if (m) { m.classList.add('hidden'); m.classList.remove('flex'); }
    };
    /* شهادة PDF: بنطبع صورة الشهادة على مقاس A4 عرضي، والمتصفح بيحوّلها PDF */
    window.ysrCertPdf = function () {
        try {
            var o = window.__ysrLastCert || {};
            var cv = window.ysrBuildCertificate(o);
            var url = cv.toDataURL('image/png');
            var w = window.open('', '_blank');
            if (!w) { if (typeof showToast === 'function') showToast('المتصفح منع النافذة — اسمح بالنوافذ المنبثقة وجرب تاني', '⚠️'); return; }
            w.document.write('<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8">' +
                '<title>شهادة إنجاز · منظم</title>' +
                '<style>@page{size:A4 landscape;margin:0}html,body{margin:0;padding:0;background:#0b1220}' +
                'img{display:block;width:100%;height:auto}' +
                '.bar{position:fixed;top:10px;left:50%;transform:translateX(-50%);font:700 14px Arial;color:#fff;background:#0f766e;padding:8px 14px;border-radius:999px;cursor:pointer}' +
                '@media print{.bar{display:none}}' +
                '</style></head><body>' +
                '<button class="bar" onclick="window.print()">🖨️ اطبع أو احفظ PDF</button>' +
                '<img src="' + url + '" alt="شهادة إنجاز">' +
                '<script>window.onload=function(){setTimeout(function(){window.print()},400)}<\/script>' +
                '</body></html>');
            w.document.close();
        } catch (e) {
            if (typeof showToast === 'function') showToast('مش قادر أجهز الشهادة للطباعة', '⚠️');
        }
    };
    window.ysrCertFromExam = function (id) {
        var s = st(); if (!s || !Array.isArray(s.exams)) return;
        var ex = null;
        s.exams.forEach(function (e) { if (String(e.id) === String(id)) ex = e; });
        if (!ex) return;
        var pct = ex.total ? Math.round((ex.score / ex.total) * 100) : 0;
        window.ysrCertOpen({ title: ex.name, pct: pct, correct: ex.score, total: ex.total, kind: 'امتحان' });
    };

    window.ysrReminderTick = function () { try { tick(); } catch (e) {} };

    // fallback محلي: إشعار في الميعاد بالظبط طول ما التطبيق مفتوح
    window.ysrScheduleLocalReminder = function () {
        try {
            if (remState.enabled === false) return;
            if (window.__ysrRemTimer) clearTimeout(window.__ysrRemTimer);
            var parts = String(remState.time || '18:00').split(':');
            var d = new Date();
            d.setHours(Number(parts[0]) || 18, Number(parts[1]) || 0, 0, 0);
            var ms = d.getTime() - Date.now();
            if (ms <= 0) ms += 86400000;
            if (ms > 86400000) return;
            window.__ysrRemTimer = setTimeout(function () {
                try { tick(); } catch (e) {}
                try { window.ysrScheduleLocalReminder(); } catch (e) {}
            }, ms + 500);
        } catch (e) {}
    };

    function boot() {
        try { window.ysrRenderStreak(); } catch (e) {}
        try { window.ysrRenderReminder(); } catch (e) {}
        setInterval(tick, 60000);
        setTimeout(tick, 6000);
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
    else boot();
})();
