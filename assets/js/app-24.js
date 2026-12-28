// قسم «جسم الإنسان 3D»: بوابة كود + فتح العارض (بيتحمّل عند أول استخدام بس).
(function () {
  'use strict';

  var initialized = false;

  function initialize() {
  var modal = document.getElementById('ysr-anatomy-modal');
  var mount = document.getElementById('ysr-anatomy-mount');
  if (!modal || !mount) return false;

  var DB_URL = 'https://yousrychat-default-rtdb.firebaseio.com';
  var CODES_PATH = 'yousry_codes'; // نفس أكواد الكورسات
  var UNLOCK_KEY = 'ysr_anatomy_unlock';
  var DEVICE_KEY = 'ysr_anatomy_device';
  var TRIES_KEY = 'ysr_anatomy_tries';
  var MAX_TRIES = 5;
  var LOCK_MS = 60 * 1000;

  var gate = null;
  var busy = false;

  /* ---------------- helpers ---------------- */


  function now() {
    return Date.now();
  }

  /** الفتح المحفوظ: {code, exp, uid | dev}. */
  function unlock() {
    try {
      var raw = localStorage.getItem(UNLOCK_KEY);
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || typeof o !== 'object') return null;
      return o;
    } catch (e) {
      return null;
    }
  }

  /** الفتح صالح لو مش منتهي AND نفس الحساب (أو نفس الجهاز لو الكود اتفعّل من غير تسجيل دخول). */
  function unlocked() {
    var u = unlock();
    if (!u) return false;
    if (u.exp && now() > Number(u.exp)) return false;
    var acc = currentAccount();
    if (u.uid) return !!acc && String(acc.uid) === String(u.uid);
    if (u.dev) return String(u.dev) === String(deviceId());
    return false;
  }

  function saveUnlock(code, exp) {
    var acc = currentAccount();
    var rec = { code: String(code || ''), exp: exp || 0, at: now() };
    if (acc && acc.uid) rec.uid = acc.uid;
    else rec.dev = deviceId();
    try {
      localStorage.setItem(UNLOCK_KEY, JSON.stringify(rec));
    } catch (e) {}
  }

  function clearUnlock() {
    try {
      localStorage.removeItem(UNLOCK_KEY);
    } catch (e) {}
  }

  /** الحساب المسجّل دخوله دلوقتي (لو فيه). */
  function currentAccount() {
    try {
      var a = window.__ysrApi;
      var u = (a && a.auth && a.auth.currentUser) || window.currentUser || null;
      if (u && u.uid) return { uid: String(u.uid), name: String(u.name || u.displayName || u.email || '') };
    } catch (e) {}
    return null;
  }

  function deviceId() {
    try {
      var d = localStorage.getItem(DEVICE_KEY);
      if (!d) {
        d = 'dev-' + Math.random().toString(36).slice(2, 10) + now().toString(36).slice(-4);
        localStorage.setItem(DEVICE_KEY, d);
      }
      return d;
    } catch (e) {
      return 'dev-anon';
    }
  }

  function tries() {
    try {
      var raw = localStorage.getItem(TRIES_KEY);
      if (!raw) return { n: 0, at: 0 };
      var o = JSON.parse(raw);
      if (!o || typeof o.n !== 'number') return { n: 0, at: 0 };
      if (o.at && now() - o.at > LOCK_MS) return { n: 0, at: 0 };
      return o;
    } catch (e) {
      return { n: 0, at: 0 };
    }
  }

  function bumpTries() {
    var t = tries();
    t.n += 1;
    t.at = now();
    try {
      localStorage.setItem(TRIES_KEY, JSON.stringify(t));
    } catch (e) {}
    return t;
  }

  function clearTries() {
    try {
      localStorage.removeItem(TRIES_KEY);
    } catch (e) {}
  }


  /* ---------------- أكواد الاشتراك ---------------- */

  function api() {
    return window.__ysrApi && window.__ysrApi.db && window.__ysrApi.ref ? window.__ysrApi : null;
  }

  /** قراءة كود من yousry_codes/{code}. */
  function readCode(code) {
    var a = api();
    if (a && a.get) {
      return Promise.race([
        a.get(a.ref(a.db, CODES_PATH + '/' + code)).then(function (snap) {
          return (snap && snap.val && snap.val()) || null;
        }),
        new Promise(function (res) {
          setTimeout(function () {
            res(undefined);
          }, 4000);
        }),
      ]).then(function (v) {
        return v === undefined ? restGet(code) : v;
      }).catch(function () {
        return restGet(code);
      });
    }
    return restGet(code);
  }

  function restGet(code) {
    if (!window.fetch) return Promise.resolve(null);
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () {
      if (ctl) ctl.abort();
    }, 4000);
    return fetch(DB_URL + '/' + CODES_PATH + '/' + code + '.json', ctl ? { signal: ctl.signal } : {})
      .then(function (r) {
        clearTimeout(timer);
        if (!r.ok) return null;
        return r.json();
      })
      .catch(function () {
        clearTimeout(timer);
        return null;
      });
  }

  /** تفعيل الكود أول استخدام: بنكتب activatedAt/expiresAt على نفس المسار. */
  function activateCode(code, rec) {
    var days = Math.max(0, parseInt(rec && rec.durationDays, 10) || 0);
    var exp = days > 0 ? now() + days * 864e5 : 0;
    var acc = currentAccount();
    var patch = {
      status: 'active',
      activatedAt: now(),
      expiresAt: exp || null,
      requestedBy: { deviceId: deviceId(), name: (acc && acc.name) || '', at: now() },
    };
    // الربط بحساب الطالب أول مرة (مش بالجهاز) — يشتغل على أي جهاز ليه وميتنقلش لغيره
    if (acc && acc.uid) {
      patch.boundUid = acc.uid;
      patch.boundName = acc.name || '';
      patch.boundAt = now();
    } else {
      patch.boundDevice = deviceId();
      patch.boundAt = now();
    }
    var a = api();
    if (a && a.update) {
      return a.update(a.ref(a.db, CODES_PATH + '/' + code), patch).then(function () {
        return exp;
      }).catch(function () {
        return restPatch(code, patch, exp);
      });
    }
    return restPatch(code, patch, exp);
  }

  function restPatch(code, patch, exp) {
    if (!window.fetch) return Promise.resolve(exp);
    return fetch(DB_URL + '/' + CODES_PATH + '/' + code + '.json', {
      method: 'PATCH',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(patch),
    })
      .then(function (r) {
        return r.ok ? exp : 0;
      })
      .catch(function () {
        return 0;
      });
  }

  function scopeHasAnatomy(rec) {
    var sc = String((rec && rec.scope) || 'course');
    return sc === 'anatomy' || sc === 'both';
  }

  /** نتيجة الفحص: { ok, exp, msg } */
  /** الكود مربوط بحساب؟ لازم نفس الحساب. مربوط بجهاز (لو اتفعّل من غير تسجيل دخول)؟ لازم نفس الجهاز. */
  function bindingOk(rec) {
    var acc = currentAccount();
    if (rec.boundUid) {
      if (!acc || !acc.uid) return { ok: false, msg: 'الكود ده مربوط بحساب. سجّل دخولك الأول وبعدين اكتبه.' };
      if (String(acc.uid) !== String(rec.boundUid)) return { ok: false, msg: 'الكود ده مستخدم بحساب تاني ومينفعش يتنقل.' };
      return { ok: true };
    }
    if (rec.boundDevice) {
      if (String(rec.boundDevice) !== String(deviceId())) return { ok: false, msg: 'الكود ده مستخدم على جهاز تاني ومينفعش يتنقل.' };
    }
    return { ok: true };
  }

  function checkCode(code) {
    return readCode(code).then(function (rec) {
      if (!rec) return { ok: false, msg: 'الكود ده غلط. اتأكد منه وجرّب تاني.' };
      if (!scopeHasAnatomy(rec)) return { ok: false, msg: 'الكود ده لكورسات، مش لقسم جسم الإنسان.' };
      var b = bindingOk(rec);
      if (!b.ok) return b;
      var st = String(rec.status || 'unused');
      if (st === 'rejected' || st === 'revoked') return { ok: false, msg: 'الكود ده اتلغى. كلّم الباشمهندس يسري.' };
      if (st === 'active' || st === 'used') {
        var exp = Number(rec.expiresAt || 0);
        if (exp && now() > exp) return { ok: false, msg: 'الكود ده انتهت مدته. اطلب كود جديد.' };
        return { ok: true, exp: exp };
      }
      // unused → بنفعّله أول استخدام
      return activateCode(code, rec).then(function (exp) {
        if (!exp && !(parseInt(rec.durationDays, 10) > 0)) return { ok: true, exp: 0 };
        return exp ? { ok: true, exp: exp } : { ok: false, msg: 'مش قادر أفعّل الكود دلوقتي. جرّب تاني.' };
      });
    });
  }

  /* ---------------- البوابة ---------------- */

  function buildGate() {
    if (gate) return gate;
    gate = document.createElement('div');
    gate.className = 'ya-gate';
    gate.setAttribute('role', 'dialog');
    gate.setAttribute('aria-modal', 'true');
    gate.setAttribute('aria-labelledby', 'ya-gate-title');
    gate.innerHTML =
      '<div class="ya-gate-card">' +
      '<button type="button" class="ya-gate-x" aria-label="إغلاق">✕</button>' +
      '<div class="ya-gate-badge">قسم مدفوع</div>' +
      '<h3 id="ya-gate-title">جسم الإنسان 3D</h3>' +
      '<p class="ya-gate-sub">اكتب كود الاشتراك اللي خدته من الباشمهندس يسري. الكود بيفتح القسم للمدة المتفق عليها.</p>' +
      '<form class="ya-gate-form" autocomplete="off">' +
      '<input class="ya-gate-input" type="text" inputmode="numeric" maxlength="8" dir="ltr" autocomplete="off" spellcheck="false" placeholder="٨ أرقام" aria-label="كود الدخول">' +
      '<button type="submit" class="ya-gate-btn">افتح القسم</button>' +
      '</form>' +
      '<p class="ya-gate-msg" role="status" aria-live="polite"></p>' +
      '<p class="ya-gate-help">مش معاك كود؟ كلّم الباشمهندس يسري على واتساب من زرار الدعم.</p>' +
      '</div>';
    document.body.appendChild(gate);

    gate.querySelector('.ya-gate-x').addEventListener('click', closeGate);
    gate.addEventListener('click', function (e) {
      if (e.target === gate) closeGate();
    });
    gate.querySelector('form').addEventListener('submit', function (e) {
      e.preventDefault();
      submit();
    });
    return gate;
  }

  function openGate(preMsg) {
    buildGate();
    gate.classList.add('open');
    document.body.style.overflow = 'hidden';
    var input = gate.querySelector('.ya-gate-input');
    var msg = gate.querySelector('.ya-gate-msg');
    msg.textContent = preMsg || '';
    msg.className = preMsg ? 'ya-gate-msg err' : 'ya-gate-msg';
    var t = tries();
    if (t.n >= MAX_TRIES) {
      msg.textContent = 'جرّبت كتير. استنى دقيقة وجرّب تاني.';
      msg.classList.add('err');
    }
    setTimeout(function () {
      try {
        input.focus();
      } catch (e) {}
    }, 120);
  }

  function closeGate() {
    if (!gate) return;
    gate.classList.remove('open');
    if (!modal.classList.contains('ya-open')) document.body.style.overflow = '';
  }

  function submit() {
    if (busy) return;
    var input = gate.querySelector('.ya-gate-input');
    var msg = gate.querySelector('.ya-gate-msg');
    var value = String(input.value || '').replace(/\D/g, '');
    if (value.length !== 8) {
      msg.textContent = 'الكود ٨ أرقام. اتأكد منه وجرّب تاني.';
      msg.className = 'ya-gate-msg err';
      return;
    }
    if (!value) {
      msg.textContent = 'اكتب الكود الأول.';
      msg.className = 'ya-gate-msg err';
      return;
    }
    var t = tries();
    if (t.n >= MAX_TRIES) {
      msg.textContent = 'جرّبت كتير. استنى دقيقة وجرّب تاني.';
      msg.className = 'ya-gate-msg err';
      return;
    }
    busy = true;
    msg.textContent = 'بنراجع الكود…';
    msg.className = 'ya-gate-msg';

    checkCode(value)
      .then(function (res) {
        busy = false;
        if (res && res.ok) {
          saveUnlock(value, res.exp);
          clearTries();
          input.value = '';
          closeGate();
          openViewer();
        } else {
          var tt = bumpTries();
          msg.textContent =
            tt.n >= MAX_TRIES ? 'جرّبت كتير. استنى دقيقة وجرّب تاني.' : (res && res.msg) || 'الكود غلط. جرّب تاني.';
          msg.className = 'ya-gate-msg err';
          input.select();
        }
      })
      .catch(function () {
        busy = false;
        msg.textContent = 'حصلت مشكلة في الاتصال. جرّب تاني.';
        msg.className = 'ya-gate-msg err';
      });
  }

  /* ---------------- معمل جسم الإنسان (ملف يسري زي ما هو) ---------------- */

  var LAB_SRC = 'assets/anatomy/aefdcb2c67acbaa5ea3927f759ba47c5.html';
  var labFrame = null;

  function ensureFrame() {
    if (labFrame) return labFrame;
    labFrame = document.createElement('iframe');
    labFrame.id = 'ysr-anatomy-frame';
    labFrame.className = 'ya-lab-frame';
    labFrame.setAttribute('title', 'معمل جسم الإنسان');
    labFrame.setAttribute('allow', 'fullscreen; autoplay; clipboard-write');
    labFrame.setAttribute('allowfullscreen', '');
    labFrame.setAttribute('loading', 'eager');
    labFrame.setAttribute('referrerpolicy', 'no-referrer');
    mount.appendChild(labFrame);
    return labFrame;
  }

  function openViewer() {
    var f = ensureFrame();
    if (!f.getAttribute('src')) f.setAttribute('src', LAB_SRC);
    modal.classList.add('ya-open');
    document.body.style.overflow = 'hidden';
  }

  window.ysrAnatomyClose = function () {
    modal.classList.remove('ya-open');
    document.body.style.overflow = '';
    if (labFrame) {
      labFrame.src = 'about:blank';
      labFrame.remove();
      labFrame = null;
    }
  };

  /** يتأكد من الكود نفسه لو الشبكة سامحة — لو بقى ملغي/منتهي/لحساب تاني يقفل. */
  function revalidate(code) {
    if (!code) return;
    readCode(code)
      .then(function (rec) {
        if (rec === undefined || rec === null) return; // مفيش اتصال — نسيب الفتح المحفوظ
        var bad = false;
        if (!rec || !scopeHasAnatomy(rec)) bad = true;
        else if (rec.status === 'rejected' || rec.status === 'revoked') bad = true;
        else if (rec.expiresAt && now() > Number(rec.expiresAt)) bad = true;
        else if (!bindingOk(rec).ok) bad = true;
        if (bad) {
          clearUnlock();
          window.ysrAnatomyClose();
          openGate('الفتح ده مبقى صالح (حساب مختلف أو الكود انتهى). اكتب الكود تاني.');
        }
      })
      .catch(function () {});
  }

  window.ysrAnatomyOpen = function () {
    var u = unlock();
    if (unlocked()) {
      openViewer();
      revalidate(u && u.code);
      return;
    }
    var why = '';
    if (u) {
      var acc = currentAccount();
      if (u.exp && now() > Number(u.exp)) why = 'مدة الفتح خلصت. اكتب كود جديد.';
      else if (u.uid && (!acc || String(acc.uid) !== String(u.uid))) why = 'الفتح ده كان لحساب تاني على الجهاز. اكتب كودك.';
      clearUnlock();
    }
    openGate(why);
  };

  // للتجربة من الكونسول: يمسح الفتح المحفوظ على الجهاز
  window.ysrAnatomyLock = function () {
    try {
      localStorage.removeItem(UNLOCK_KEY);
    } catch (e) {}
    window.ysrAnatomyClose();
  };

  modal.addEventListener('click', function (event) {
    if (event.target === modal) window.ysrAnatomyClose();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (gate && gate.classList.contains('open')) closeGate();
    else if (modal.classList.contains('ya-open')) window.ysrAnatomyClose();
  });

  initialized = true;
  return true;
  }

  document.addEventListener('click', function (event) {
    var target = event.target;
    if (target && target.nodeType !== 1) target = target.parentElement;
    var entry = target && target.closest ? target.closest('#anatomy-body-entry') : null;
    if (!entry) return;
    event.preventDefault();
    if (!initialized && !initialize()) return;
    if (typeof window.ysrAnatomyOpen === 'function') window.ysrAnatomyOpen();
  });

  initialize();
})();
