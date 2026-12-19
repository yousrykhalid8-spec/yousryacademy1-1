(function () {
    function hideSplash() {
        var sp = document.getElementById('ysr-splash');
        if (!sp) return;
        sp.classList.add('hide');
        setTimeout(function () { try { sp.remove(); } catch (e) {} }, 700);
    }
    window.addEventListener('load', function () { setTimeout(hideSplash, 550); });
    setTimeout(hideSplash, 4000);
})();
