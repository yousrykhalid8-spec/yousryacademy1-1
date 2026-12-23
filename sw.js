/* =====================================================================
   منظم — Service Worker
   - index.html / صفحات HTML: network-first (أي تحديث يبان على طول)
   - الأصول الثابتة (أيقونات، مانيفست): cache-first
   - استقبال إشعارات الـ Push
   ===================================================================== */
'use strict';

var CACHE = 'ysr-shell-v6';
var STATIC = ['./manifest.webmanifest', './icon-192.png', './icon-512.png', './icon-96.png', './icon-maskable-192.png', './icon-maskable-512.png', './logo-mark.webp', './logo-word.webp', './logo-word-dark.webp', './favicon-32.png'];

self.addEventListener('install', function (event) {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE).then(function (c) {
            return c.addAll(STATIC).catch(function () {});
        })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) {
                if (k !== CACHE) return caches.delete(k);
                return null;
            }));
        }).then(function () { return self.clients.claim(); })
    );
});

function isHTMLRequest(req, url) {
    if (req.mode === 'navigate') return true;
    var acc = '';
    try { acc = req.headers.get('accept') || ''; } catch (e) {}
    if (acc.indexOf('text/html') !== -1) return true;
    return url.pathname === '/' || /\.html?$/i.test(url.pathname);
}

self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (req.method !== 'GET') return;
    var url;
    try { url = new URL(req.url); } catch (e) { return; }
    if (url.origin !== self.location.origin) return;

    /* الصفحات: الشبكة الأول دايماً — الكاش بديل وقت انقطاع النت فقط */
    if (isHTMLRequest(req, url)) {
        event.respondWith(
            fetch(req, { cache: 'no-store' }).then(function (res) {
                try {
                    if (res && res.ok) {
                        var copy = res.clone();
                        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
                    }
                } catch (e) {}
                return res;
            }).catch(function () {
                return caches.match(req).then(function (hit) {
                    return hit || caches.match('./');
                });
            })
        );
        return;
    }

    /* الأصول الثابتة: الكاش الأول */
    event.respondWith(
        caches.match(req).then(function (hit) {
            if (hit) return hit;
            return fetch(req).then(function (res) {
                try {
                    if (res && res.ok) {
                        var copy = res.clone();
                        caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
                    }
                } catch (e) {}
                return res;
            });
        })
    );
});

/* ---------- إشعارات ---------- */
function pick(raw) {
    var n = (raw && raw.notification) || {};
    var d = (raw && raw.data) || {};
    var title = n.title || d.title || (raw && raw.title) || 'منظم';
    var body = n.body || d.body || (raw && raw.body) || '';
    var url = d.url || d.link || n.click_action || './';
    var icon = d.icon || n.icon || './icon-192.png';
    return { title: title, body: body, url: url, icon: icon, tag: d.tag || n.tag || 'ysr-push' };
}

self.addEventListener('push', function (event) {
    var raw = {};
    try { raw = event.data ? event.data.json() : {}; }
    catch (e) {
        try { raw = { title: 'منظم', body: event.data ? event.data.text() : '' }; }
        catch (e2) { raw = {}; }
    }
    var m = pick(raw);
    event.waitUntil(
        self.registration.showNotification(m.title, {
            body: m.body,
            icon: m.icon,
            badge: './icon-192.png',
            dir: 'rtl',
            lang: 'ar',
            tag: m.tag,
            renotify: true,
            requireInteraction: false,
            timestamp: Date.now(),
            data: { url: m.url },
            vibrate: [120, 60, 120]
        })
    );
});

self.addEventListener('pushsubscriptionchange', function (event) {
    // الاشتراك اتجدد من المتصفح — بنقول للصفحة تسجله من جديد (لو الصفحة مفتوحة)
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            for (var i = 0; i < list.length; i++) {
                try { list[i].postMessage({ type: 'ysr-resubscribe' }); } catch (e) {}
            }
        })
    );
});

self.addEventListener('notificationclick', function (event) {
    event.notification.close();
    var data = event.notification.data || {};
    var target = data.url || './';
    event.waitUntil(
        self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
            for (var i = 0; i < list.length; i++) {
                var c = list[i];
                try { if (c.url.indexOf(self.registration.scope) === 0 && 'focus' in c) return c.focus(); } catch (e) {}
            }
            if (self.clients.openWindow) return self.clients.openWindow(target);
        })
    );
});

self.addEventListener('message', function (event) {
    var d = event.data || {};
    if (d && d.type === 'ysr-notify' && d.title) {
        self.registration.showNotification(d.title, {
            body: d.body || '',
            icon: d.icon || './icon-192.png',
            badge: './icon-192.png',
            dir: 'rtl',
            lang: 'ar',
            tag: d.tag || 'ysr-msg',
            data: { url: d.url || './' }
        });
    }
});
