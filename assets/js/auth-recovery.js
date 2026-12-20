(function () {
  'use strict';
  var PATH = 'recoveryRequests';
  /* بعد ما الطالب يغير كلمة السر، فايربيس بترجعه للصفحة دي عندنا */
  function continueUrl() {
    try { return location.origin + '/reset-done.html'; } catch (e) { return ''; }
  }
  function resetAction(url) {
    return url ? { url: url, handleCodeInApp: false } : undefined;
  }
  function api() { return window.__ysrApi || null; }
  function field(id) { return document.getElementById(id); }
  function message(text, bad) {
    var box = field('recovery-msg');
    if (!box) return;
    box.className = bad ? 'auth-err' : 'rec-ok';
    box.textContent = text;
  }
  window.ysrForgotPassword = function () { window.openRecoverySheet(); };
  window.openRecoverySheet = function () {
    var modal = field('auth-modal');
    if (modal) modal.classList.remove('hidden');
    var login = field('login-form'), signup = field('signup-form'), sheet = field('recovery-sheet');
    if (login) login.classList.add('hidden');
    if (signup) signup.classList.add('hidden');
    if (sheet) sheet.classList.remove('hidden');
    var email = field('login-email'), contact = field('recovery-contact');
    if (email && contact && email.value) contact.value = email.value;
    var box = field('recovery-msg');
    if (box) { box.classList.add('hidden'); box.textContent = ''; }
    if (contact) setTimeout(function () { try { contact.focus(); } catch (e) {} }, 60);
  };
  window.closeRecoverySheet = function () {
    var sheet = field('recovery-sheet');
    if (sheet) sheet.classList.add('hidden');
    try { window.switchAuthTab('login'); } catch (e) {}
  };
  window.submitRecoveryRequest = async function (ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var email = String((field('recovery-contact') || {}).value || '').trim().toLowerCase();
    var note = String((field('recovery-note') || {}).value || '').trim().slice(0, 240);
    var btn = ev && ev.currentTarget && ev.currentTarget.querySelector('.auth-cta');
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) {
      message('اكتب بريد إلكتروني صحيح عشان نبعت رابط الاسترجاع.', true);
      return;
    }
    var a = api();
    if (!a || !a.auth || !a.sendPasswordResetEmail) {
      message('الاتصال لسه بيجهز. جرّب تاني بعد لحظة.', true);
      return;
    }
    if (btn) btn.classList.add('is-loading');
    var requestId = '';
    try {
      var logRes = await fetch('/api/push', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'recovery-create', email: email, note: note }), keepalive: true
      });
      var logData = await logRes.json();
      if (logData && logData.ok) requestId = String(logData.requestId || '');
      else console.warn('[recovery] server log could not be saved');
    } catch (e) { console.warn('[recovery] server log unavailable'); }
    var sent = false;
    try {
      await a.sendPasswordResetEmail(a.auth, email, resetAction(continueUrl()));
      sent = true;
    } catch (e) {}
    if (requestId) {
      try {
        fetch('/api/push', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ event: 'recovery-finish', requestId: requestId, status: sent ? 'sent' : 'failed' }), keepalive: true
        }).catch(function () {});
      } catch (e) {}
    }
    if (sent) {
      message('لو البريد مسجل في المنصة، هيجيلك رابط تغيير كلمة السر. افحص الوارد والرسائل غير المرغوب فيها. مش وصلك في دقيقتين؟ ابعت طلب تاني أو كلّم المشرف.', false);
      var form = field('recovery-form');
      if (form) { try { form.reset(); } catch (e) {} }
      if (!requestId) console.warn('[recovery] request was not logged for admin review');
    } else {
      message('مش قادرين نبعت رابط الاسترجاع دلوقتي. جرّب تاني بعد شوية، ولو المشكلة كملت كلّم المشرف من المنصة.', true);
    }
    if (btn) btn.classList.remove('is-loading');
  };
})();
