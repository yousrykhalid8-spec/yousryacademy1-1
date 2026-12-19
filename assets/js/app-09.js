(function () {
        var bar = document.querySelector('#ysr-progress > span');
        var top = document.getElementById('ysr-top');
        function onScroll() {
            var h = document.documentElement.scrollHeight - window.innerHeight;
            var p = h > 0 ? (window.scrollY / h) * 100 : 0;
            if (bar) bar.style.width = p.toFixed(1) + '%';
            if (top) top.classList.toggle('show', window.scrollY > 520);
        }
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('resize', onScroll);
        setTimeout(onScroll, 400);
    })();
