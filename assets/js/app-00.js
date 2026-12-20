(function () {
        'use strict';
        var BUILD = '2026-12-18.8';
        window.YSR_BUILD = BUILD;
        var seen = {}, sent = 0, MAX_PER_PAGE = 20;
        function dev() { try { return localStorage.getItem('yousry_academy_device_id_v1') || ''; } catch (e) { return ''; } }
        function who() {
            try {
                var s2 = JSON.parse(localStorage.getItem('yousry_academy_session_v4') || 'null');
                return (s2 && s2.uid) ? { uid: String(s2.uid).slice(0, 60), name: String(s2.name || '').slice(0, 40) } : null;
            } catch (e) { return null; }
        }
        function post(body) {
            var data;
            try { data = JSON.stringify(body); } catch (e) { return; }
            try {
                if (navigator.sendBeacon) {
                    if (navigator.sendBeacon('/api/push', new Blob([data], { type: 'application/json' }))) return;
                }
            } catch (e) {}
            try { fetch('/api/push', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: data, keepalive: true }).catch(function () {}); } catch (e) {}
        }
        window.ysrActivityNotify = async function (type, detail) {
            try {
                var api = window.__ysrApi || null;
                var authUser = api && api.auth && api.auth.currentUser;
                if (!authUser || !authUser.uid || typeof authUser.getIdToken !== 'function') return false;
                var idToken = await authUser.getIdToken();
                if (!idToken) return false;
                fetch('/api/push', {
                    method: 'POST', headers: { 'Content-Type': 'application/json' }, keepalive: true,
                    body: JSON.stringify({ event: 'activity', type: String(type || ''), detail: String(detail || '').slice(0, 120), uid: String(authUser.uid), idToken: idToken, at: Date.now() })
                }).catch(function () {});
                return true;
            } catch (e) { return false; }
        };
        window.ysrLogError = function (kind, msg, extra) {
            try {
                kind = String(kind || 'other').slice(0, 20);
                msg = String(msg || '').replace(/\s+/g, ' ').trim().slice(0, 300);
                if (!msg) return false;
                // أخطاء الصلاحيات للزوار الغير مسجلين مش عطل — مش بنسجلها
                if (/permission_denied|PERMISSION_DENIED/i.test(msg) && !who()) return false;
                var sig = kind + '|' + msg.slice(0, 120);
                var t = Date.now();
                if (seen[sig] && (t - seen[sig]) < 60000) return false;
                if (sent >= MAX_PER_PAGE) return false;
                seen[sig] = t; sent++;
                var u = who();
                var body = {
                    event: 'error', kind: kind, msg: msg,
                    page: String((extra && extra.page) || window.activeAppPage || '').slice(0, 20),
                    file: String((extra && extra.file) || '').slice(0, 120),
                    line: Number((extra && extra.line) || 0) | 0,
                    dev: dev(), ua: String(navigator.userAgent || '').slice(0, 120), at: t, build: BUILD
                };
                if (u) { body.uid = u.uid; body.name = u.name; }
                try {
                    var arr = JSON.parse(localStorage.getItem('ysr_err_local_v1') || '[]');
                    arr.unshift({ k: kind, m: msg.slice(0, 200), t: t });
                    localStorage.setItem('ysr_err_local_v1', JSON.stringify(arr.slice(0, 20)));
                } catch (e) {}
                post(body);
                return true;
            } catch (e) { return false; }
        };
        window.addEventListener('error', function (e) {
            try {
                var m = (e && e.message) || '';
                if (!m || /^Script error\.?$/.test(m)) return;
                var f = String((e && e.filename) || '');
                try { f = f.split('?')[0].split('/').pop(); } catch (x) {}
                window.ysrLogError('script', m, { file: f, line: (e && e.lineno) || 0 });
            } catch (x) {}
        });
        window.addEventListener('unhandledrejection', function (e) {
            try {
                var r = e && e.reason;
                var m = (r && (r.message || r.code)) ? String(r.message || r.code) : String(r || '');
                if (!m || /abort|cancel/i.test(m)) return;
                window.ysrLogError('promise', m);
            } catch (x) {}
        });
        var tries = 0;
        var timer = setInterval(function () {
            tries++;
            var api = window.__ysrApi;
            if (api && !api.__errWrapped && typeof api.set === 'function') {
                api.__errWrapped = true;
                ['set', 'update', 'remove', 'push'].forEach(function (k) {
                    var orig = api[k];
                    if (typeof orig !== 'function') return;
                    api[k] = function () {
                        var p;
                        try { p = orig.apply(api, arguments); }
                        catch (e) { try { window.ysrLogError('db', (e && e.message) || 'فشل الحفظ'); } catch (x) {} throw e; }
                        try {
                            if (p && typeof p.catch === 'function') {
                                p.catch(function (e) { try { window.ysrLogError('db', (e && e.message) || 'فشل الحفظ'); } catch (x) {} });
                            }
                        } catch (e) {}
                        return p;
                    };
                });
                clearInterval(timer);
                return;
            }
            if (tries > 60) clearInterval(timer);
        }, 500);
    })();
