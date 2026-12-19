/* ===== مدخل المشرف بلينك مباشر: ?admin=1 أو #admin ===== */
(function () {
    function maybeOpen() {
        try {
            if (!adminWanted()) return;
            var wrap = document.getElementById('internal-platform-wrapper');
            if (wrap && !wrap.classList.contains('hidden')) return;
            if (typeof window.ysrPinOpen === 'function') window.ysrPinOpen();
        } catch (e) {}
    }
    window.ysrAdminLinkCheck = maybeOpen;
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', maybeOpen);
    else maybeOpen();
    window.addEventListener('load', function () { setTimeout(maybeOpen, 400); });
    setTimeout(maybeOpen, 1500);
})();
