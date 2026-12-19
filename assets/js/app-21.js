(function () {
    'use strict';
    var PERSON = '<svg class="fx-person" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'
        + '<circle cx="12" cy="4.4" r="2.7" fill="currentColor" stroke="none"/>'
        + '<path d="M12 8.1v5.2"/>'
        + '<path d="M12 9.7 7.4 11.6"/><path d="M12 9.7l4.6 1.9"/>'
        + '<path d="M12 13.3 9 18.1"/><path d="M12 13.3l3 4.8"/>'
        + '</svg>';
    var timers = [];
    function clearFx() {
        timers.forEach(function (t) { clearTimeout(t); });
        timers = [];
        var n = document.getElementById('ysr-theme-fx');
        if (n && n.parentNode) n.parentNode.removeChild(n);
    }
    window.ysrThemeHop = function (mode, btn, apply) {
        if (!btn || !btn.getBoundingClientRect) return false;
        try {
            if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
        } catch (e) {}
        var capsule = btn.parentElement;
        var other = capsule ? capsule.querySelector('[data-mode="' + (mode === 'dark' ? 'light' : 'dark') + '"]') : null;
        if (!other) return false;
        var a = other.getBoundingClientRect(), b = btn.getBoundingClientRect();
        if (!a.width || !b.width) return false;
        clearFx();
        var bx = b.left + b.width / 2, by = b.top + b.height / 2;
        var capsuleRect = capsule.getBoundingClientRect();
        var vw = window.innerWidth || 390;
        var ax = Math.max(capsuleRect.right + 120, vw - 20);
        var ay = capsuleRect.top + capsuleRect.height / 2;
        var fx = document.createElement('div');
        var scale = Number(window.__ysrFxScale) > 0 ? Number(window.__ysrFxScale) : 1;
        fx.id = 'ysr-theme-fx';
        if (scale !== 1) fx.style.setProperty('--fx-scale', String(scale));
        fx.style.setProperty('--fx-x', ax.toFixed(1) + 'px');
        fx.style.setProperty('--fx-y', ay.toFixed(1) + 'px');
        fx.style.setProperty('--fx-dx', (bx - ax).toFixed(1) + 'px');
        fx.style.setProperty('--fx-dy', (by - ay).toFixed(1) + 'px');
        fx.innerHTML = '<span class="fx-ring fx-ring-from"></span>'
            + '<span class="fx-hop">' + PERSON + '</span>'
            + '<span class="fx-ring fx-ring-to" style="left:calc(var(--fx-x) + var(--fx-dx));top:calc(var(--fx-y) + var(--fx-dy))"></span>';
        document.body.appendChild(fx);
        timers.push(setTimeout(function () { try { apply(); } catch (e) {} }, Math.round(2550 * scale)));
        timers.push(setTimeout(clearFx, Math.round(5200 * scale)));
        return true;
    };
    window.addEventListener('pagehide', clearFx);
})();
