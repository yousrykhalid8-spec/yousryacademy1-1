/* =====================================================================
   منصة يسري — Service Worker
   وظيفته: تثبيت المنصة على الموبايل (PWA) + استقبال الإشعارات (Push)
   ملحوظة: بيجيب آخر نسخة من الشبكة الأول دايماً، فالتحديثات بتوصل فوراً.
   ===================================================================== */
'use strict';

var CACHE = 'ysr-shell-v1';

self.addEventListener('install', function (event) {
    self.skipWaiting();
    event.waitUntil(
        caches.open(CACHE).then(function (c) {
            return c.addAll(['./', './manifest.webmanifest', './icon-192.png', './icon-512.png']).catch(function () {});
        })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) { if (k !== CACHE) return caches.delete(k); }));
        }).then(function () { return self.clients.claim(); })
    );
});

/* الشبكة الأول، والكاش بديل وقت انقطاع النت */
self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (req.method !== 'GET') return;
    var url;
    try { url = new URL(req.url); } catch (e) { return; }
    if (url.origin !== self.location.origin) return;
    event.respondWith(
        fetch(req).then(function (res) {
            try {
                if (res && res.ok) {
                    var copy = res.clone();
                    caches.open(CACHE).then(function (c) { c.put(req, copy); }).catch(function () {});
                }
            } catch (e) {}
            return res;
        }).catch(function () {
            return caches.match(req).then(function (hit) {
                if (hit) return hit;
                return caches.match('./');
            });
        })
    );
});

/* استقبال الإشعارات */
self.addEventListener('push', function (event) {
    var payload = {};
    try { payload = event.data ? event.data.json() : {}; }
    catch (e) {
        try { payload = { notification: { title: 'منصة يسري', body: event.data ? event.data.text() : '' } }; }
        catch (e2) { payload = {}; }
    }
    var n = payload.notification || {};
    var d = payload.data || {};
    var title = n.title || d.title || 'منصة يسري';
    var body = n.body || d.body || '';
    var url = d.url || d.link || './';
    var icon = d.icon || './icon-192.png';

    /* لو الرسالة فيها notification، المتصفح بيعرضها لوحده — منعرضهاش تاني عشان متتكررش */
    if (n.title) return;

    event.waitUntil(
        self.registration.showNotification(title, {
            body: body,
            icon: icon,
            badge: './icon-192.png',
            dir: 'rtl',
            lang: 'ar',
            tag: d.tag || 'ysr-push',
            data: { url: url },
            vibrate: [90, 40, 90]
        })
    );
});

/* الضغط على الإشعار: يفتح المنصة (أو يرجّع تاب مفتوح) */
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

/* إشعار من الصفحة نفسها (لما تكون مفتوحة) */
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
