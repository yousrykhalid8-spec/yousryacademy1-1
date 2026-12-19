/* ===== مساعد الزائر (من غير تسجيل دخول) + رفع مفتاح المساعد للسحابة لوحده ===== */
(function () {
    function esc(t) {
        return String(t || '').replace(/[&<>"']/g, function (c) {
            return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
        });
    }
    function msgs() { return document.getElementById('ysr-guest-msgs'); }
    function push(html, mine) {
        var box = msgs(); if (!box) return null;
        var row = document.createElement('div');
        row.className = 'flex ' + (mine ? 'justify-end' : 'justify-start');
        var b = document.createElement('div');
        b.className = mine
            ? 'max-w-[86%] bg-brand-600 text-white text-xs leading-relaxed rounded-2xl rounded-tl-sm px-3.5 py-2.5 font-bold'
            : 'max-w-[86%] bg-slate-100 dark:bg-midnight-800 text-slate-700 dark:text-slate-200 text-xs leading-relaxed rounded-2xl rounded-tr-sm px-3.5 py-2.5';
        b.innerHTML = html;
        row.appendChild(b);
        box.appendChild(row);
        box.scrollTop = box.scrollHeight;
        return b;
    }
    window.ysrGuestOpen = function () {
        var m = document.getElementById('ysr-guest-ai');
        if (!m) return;
        m.classList.remove('hidden');
        if (!msgs() || !msgs().children.length) {
            push('<p class="font-black text-slate-800 dark:text-white mb-1">أهلا بيك يا بطل 👋</p><p>اسألني في أي حاجة في المنهج — فيزياء، كيمياء، أحياء، عربي، إنجليزي — وهشرحلك خطوة بخطوة. من غير ما تعمل حساب.</p>', false);
        }
        var inp = document.getElementById('ysr-guest-input');
        if (inp) setTimeout(function () { try { inp.focus(); } catch (e) {} }, 250);
    };
    window.ysrGuestClose = function () {
        var m = document.getElementById('ysr-guest-ai');
        if (m) m.classList.add('hidden');
    };
    window.ysrGuestSend = function (e) {
        if (e && e.preventDefault) e.preventDefault();
        var inp = document.getElementById('ysr-guest-input');
        if (!inp) return;
        var text = String(inp.value || '').trim();
        if (!text) return;
        inp.value = '';
        push(esc(text), true);
        var thinking = push('<span class="animate-pulse">✍️ بيفكر…</span>', false);
        var done = function (html) { if (thinking) thinking.innerHTML = html; var box = msgs(); if (box) box.scrollTop = box.scrollHeight; };
        if (typeof window.ysrGuestAsk !== 'function') { done('المساعد مش جاهز دلوقتي — جرب تاني.'); return; }
        Promise.resolve(window.ysrGuestAsk(text)).then(done).catch(function (err) {
            done('حصلت مشكلة: ' + esc((err && err.message) || 'خطأ'));
        });
    };

    // رفع مفتاح المساعد للسحابة من جهاز المشرف (لوحده، من غير ما يضغط حاجة)
    window.ysrPushKeyIfAdmin = async function (silent) {
        try {
            if (!false) return;
            var local = '';
            try { local = String((JSON.parse(localStorage.getItem('yousry_ai_cfg_v1') || '{}') || {}).key || '').trim(); } catch (e) { return; }
            if (!local) return;
            if (String(window.__ysrAssistantKey || '').trim() === local) return;
            var a = (typeof api === 'function') ? api() : null;
            if (!a || !a.db || !a.ref || !a.set) return;
            await a.set(a.ref(a.db, 'settings/assistantKey'), local);
            window.__ysrAssistantKey = local;
            try { if (typeof window.ysrOnCloudKey === 'function') window.ysrOnCloudKey(local); } catch (e) {}
            if (!silent) { try { toast('مفتاح المساعد بقى شغال عند كل الطلبة والزوار ✅', '☁️'); } catch (e) {} }
        } catch (e) {}
    };
    setTimeout(function () { try { window.ysrPushKeyIfAdmin(true); } catch (e) {} }, 6000);
    setTimeout(function () { try { window.ysrPushKeyIfAdmin(true); } catch (e) {} }, 12000);
})();
