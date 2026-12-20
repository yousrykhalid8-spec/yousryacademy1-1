(function () {
    'use strict';
    var doc = document, body = doc.body;
    var bottom = doc.getElementById('monazzam-mobile-nav');
    var menu = doc.getElementById('main-nav-bar');
    var wrapper = doc.getElementById('internal-platform-wrapper');
    var more = bottom.querySelector('[data-monazzam-nav="more"]');
    var assistant = bottom.querySelector('[data-monazzam-nav="assistant"]');
    var dot = doc.getElementById('room-unread-dot');
    var fab = doc.getElementById('ai-fab');
    var bell = doc.getElementById('ysr-bell-btn');
    var fabOrigin = doc.createComment('assistant button original position');
    if (fab) fab.before(fabOrigin);
    function placeAssistant() {
        if (!fab || !bell || !fabOrigin.parentNode) return;
        var inPlatform = phone.matches && !wrapper.classList.contains('hidden');
        if (inPlatform && fab.parentNode !== bell.parentNode) bell.before(fab);
        if (!inPlatform && fab.previousSibling !== fabOrigin) fabOrigin.after(fab);
    }
    var mobile = window.matchMedia('(max-width: 2400px)');
    var phone = window.matchMedia('(max-width: 767px)');
    var section = 'today';
    var openingKey = '';
    var scheduled = false, lastSlot = -1;
    var order = ['deen', 'today', 'schedule', 'assistant', 'focus', 'more'];
    var scrollPositions = new WeakMap();
    function getScrollState(event) {
        var target = event && event.target;
        if (target && target !== doc && target !== window && typeof target.scrollTop === 'number' && target.scrollHeight > target.clientHeight) {
            return { node: target, y: target.scrollTop };
        }
        var root = doc.scrollingElement || doc.documentElement;
        return { node: root, y: Math.max(root.scrollTop || 0, window.pageYOffset || 0) };
    }
    function setDockVisible(visible) {
        var hide = !visible && !body.classList.contains('monazzam-more-open') && !body.classList.contains('focus-mode-active');
        bottom.classList.toggle('ysr-nav-hidden', hide);
        if (hide) {
            bottom.setAttribute('aria-hidden', 'true');
            bottom.setAttribute('inert', '');
        } else {
            bottom.removeAttribute('aria-hidden');
            bottom.removeAttribute('inert');
        }
    }
    function handleScroll(event) {
        if (!mobile.matches || wrapper.classList.contains('hidden')) return;
        var state = getScrollState(event);
        var previous = scrollPositions.get(state.node);
        if (previous === undefined) { scrollPositions.set(state.node, state.y); return; }
        var delta = state.y - previous;
        scrollPositions.set(state.node, state.y);
        if (Math.abs(delta) < 4) return;
        if (state.y < 48 || delta < 0 || body.classList.contains('monazzam-more-open') || body.classList.contains('focus-mode-active')) {
            setDockVisible(true);
        } else setDockVisible(false);
    }
    var initialScroll = getScrollState();
    scrollPositions.set(initialScroll.node, initialScroll.y);
    doc.addEventListener('scroll', handleScroll, { capture: true, passive: true });
    window.addEventListener('scroll', handleScroll, { passive: true });

    function currentPage() { return typeof activeAppPage === 'string' ? activeAppPage : 'study'; }
    function sectionDisabled(page) {
        var target = doc.getElementById('page-' + page + '-view');
        return !target || target.getAttribute('data-section-off') === '1';
    }
    function sync() {
        scheduled = false;
        placeAssistant();
        var page = currentPage();
        var active = body.classList.contains('focus-mode-active') ? 'focus' :
            page === 'study' ? section : page === 'ai' ? 'assistant' : page === 'deen' ? 'deen' : 'more';
        if (body.classList.contains('monazzam-more-open')) active = 'more';
        var slot = order.indexOf(active);
        if (slot !== lastSlot) {
            bottom.classList.remove('monazzam-nav-moving');
            if (lastSlot >= 0) {
                void bottom.offsetWidth;
                bottom.classList.add('monazzam-nav-moving');
            }
            bottom.style.setProperty('--monazzam-nav-slot', slot);
            lastSlot = slot;
        }
        bottom.querySelectorAll('[data-monazzam-nav]').forEach(function (button) {
            var name = button.dataset.monazzamNav;
            if (name === active && (!body.classList.contains('monazzam-more-open') || name === 'more')) {
                button.setAttribute('aria-current', name === 'schedule' || name === 'focus' ? 'location' : 'page');
            } else button.removeAttribute('aria-current');
        });
        assistant.disabled = sectionDisabled('ai');
        bottom.querySelector('.monazzam-nav-unread').hidden = !dot || dot.classList.contains('hidden') || sectionDisabled('room');
        if (!mobile.matches || wrapper.classList.contains('hidden')) {
            closeMore(false);
            setDockVisible(true);
        }
        if (body.classList.contains('monazzam-more-open')) setDockVisible(true);
    }
    function queueSync() {
        if (!scheduled) { scheduled = true; requestAnimationFrame(sync); }
    }
    function closeMore(restoreFocus) {
        if (!body.classList.contains('monazzam-more-open')) return;
        body.classList.remove('monazzam-more-open');
        more.setAttribute('aria-expanded', 'false');
        if (restoreFocus) more.focus();
    }
    function useFocus(on) {
        if (body.classList.contains('focus-mode-active') !== on && typeof window.toggleFocusMode === 'function') {
            window.toggleFocusMode();
        }
    }
    function go(name) {
        if (typeof window.switchAppPage !== 'function') return;
        if (name === 'more') {
            setDockVisible(true);
            if (body.classList.contains('monazzam-more-open')) closeMore(true);
            else {
                body.classList.add('monazzam-more-open');
                more.setAttribute('aria-expanded', 'true');
                if (openingKey) {
                    var first = Array.from(menu.querySelectorAll('button')).find(function (b) { return b.getClientRects().length; });
                    if (first) first.focus();
                }
            }
            sync();
            return;
        }
        closeMore(false);
        if (name === 'deen') {
            useFocus(false);
            if (sectionDisabled('deen')) return;
            window.switchAppPage('deen');
        } else if (name === 'assistant') {
            if (sectionDisabled('ai')) return;
            useFocus(false);
            window.switchAppPage('ai');
        } else {
            var alreadyFocusing = body.classList.contains('focus-mode-active');
            section = name === 'schedule' ? 'schedule' : 'today';
            if (name !== 'focus') useFocus(false);
            if (name !== 'focus' || !alreadyFocusing) window.switchAppPage('study');
            if (name === 'focus') useFocus(true);
            var targetId = name === 'focus' ? 'pomodoro-card' : name === 'schedule' ? 'weekly-schedule-section' : '';
            if (targetId) requestAnimationFrame(function () {
                doc.getElementById(targetId).scrollIntoView({ block: 'start', behavior: 'instant' });
            });
        }
        sync();
    }
    more.addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        openingKey = e.detail === 0;
        go('more');
        openingKey = false;
    });
    bottom.addEventListener('click', function (e) {
        var button = e.target.closest('[data-monazzam-nav]');
        if (!button || button === more || button.disabled) return;
        openingKey = e.detail === 0;
        go(button.dataset.monazzamNav);
        openingKey = false;
    });
    menu.addEventListener('click', function (e) {
        if (!mobile.matches || !e.target.closest('button')) return;
        var returningFocus = e.detail === 0;
        useFocus(false);
        closeMore(returningFocus);
        queueSync();
    }, true);
    doc.addEventListener('click', function (e) {
        if (!bottom.contains(e.target) && !menu.contains(e.target)) closeMore(false);
    });
    doc.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && body.classList.contains('monazzam-more-open')) {
            closeMore(true);
            e.preventDefault();
        }
    });
    var onPageChange = function (e) {
        if (e.detail === 'study' && currentPage() !== 'study') section = 'today';
        queueSync();
    };
    doc.addEventListener('monazzam-page-change', onPageChange);
    var observer = new MutationObserver(queueSync);
    observer.observe(body, { attributes: true, attributeFilter: ['class'] });
    observer.observe(wrapper, { attributes: true, attributeFilter: ['class'] });
    if (dot) observer.observe(dot, { attributes: true, attributeFilter: ['class'] });
    ['ai', 'room'].forEach(function (page) {
        observer.observe(doc.getElementById('page-' + page + '-view'), { attributes: true, attributeFilter: ['data-section-off'] });
    });
    mobile.addEventListener('change', queueSync);
    body.classList.add('monazzam-mobile-nav-ready');
    sync();
})();
