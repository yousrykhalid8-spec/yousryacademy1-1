/* ===== دردشة الموبايل: ضبط الارتفاع مع الكيبورد + إشعار فوري للرسالة ===== */
(function () {
    'use strict';
    function el(id) { return document.getElementById(id); }

    function fitChatCard() {
        var card = el('room-chat-card');
        if (!card) return;
        if (window.innerWidth > 1023) { card.style.height = ''; return; }
        var vv = window.visualViewport;
        var vh = vv ? vv.height : window.innerHeight;
        var rect = card.getBoundingClientRect();
        var top = Math.max(0, Math.min(rect.top, vh));
        var mobileNav = el('monazzam-mobile-nav');
        var rectNav = mobileNav && mobileNav.getBoundingClientRect();
        var navVisible = rectNav && rectNav.height && getComputedStyle(mobileNav).visibility === 'visible';
        var limit = navVisible ? Math.min(vh, rectNav.top) : vh;
        var h = Math.max(320, Math.round(limit - top - 8));
        card.style.height = h + 'px';
    }
    window.ysrFitChat = fitChatCard;

    function bindChat() {
        var card = el('room-chat-card');
        var input = el('room-chat-input');
        if (!card || !input || card.__ysrBound) return;
        card.__ysrBound = true;
        input.addEventListener('focus', function () {
            setTimeout(function () {
                try { card.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (e) { try { card.scrollIntoView(); } catch (e2) {} }
                fitChatCard();
            }, 320);
        });
        input.addEventListener('blur', function () { setTimeout(fitChatCard, 320); });
    }

    window.addEventListener('resize', fitChatCard);
    try {
        if (window.visualViewport) {
            window.visualViewport.addEventListener('resize', fitChatCard);
            window.visualViewport.addEventListener('scroll', fitChatCard);
        }
    } catch (e) {}
    document.addEventListener('visibilitychange', function () { if (!document.hidden) fitChatCard(); });

    setInterval(function () {
        var pg = el('page-room-view');
        var open = !!(pg && !pg.classList.contains('hidden'));
        try { document.body.classList.toggle('ysr-room-open', open); } catch (e) {}
        if (open) { bindChat(); fitChatCard(); }
    }, 900);

    /* إشعار فوري لكل رسالة جديدة (السيرفر هو اللي يبعت الـ push) */
        async function notifyChat(room, msgId) {
            try {
                if (!room || !msgId) return;
                const user = window.__ysrApi && window.__ysrApi.auth && window.__ysrApi.auth.currentUser;
                const idToken = user && typeof user.getIdToken === 'function' ? await user.getIdToken() : '';
                fetch('/api/push', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ room: room, msgId: msgId, idToken: idToken }),
                    keepalive: true
                }).catch(function () {});
            } catch (e) {}
        }
        window.ysrNotifyChatPush = notifyChat;

    /* لو دخل غرفة تانية، حدّث غرفة الجهاز عند السيرفر */
    var _join = window.joinCustomRoom;
    if (typeof _join === 'function') {
        window.joinCustomRoom = function () {
            var r = _join.apply(this, arguments);
            setTimeout(function () {
                try { if (localStorage.getItem('ysr_push_token_v1')) window.ysrPushRegister(true); } catch (e) {}
            }, 900);
            return r;
        };
    }
})();
