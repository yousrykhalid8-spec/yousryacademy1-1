/* =====================================================================
   منظم — ربط تليجرام (كود ٦ أرقام من داخل حسابك)
   بيركب كارت في صفحة «إعداداتي» وبيستخدم /api/telegram?action=linkcode
   السيرفر هو اللي بيولّد الكود وبيتحقق من حسابك — مفيش أي بيانات سرية هنا.
   ===================================================================== */
(function () {
  'use strict';

  var CARD_ID = 'ysr-tg-link-card';
  var API = '/api/telegram?action=linkcode';
  var tries = 0;
  var timer = null;

  function api() { return window.__ysrApi || null; }
  function authUser() {
    try {
      var a = api();
      return (a && a.auth && a.auth.currentUser) ? a.auth.currentUser : null;
    } catch (e) { return null; }
  }
  function toast(msg, icon) {
    try { if (typeof window.showToast === 'function') window.showToast(msg, icon || '🤖'); } catch (e) {}
  }
  function q(id) { return document.getElementById(id); }

  function card() {
    var wrap = document.createElement('div');
    wrap.id = CARD_ID;
    wrap.className = 'rounded-2xl border border-slate-200 dark:border-slate-700 p-4 space-y-2.5';
    wrap.innerHTML =
      '<p class="text-[12px] font-black">🤖 ربط تليجرام</p>' +
      '<p class="text-[11px] font-bold text-slate-500 dark:text-slate-400 leading-relaxed">اربط حسابك ببوت الدعم على تليجرام عشان تسأل عن اشتراكك وكورساتك. الكود ٦ أرقام، صالح ١٠ دقايق، ومرة واحدة.</p>' +
      '<button id="ysr-tg-btn" type="button" class="w-full py-2.5 rounded-xl bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-black cursor-pointer">طلّع كود الربط</button>' +
      '<div id="ysr-tg-out" class="hidden space-y-2"></div>' +
      '<p class="text-[10px] font-bold text-slate-400">إحنا عمرنا ما بنطلب منك كلمة السر — الكود بس.</p>';
    return wrap;
  }

  function showCode(code, expiresAt) {
    var out = q('ysr-tg-out');
    if (!out) return;
    out.classList.remove('hidden');
    out.innerHTML =
      '<div class="p-3 rounded-xl bg-slate-100 dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 text-center space-y-1.5">' +
        '<div id="ysr-tg-code" dir="ltr" style="font-size:30px;font-weight:900;letter-spacing:.35em;line-height:1.2">' + String(code).replace(/[^0-9]/g, '') + '</div>' +
        '<div id="ysr-tg-left" class="text-[10px] font-bold text-slate-500 dark:text-slate-400">—</div>' +
      '</div>' +
      '<button id="ysr-tg-copy" type="button" class="w-full py-2 rounded-xl bg-slate-100 dark:bg-midnight-800 border border-slate-200 dark:border-slate-700 text-[11px] font-black cursor-pointer">📋 انسخ الكود</button>' +
      '<p class="text-[10px] font-bold text-slate-400 leading-relaxed">افتح البوت على تليجرام وابعت الكود في رسالة. لو انتهت مدته، طلّع كود جديد من هنا.</p>';

    var copy = q('ysr-tg-copy');
    if (copy) {
      copy.onclick = function () {
        var txt = String(code);
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(txt).then(function () { toast('الكود اتنسخ', '📋'); },
            function () { toast('انسخه بإيدك: ' + txt, '📋'); });
        } else {
          toast('الكود: ' + txt, '📋');
        }
      };
    }

    if (timer) { clearInterval(timer); timer = null; }
    var end = Number(expiresAt) || (Date.now() + 10 * 60 * 1000);
    var paint = function () {
      var left = Math.max(0, Math.round((end - Date.now()) / 1000));
      var box = q('ysr-tg-left');
      if (box) {
        var m = Math.floor(left / 60);
        var s = left % 60;
        box.textContent = left > 0
          ? ('صالح ' + m + ':' + (s < 10 ? '0' + s : s) + ' — بعدها اطلب كود جديد')
          : 'الكود انتهى — اطلب كود جديد';
      }
      if (left <= 0 && timer) { clearInterval(timer); timer = null; }
    };
    paint();
    timer = setInterval(paint, 1000);
  }

  function getToken() {
    var u = authUser();
    if (!u || typeof u.getIdToken !== 'function') return Promise.resolve('');
    return u.getIdToken().catch(function () { return ''; });
  }

  function requestCode(btn) {
    var old = btn ? btn.textContent : '';
    if (btn) { btn.disabled = true; btn.textContent = 'بنطلّع الكود…'; }
    getToken().then(function (tok) {
      if (!tok) {
        toast('سجّل دخول الأول عشان تطلع كود الربط', '🔐');
        return null;
      }
      return fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': 'Bearer ' + tok },
        body: '{}'
      }).then(function (r) {
        return r.json().catch(function () { return null; }).then(function (j) {
          if (!r.ok || !j || !j.ok) {
            var msg = (j && j.error) || ('مش قادر أطلع الكود (' + r.status + ')');
            toast(msg, '⚠️');
            return null;
          }
          return j;
        });
      });
    }).then(function (j) {
      if (j && j.code) showCode(j.code, j.expiresAt);
    }).catch(function () {
      toast('مش قادر أطلع الكود دلوقتي — جرب تاني', '⚠️');
    }).then(function () {
      if (btn) { btn.disabled = false; btn.textContent = old || 'طلّع كود الربط'; }
    });
  }

  function inject() {
    var host = q('page-settings-view');
    if (!host) return false;
    if (q(CARD_ID)) return true;
    var box = host.querySelector('div');
    if (!box) return false;
    var c = card();
    box.appendChild(c);
    var btn = q('ysr-tg-btn');
    if (btn) btn.onclick = function () { requestCode(btn); };
    return true;
  }

  function boot() {
    if (inject()) return;
    tries += 1;
    if (tries > 60) return;
    setTimeout(boot, 600);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
