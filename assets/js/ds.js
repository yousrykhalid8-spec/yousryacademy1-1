/* ===================== YSR DESIGN SYSTEM — motion + states engine ===================== */
(function () {
  'use strict';
  if (window.__dsReady) return;
  window.__dsReady = true;

  var REDUCE = false;
  try { REDUCE = window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) {}
  var FINE = true;
  try { FINE = window.matchMedia('(hover: hover) and (pointer: fine)').matches; } catch (e) {}

  /* ---------- line icons (1.7px stroke, currentColor) ---------- */
  var ICONS = {
    empty: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4.5" width="18" height="15" rx="2.5"/><path d="M3 9h18M8 4.5V9"/><path d="M8.5 14h7"/></svg>',
    alert: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3.6 21 19.4H3L12 3.6Z"/><path d="M12 9.4v4.3"/><circle cx="12" cy="16.6" r=".9" fill="currentColor" stroke="none"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M22 9.5 12 5 2 9.5l10 4.5 10-4.5Z"/><path d="M6.5 11.6V16c0 1.7 2.5 3 5.5 3s5.5-1.3 5.5-3v-4.4"/><path d="M22 9.5V15"/></svg>',
    search: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.4 15.4 4.1 4.1"/></svg>',
    chat: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 11.6a7.9 7.9 0 0 1-8.1 7.8H8.2L4 22v-4.3a7.9 7.9 0 0 1-1.5-4.6A7.9 7.9 0 0 1 10.4 5h2a7.9 7.9 0 0 1 8.1 6.6Z"/><path d="M9 11h6"/></svg>'
  };

  var DS = window.DS = {};

  DS.icon = function (name) { return ICONS[name] || ICONS.empty; };

  /* ---------- states ---------- */
  DS.state = function (kind, o) {
    o = o || {};
    var k = (kind === 'error') ? 'error' : (kind === 'loading' ? 'loading' : 'empty');
    if (k === 'loading') return DS.skeleton(o.count || 3);
    var ic = (k === 'error') ? ICONS.alert : (ICONS[o.icon] || ICONS.empty);
    return '<div class="ds-state' + (k === 'error' ? ' is-error' : '') + '">' +
      '<div class="ds-ico">' + ic + '</div>' +
      '<div class="ds-t">' + (o.title || 'مفيش بيانات هنا') + '</div>' +
      (o.sub ? '<div class="ds-s">' + o.sub + '</div>' : '') +
      (o.action ? '<button class="ds-act" onclick="' + o.action + '">' + (o.actionLabel || 'إعادة المحاولة') + '</button>' : '') +
      '</div>';
  };

  DS.skeleton = function (n) {
    var one = '<div class="ds-sk-card"><div class="ds-sk" style="height:104px"></div>' +
      '<div class="ds-sk" style="height:12px;width:62%"></div>' +
      '<div class="ds-sk" style="height:10px;width:86%"></div>' +
      '<div class="ds-sk" style="height:10px;width:44%"></div></div>';
    var out = '<div class="ds-sk-wrap" style="grid-template-columns:repeat(auto-fill,minmax(220px,1fr));grid-column:1/-1">';
    for (var i = 0; i < n; i++) out += one;
    return out + '</div>';
  };

  DS.fail = function (el, err, retry) {
    if (!el) return;
    el.innerHTML = DS.state('error', {
      title: 'مش قادرين نحمّل القسم ده',
      sub: 'حصلت مشكلة في تحميل البيانات. جرّب تاني، ولو المشكلة كملت البيانات محفوظة عندك ومش هتضيع.',
      action: retry || '', actionLabel: 'إعادة المحاولة'
    });
    try { console.warn('[DS] section failed', err); } catch (e) {}
  };

  /* ---------- reveal on scroll ---------- */
  var io = null;
  function ensureIO() {
    if (io || !('IntersectionObserver' in window)) return io;
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('in');
          io.unobserve(en.target);
        }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    return io;
  }

  DS.reveal = function (root) {
    root = root || document;
    var els = root.querySelectorAll('.ds-reveal:not(.in)');
    if (REDUCE) { for (var i = 0; i < els.length; i++) els[i].classList.add('in'); return; }
    var o = ensureIO();
    for (var j = 0; j < els.length; j++) {
      var el = els[j];
      if (!el.style.getPropertyValue('--ds-d')) el.style.setProperty('--ds-d', Math.min(j, 8) * 45 + 'ms');
      if (o) o.observe(el); else el.classList.add('in');
    }
  };

  DS.mark = function (sel, stagger) {
    var nodes = document.querySelectorAll(sel);
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].classList.contains('ds-reveal')) continue;
      nodes[i].classList.add('ds-reveal');
      if (stagger !== false) nodes[i].style.setProperty('--ds-d', Math.min(i, 8) * 55 + 'ms');
    }
    DS.reveal(document);
  };

  /* ---------- count-up ---------- */
  function animateNumber(el, to, dur) {
    if (!el) return;
    var from = parseInt(el.getAttribute('data-ds-cur') || '0', 10);
    if (isNaN(from)) from = 0;
    if (isNaN(to)) to = 0;
    if (from === to) { el.textContent = String(to); return; }
    el.setAttribute('data-ds-cur', String(to));
    if (REDUCE) { el.textContent = String(to); return; }
    var t0 = performance.now();
    dur = dur || 620;
    function step(t) {
      var p = Math.min(1, (t - t0) / dur);
      var e = 1 - Math.pow(1 - p, 3);
      el.textContent = String(Math.round(from + (to - from) * e));
      if (p < 1) requestAnimationFrame(step);
      else el.textContent = String(to);
    }
    requestAnimationFrame(step);
  }
  DS.count = animateNumber;

  var NUM_IDS = ['banner-done-count', 'banner-backlog-count', 'pomo-today-count', 'tasbeeh-session-count', 'tasbeeh-total-count'];
  DS.numbers = function () {
    NUM_IDS.forEach(function (id) {
      var el = document.getElementById(id);
      if (!el) return;
      var v = parseInt(String(el.textContent).replace(/[^\d]/g, ''), 10);
      if (isNaN(v)) return;
      if (el.getAttribute('data-ds-cur') === String(v)) return;
      if (!el.getAttribute('data-ds-cur')) el.setAttribute('data-ds-cur', '0');
      animateNumber(el, v);
    });
  };

  /* ---------- weekly chart: draws itself, answers a tap ---------- */
  DS.chart = function () {
    var svg = document.getElementById('learning-activity-svg');
    if (!svg) return;
    var paths = svg.querySelectorAll('path');
    if (!paths.length) return;
    for (var i = 0; i < paths.length; i++) {
      var p = paths[i];
      var L = 0;
      try { L = p.getTotalLength(); } catch (e) { L = 0; }
      if (!L) continue;
      p.style.transition = 'none';
      p.style.strokeDasharray = L;
      p.style.strokeDashoffset = REDUCE ? 0 : L;
      (function (path, len, idx) {
        setTimeout(function () {
          path.style.transition = 'stroke-dashoffset 900ms cubic-bezier(.22,1,.36,1)';
          path.style.strokeDashoffset = 0;
        }, 60 + idx * 130);
      })(p, L, i);
    }
    var dots = svg.querySelectorAll('circle');
    for (var d = 0; d < dots.length; d++) {
      (function (c, k) {
        c.style.transformBox = 'fill-box';
        c.style.transformOrigin = 'center';
        c.style.transform = REDUCE ? 'none' : 'scale(0)';
        c.style.transition = 'transform 420ms cubic-bezier(.34,1.56,.64,1)';
        setTimeout(function () { c.style.transform = 'scale(1)'; }, 700 + k * 45);
      })(dots[d], d);
    }
    chartTap(svg);
  };

  function chartTap(svg) {
    if (svg.getAttribute('data-ds-tap')) return;
    svg.setAttribute('data-ds-tap', '1');
    var box = null;
    function point(ev) {
      box = svg.getBoundingClientRect();
      var padX = 45, padY = 18, w = 700, h = 140;
      var px = ((ev.clientX - box.left) / box.width) * w;
      var i = Math.round(((px - padX) / (w - padX * 2)) * 6);
      i = Math.max(0, Math.min(6, i));
      return { i: i, x: padX + (i / 6) * (w - padX * 2), py: ev.clientY };
    }
    function show(ev) {
      var pt = point(ev);
      var guide = svg.querySelector('.ds-chart-guide');
      var g = svg.querySelector('#ds-chart-g');
      if (!g) {
        var ns = 'http://www.w3.org/2000/svg';
        g = document.createElementNS(ns, 'g');
        g.setAttribute('id', 'ds-chart-g');
        g.innerHTML = '<line class="ds-chart-guide" x1="0" y1="18" x2="0" y2="122"/>' +
          '<rect class="ds-chart-tip" x="0" y="0" width="86" height="24" rx="7"/>' +
          '<text class="ds-chart-tip-t" x="0" y="16" text-anchor="middle">0</text>';
        svg.appendChild(g);
      }
      g.style.display = '';
      var line = g.querySelector('.ds-chart-guide');
      line.setAttribute('x1', pt.x); line.setAttribute('x2', pt.x);
      var rect = g.querySelector('rect');
      var txt = g.querySelector('text');
      var days = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
      var real = (typeof window.ysrWeeklyReal === 'function') ? window.ysrWeeklyReal() : [0,0,0,0,0,0,0];
      var v = Math.round(real[pt.i] || 0);
      var tx = Math.max(48, Math.min(652, pt.x));
      rect.setAttribute('x', tx - 43);
      txt.setAttribute('x', tx);
      txt.textContent = days[pt.i] + ' · ' + v + 'د';
      rect.setAttribute('width', '96'); rect.setAttribute('x', tx - 48);
    }
    svg.addEventListener('pointerdown', function (ev) { svg.setAttribute('data-ds-hold', '1'); show(ev); });
    svg.addEventListener('pointermove', function (ev) { if (svg.getAttribute('data-ds-hold') === '1') show(ev); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(function (t) {
      svg.addEventListener(t, function () {
        svg.removeAttribute('data-ds-hold');
        var g = svg.querySelector('#ds-chart-g');
        if (g) g.style.display = 'none';
      });
    });
  }


  /* ---------- replace lone dashes / "لا توجد" stubs with a real state block ---------- */
  DS.tidyEmpty = function () {
    var nodes = document.querySelectorAll('#page-settings-view div, #page-settings-view p, #page-settings-view span, #page-courses-view div');
    for (var i = 0; i < nodes.length; i++) {
      var el = nodes[i];
      if (el.children.length) continue;
      if (el.closest('.ds-state')) continue;
      var t = (el.textContent || '').trim();
      if (t === '\u2014' || t === '-' || t === '\u0644\u0627 \u062a\u0648\u062c\u062f \u0628\u064a\u0627\u0646\u0627\u062a') {
        el.innerHTML = '<span class="ds-hint">\u0645\u0641\u064a\u0634 \u062c\u062f\u064a\u062f \u0647\u0646\u0627 \u0644\u0633\u0647</span>';
      }
    }
  };

  /* ---------- press + tilt ---------- */
  function attachTilt(el) {
    if (!FINE || REDUCE || el.getAttribute('data-ds-tilt') === '1') return;
    el.setAttribute('data-ds-tilt', '1');
    el.classList.add('ds-tilt');
    el.addEventListener('pointermove', function (ev) {
      var r = el.getBoundingClientRect();
      var dx = (ev.clientX - r.left) / r.width - 0.5;
      var dy = (ev.clientY - r.top) / r.height - 0.5;
      el.style.setProperty('--ds-ry', (dx * 5).toFixed(2) + 'deg');
      el.style.setProperty('--ds-rx', (-dy * 5).toFixed(2) + 'deg');
    });
    el.addEventListener('pointerleave', function () {
      el.style.setProperty('--ds-ry', '0deg');
      el.style.setProperty('--ds-rx', '0deg');
    });
  }

  DS.press = function (root) {
    root = root || document;
    var nodes = root.querySelectorAll('#courses-grid > div, #weekly-schedule-grid > div, #page-study-view > section > div, .ds-card');
    for (var i = 0; i < nodes.length; i++) {
      if (nodes[i].getAttribute('data-ds-press') !== '1') {
        nodes[i].setAttribute('data-ds-press', '1');
        nodes[i].classList.add('ds-press');
      }
      if (nodes[i].closest('#courses-grid')) attachTilt(nodes[i]);
    }
  };

  /* ---------- drag reorder (schedule items inside a day) ---------- */
  var drag = null;
  function scheduleFromOnclick(btn) {
    var oc = (btn && btn.getAttribute('onclick')) || '';
    var m = oc.match(/deleteScheduleItem\('([^']+)',\s*(\d+)\)/);
    return m ? { day: m[1], id: Number(m[2]) } : null;
  }

  DS.sortable = function () {
    var grid = document.getElementById('weekly-schedule-grid');
    if (!grid || grid.getAttribute('data-ds-wired') === '1') return;
    grid.setAttribute('data-ds-wired', '1');

    grid.addEventListener('pointerdown', function (ev) {
      var item = ev.target.closest('[data-ds-item]');
      if (!item) return;
      if (ev.target.closest('button')) return;
      var cont = item.parentElement;
      if (!cont) return;
      drag = { item: item, cont: cont, startY: ev.clientY, moved: false, id: item.getAttribute('data-ds-id'), day: item.getAttribute('data-ds-day') };
      item.setPointerCapture && item.setPointerCapture(ev.pointerId);
    });

    grid.addEventListener('pointermove', function (ev) {
      if (!drag) return;
      if (!drag.moved && Math.abs(ev.clientY - drag.startY) < 6) return;
      if (!drag.moved) { drag.moved = true; drag.item.classList.add('ds-dragging'); }
      ev.preventDefault();
      var kids = Array.prototype.slice.call(drag.cont.children).filter(function (k) { return k.hasAttribute('data-ds-item'); });
      for (var i = 0; i < kids.length; i++) {
        var r = kids[i].getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2 && kids[i] !== drag.item) {
          drag.cont.insertBefore(drag.item, kids[i]);
          break;
        }
      }
    });

    function end() {
      if (!drag) return;
      var d = drag; drag = null;
      d.item.classList.remove('ds-dragging');
      if (!d.moved) return;
      var day = d.day;
      var order = Array.prototype.slice.call(d.cont.querySelectorAll('[data-ds-item]')).map(function (n) { return Number(n.getAttribute('data-ds-id')); });
      try {
        var arr = (window.appState && appState.schedule && appState.schedule[day]) || [];
        var byId = {};
        arr.forEach(function (it) { byId[it.id] = it; });
        var next = order.map(function (id) { return byId[id]; }).filter(Boolean);
        arr.forEach(function (it) { if (next.indexOf(it) === -1) next.push(it); });
        appState.schedule[day] = next;
        if (typeof window.saveState === 'function') window.saveState();
        if (typeof window.showToast === 'function') window.showToast('اتظبط ترتيب مهام يوم ' + day, '');
      } catch (e) {}
    }
    grid.addEventListener('pointerup', end);
    grid.addEventListener('pointercancel', end);
    window.addEventListener('pointerup', end);
  };

  DS.markSchedule = function () {
    var grid = document.getElementById('weekly-schedule-grid');
    if (!grid) return;
    var items = grid.querySelectorAll('[onclick*="deleteScheduleItem"]');
    for (var i = 0; i < items.length; i++) {
      var info = scheduleFromOnclick(items[i]);
      if (!info) continue;
      var box = items[i].parentElement;
      if (!box) continue;
      var row = items[i].closest('div[class*="p-2"]');
      if (!row) continue;
      row.setAttribute('data-ds-item', '1');
      row.setAttribute('data-ds-id', String(info.id));
      row.setAttribute('data-ds-day', info.day);
      if (box.getAttribute('data-ds-sortable') !== '1') box.setAttribute('data-ds-sortable', '1');
    }
  };

  /* ---------- page enter ---------- */
  DS.afterPage = function (page) {
    var el = document.getElementById('page-' + page + '-view');
    if (el) {
      el.classList.remove('ds-page-in');
      void el.offsetWidth;
      el.classList.add('ds-page-in');
    }
    DS.press(el || document);
    DS.mark('#page-' + page + '-view > section, #page-' + page + '-view > div');
    DS.numbers();
    if (page === 'study') { DS.chart(); DS.markSchedule(); DS.sortable(); }
    if (page === 'courses') DS.mark('#courses-grid > div');
    try { DS.tidyEmpty(); } catch (e) {}
    DS.reveal(document);
  };

  /* ---------- boot ---------- */
  function boot() {
    DS.press(document);
    DS.mark('#page-study-view > section, #page-study-view > div');
    DS.numbers();
    DS.chart();
    DS.markSchedule();
    DS.sortable();
    DS.reveal(document);
    try { DS.tidyEmpty(); } catch (e) {}
  }

  document.addEventListener('DOMContentLoaded', function () { setTimeout(boot, 700); });
  window.addEventListener('load', function () { setTimeout(boot, 300); });
  setTimeout(boot, 2200);

  /* ---------- wrap page switch: loading state on first entry + transition ---------- */
  function wrapSwitch() {
    if (typeof window.switchAppPage !== 'function' || window.switchAppPage.__ds) return;
    var orig = window.switchAppPage;
    var seen = {};
    window.switchAppPage = function (page) {
      var firstCourses = (page === 'courses' && !seen.courses);
      if (firstCourses) {
        seen.courses = true;
        var g = document.getElementById('courses-grid');
        if (g) g.innerHTML = DS.skeleton(3);
      }
      var r = orig.apply(this, arguments);
      DS.afterPage(page);
      if (firstCourses) {
        var g2 = document.getElementById('courses-grid');
        if (g2) g2.innerHTML = DS.skeleton(3);
        setTimeout(function () {
          try { if (typeof window.renderCourses === 'function') window.renderCourses(); }
          catch (e) { DS.fail(g2, e, "window.renderCourses()"); }
        }, 560);
      }
      return r;
    };
    window.switchAppPage.__ds = true;
  }

  /* ---------- wrap renderers ---------- */
  function wrapRender(name, after) {
    var fn = window[name];
    if (typeof fn !== 'function' || fn.__ds) return;
    var w = function () {
      var out = fn.apply(this, arguments);
      try { after(); } catch (e) { console.warn('[DS] after ' + name, e); }
      return out;
    };
    w.__ds = true;
    window[name] = w;
  }

  function boot2() {
    wrapSwitch();
    wrapRender('renderCourses', function () { DS.mark('#courses-grid > div'); DS.press(document); DS.reveal(document); });
    wrapRender('renderSchedule', function () { DS.markSchedule(); DS.sortable(); DS.press(document); });
    wrapRender('renderLearningActivityChart', function () { DS.chart(); });
    wrapRender('renderAll', function () { DS.numbers(); DS.press(document); });
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot2);
  else boot2();
  setTimeout(boot2, 900);
  setTimeout(boot2, 2500);
})();

/* ===================== AUTH SCREEN behaviour ===================== */
(function () {
  'use strict';
  window.switchAuthTab = function (tab) {
    var isLogin = tab !== 'signup';
    var lf = document.getElementById('login-form'), sf = document.getElementById('signup-form');
    var lt = document.getElementById('auth-tab-login'), st = document.getElementById('auth-tab-signup');
    if (lf) lf.classList.toggle('hidden', !isLogin);
    if (sf) sf.classList.toggle('hidden', isLogin);
    if (lt) { lt.classList.toggle('is-on', isLogin); lt.setAttribute('aria-selected', String(isLogin)); }
    if (st) { st.classList.toggle('is-on', !isLogin); st.setAttribute('aria-selected', String(!isLogin)); }
    var eb = document.getElementById('auth-error-box');
    if (eb) { eb.classList.add('hidden'); eb.textContent = ''; }
  };

  document.addEventListener('click', function (e) {
    var eye = e.target.closest && e.target.closest('[data-eye]');
    if (eye) {
      var box = eye.closest('.fld'); var inp = box && box.querySelector('input');
      if (inp) {
        var show = inp.type === 'password';
        inp.type = show ? 'text' : 'password';
        eye.style.color = show ? '#ff9a5c' : '';
      }
    }
  });

  function wrapSubmit(name) {
    var fn = window[name];
    if (typeof fn !== 'function' || fn.__dsAuth) return;
    var w = function (ev) {
      var form = ev && ev.target;
      var btn = form && form.querySelector('.auth-cta');
      if (btn) btn.classList.add('is-loading');
      var done = function () { if (btn) btn.classList.remove('is-loading'); };
      try {
        var r = fn.apply(this, arguments);
        if (r && typeof r.then === 'function') { r.then(done, done); setTimeout(done, 6000); }
        else { setTimeout(done, 900); }
        return r;
      } catch (err) { done(); throw err; }
    };
    w.__dsAuth = true;
    window[name] = w;
  }
  setTimeout(function () { wrapSubmit('handleLogin'); wrapSubmit('handleSignUp'); }, 800);
  setTimeout(function () { wrapSubmit('handleLogin'); wrapSubmit('handleSignUp'); }, 2500);
})();

/* ===================== PASSWORD RECOVERY ===================== */
(function () {
  'use strict';
  var PATH = 'recoveryRequests';

  function api() { return window.__ysrApi || null; }
  function keyOf() { return 'r' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function isAdmin() { try { return !!(window.ysrOwnerAdmin && window.ysrOwnerAdmin()); } catch (e) { return false; } }

  window.openRecoverySheet = function () {
    var sh = document.getElementById('recovery-sheet');
    var lf = document.getElementById('login-form'), sf = document.getElementById('signup-form');
    if (lf) lf.classList.add('hidden');
    if (sf) sf.classList.add('hidden');
    if (sh) sh.classList.remove('hidden');
    var le = document.querySelector('#login-form #login-email');
    var rc = document.getElementById('recovery-contact');
    if (rc && le && le.value) rc.value = le.value;
    var msg = document.getElementById('recovery-msg');
    if (msg) { msg.classList.add('hidden'); msg.textContent = ''; }
    if (rc) setTimeout(function () { try { rc.focus(); } catch (e) {} }, 60);
  };
  window.closeRecoverySheet = function () {
    var sh = document.getElementById('recovery-sheet');
    if (sh) sh.classList.add('hidden');
    try { window.switchAuthTab('login'); } catch (e) {}
  };

  window.submitRecoveryRequest = function (ev) {
    if (ev && ev.preventDefault) ev.preventDefault();
    var contact = (document.getElementById('recovery-contact') || {}).value || '';
    var note = (document.getElementById('recovery-note') || {}).value || '';
    var msg = document.getElementById('recovery-msg');
    var btn = ev && ev.target && ev.target.querySelector('.auth-cta');
    contact = String(contact).trim();
    if (!contact) { if (msg) { msg.className = 'auth-err'; msg.textContent = 'اكتب إيميلك أو رقمك الأول'; } return; }
    var a = api();
    if (!a || !a.ref || !a.db || !a.set) {
      if (msg) { msg.className = 'auth-err'; msg.textContent = 'الاتصال بالسيرفر لسه بيجهز — استنى ثانية وجرب'; }
      return;
    }
    if (btn) btn.classList.add('is-loading');
    var rec = { contact: contact, note: note, status: 'pending', ts: Date.now(), createdAt: new Date().toISOString() };
    try {
      var k = keyOf();
      var pr = a.set(a.ref(a.db, PATH + '/' + k), rec);
      var done = function () {
        if (btn) btn.classList.remove('is-loading');
        if (msg) { msg.className = 'rec-ok'; msg.textContent = 'وصل طلبك للمشرف — هيبعتلك رابط تغيير كلمة السر على ' + contact; }
        var f = document.getElementById('recovery-form');
        if (f) { try { f.reset(); } catch (e) {} }
      };
      if (pr && pr.then) pr.then(done, function () { if (btn) btn.classList.remove('is-loading'); if (msg) { msg.className = 'auth-err'; msg.textContent = 'مش قادرين نبعت الطلب دلوقتي — جرب تاني'; } });
      else done();
    } catch (e) {
      if (btn) btn.classList.remove('is-loading');
      if (msg) { msg.className = 'auth-err'; msg.textContent = 'مش قادرين نبعت الطلب دلوقتي — جرب تاني'; }
    }
  };

  /* ---------- admin list ---------- */
  function ago(ts) {
    var s = Math.max(1, Math.round((Date.now() - ts) / 1000));
    if (s < 60) return 'دلوقتي';
    if (s < 3600) return 'من ' + Math.round(s / 60) + ' دقيقة';
    if (s < 86400) return 'من ' + Math.round(s / 3600) + ' ساعة';
    return 'من ' + Math.round(s / 86400) + ' يوم';
  }


  /* ---------- in-app notification for a new request ---------- */
  var seenIds = null;
  function notifyAdmin(items) {
    var dot = document.querySelector('.monazzam-nav-unread');
    if (dot) { if (items.length) dot.removeAttribute('hidden'); else dot.setAttribute('hidden', ''); }
    var bell = document.getElementById('ysr-bell-btn');
    if (bell) {
      var b = bell.querySelector('.rec-badge');
      if (!b) { b = document.createElement('span'); b.className = 'rec-badge'; bell.appendChild(b); }
      b.textContent = String(items.length);
      b.style.display = items.length ? 'grid' : 'none';
    }
  }
  function announce(r) {
    try { showToast('طلب استرجاع كلمة سر جديد: ' + r.contact, ''); } catch (e) {}
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('منظم — طلب استرجاع كلمة سر', { body: r.contact + ' بيطلب استرجاع كلمة السر' });
      }
    } catch (e) {}
  }

  function render(list) {
    var box = document.getElementById('recovery-list');
    var badge = document.getElementById('recovery-badge');
    if (!box) return;
    var items = list.filter(function (r) { return r && r.status === 'pending'; }).sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); });
    if (badge) { badge.textContent = String(items.length); badge.classList.toggle('hidden', items.length === 0); }
    if (!items.length) {
      box.innerHTML = (window.DS && DS.state) ? DS.state('empty', { title: 'مفيش طلبات مفتوحة', sub: 'أي طالب يدوس «نسيت كلمة السر» هيظهر هنا على طول.' }) : '';
      return;
    }
    box.innerHTML = items.map(function (r) {
      return '<div class="rec-row" data-id="' + r.id + '">' +
        '<div><div class="rec-who">' + (r.contact || '') + '</div>' +
        '<div class="rec-meta">' + ago(r.ts || Date.now()) + (r.note ? ' · ' + r.note : '') + '</div></div>' +
        '<div class="rec-acts">' +
        '<button class="rec-btn primary" onclick="recoverySendLink(\'' + r.id + '\',\'' + String(r.contact || '').replace(/'/g, '') + '\')">ابعت رابط</button>' +
        '<button class="rec-btn done" onclick="recoveryMarkDone(\'' + r.id + '\')">تم</button>' +
        '</div></div>';
    }).join('');
  }

  var cache = [];
  function initAdmin() {
    var card = document.getElementById('recovery-admin-card');
    if (!card) return;
    if (!isAdmin()) { card.classList.add('hidden'); return; }
    card.classList.remove('hidden');
    var a = api();
    if (!a || !a.ref || !a.onValue) return;
    try {
      a.onValue(a.ref(a.db, PATH), function (snap) {
        var v = snap && snap.val ? snap.val() : null;
        cache = v ? Object.keys(v).map(function (k) { var o = v[k] || {}; o.id = k; return o; }) : [];
        render(cache);
        var pend = cache.filter(function (r) { return r && r.status === 'pending'; });
        notifyAdmin(pend);
        if (seenIds) {
          pend.forEach(function (r) { if (!seenIds[r.id]) announce(r); });
        }
        seenIds = {};
        pend.forEach(function (r) { seenIds[r.id] = 1; });
      });
    } catch (e) {}
  }

  function patch(id, data) {
    var a = api();
    if (!a || !a.update) return null;
    try { return a.update(a.ref(a.db, PATH + '/' + id), data); } catch (e) { return null; }
  }

  window.recoveryMarkDone = function (id) {
    var p = patch(id, { status: 'done', doneAt: Date.now() });
    cache = cache.map(function (r) { if (r.id === id) r.status = 'done'; return r; });
    render(cache);
    if (p && p.then) p.then(null, function () {});
  };

  window.recoverySendLink = function (id, contact) {
    var a = api();
    if (!a || !a.sendPasswordResetEmail || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact)) {
      try { showToast('الطلب ده مش فيه إيميل صالح — ابعت الباسورد المؤقت بدل الرابط', ''); } catch (e) {}
      return;
    }
    try {
      a.sendPasswordResetEmail(a.auth, contact).then(function () {
        patch(id, { status: 'done', doneAt: Date.now(), via: 'reset-link' });
        try { showToast('اتبعت رابط الاسترجاع على ' + contact, ''); } catch (e) {}
      }, function () {
        try { showToast('فايربيس مش عارف يبعت الرابط — جرب الباسورد المؤقت', ''); } catch (e) {}
      });
    } catch (e) {}
  };

  window.ysrInitRecoveryAdmin = initAdmin;
  setTimeout(initAdmin, 1600);
  setTimeout(initAdmin, 4000);
  document.addEventListener('monazzam-page-change', function () { setTimeout(initAdmin, 300); });
})();
