/* ===================== YSR — emoji → line-SVG icon layer =====================
   The product uses one icon language: 1.7px line SVG on currentColor.
   This replaces every decorative emoji in the rendered DOM with its line icon,
   without touching the markup or any JS string.
   ========================================================================== */
(function () {
  'use strict';
  if (window.__dsIcons) return;
  window.__dsIcons = true;

  function s(p) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + p + '</svg>';
  }
  var I = {
    target: s('<circle cx="12" cy="12" r="8.2"/><circle cx="12" cy="12" r="3.4"/><circle cx="12" cy="12" r=".8" fill="currentColor" stroke="none"/>'),
    flame: s('<path d="M12 3.2c3 3 4.6 5 4.6 8a4.6 4.6 0 0 1-9.2 0c0-1.3.4-2.3 1.2-3.4"/><path d="M12 21a2.6 2.6 0 0 0 2.6-2.6c0-1.6-1.3-2.5-2.6-4-1.3 1.5-2.6 2.4-2.6 4A2.6 2.6 0 0 0 12 21Z"/>'),
    check: s('<path d="M4.5 12.5 9.5 17.5 19.5 6.5"/>'),
    x: s('<path d="M6 6l12 12M18 6 6 18"/>'),
    calendar: s('<rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M7.5 2.5V8m9-5.5V8M3 11h18"/>'),
    clock: s('<circle cx="12" cy="12" r="8.6"/><path d="M12 7.4v5l3.4 2"/>'),
    timer: s('<circle cx="12" cy="13.4" r="7.6"/><path d="M9.4 2.6h5.2M12 5.8v2"/><path d="M12 13.4V9.8"/>'),
    hourglass: s('<path d="M7 3h10M7 21h10"/><path d="M8 3v3.4c0 2 4 3.4 4 5.6s-4 3.6-4 5.6V21"/><path d="M16 3v3.4c0 2-4 3.4-4 5.6s4 3.6 4 5.6V21"/>'),
    book: s('<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v18H6.5A2.5 2.5 0 0 1 4 18.5z"/><path d="M8 3v18"/>'),
    cap: s('<path d="M22 9.4 12 5 2 9.4l10 4.4 10-4.4Z"/><path d="M6.6 11.5V16c0 1.7 2.4 3 5.4 3s5.4-1.3 5.4-3v-4.5"/><path d="M22 9.4V15"/>'),
    note: s('<path d="M4 4.5A2.5 2.5 0 0 1 6.5 2H16l4 4v13.5A2.5 2.5 0 0 1 17.5 22h-11A2.5 2.5 0 0 1 4 19.5z"/><path d="M15 2v5h5"/><path d="M8 13h8M8 17h5"/>'),
    pin: s('<path d="M12 21s6.5-6.1 6.5-11A6.5 6.5 0 0 0 5.5 10c0 4.9 6.5 11 6.5 11Z"/><circle cx="12" cy="10" r="2.4"/>'),
    lock: s('<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.6 0V10"/>'),
    unlock: s('<rect x="4.5" y="10" width="15" height="10.5" rx="2.5"/><path d="M8.2 10V7.6a3.8 3.8 0 0 1 7.3-1.2"/>'),
    bell: s('<path d="M6.4 9.4a5.6 5.6 0 0 1 11.2 0c0 4 1.4 5.6 1.4 5.6H5s1.4-1.6 1.4-5.6Z"/><path d="M10 18.4a2.2 2.2 0 0 0 4 0"/>'),
    chat: s('<path d="M20.5 11.6a7.9 7.9 0 0 1-8.1 7.8H8.2L4 22v-4.3a7.9 7.9 0 0 1-1.5-4.6A7.9 7.9 0 0 1 10.4 5h2a7.9 7.9 0 0 1 8.1 6.6Z"/><path d="M9 11h6"/>'),
    trash: s('<path d="M4 7h16"/><path d="M9.5 7V4.8h5V7"/><path d="M6.5 7l.9 12.2A2 2 0 0 0 9.4 21h5.2a2 2 0 0 0 2-1.8L17.5 7"/><path d="M10 11v6m4-6v6"/>'),
    plus: s('<path d="M12 5v14M5 12h14"/>'),
    star: s('<path d="m12 3.6 2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 17l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8L12 3.6Z"/>'),
    trophy: s('<path d="M7.5 4h9v4.4a4.5 4.5 0 0 1-9 0Z"/><path d="M7.5 5.4H4.6v1.5A3.2 3.2 0 0 0 7.7 10"/><path d="M16.5 5.4h2.9v1.5A3.2 3.2 0 0 1 16.3 10"/><path d="M12 12.9V17m-3.4 3.4h6.8"/>'),
    chart: s('<path d="M4 20V4"/><path d="M4 20h16"/><path d="M8 16.4v-4.2m4 4.2V8.6m4 7.8v-6"/>'),
    gear: s('<circle cx="12" cy="12" r="3.2"/><path d="M12 2.4v2.4m0 14.4v2.4M2.4 12h2.4m14.4 0h2.4M5.2 5.2l1.7 1.7m10.2 10.2 1.7 1.7m0-13.6-1.7 1.7M6.9 17.1l-1.7 1.7"/>'),
    search: s('<circle cx="10.6" cy="10.6" r="6.4"/><path d="m15.4 15.4 4.2 4.2"/>'),
    user: s('<circle cx="12" cy="8" r="3.6"/><path d="M4.8 20.4a7.2 7.2 0 0 1 14.4 0"/>'),
    phone: s('<rect x="6.5" y="2.4" width="11" height="19.2" rx="2.6"/><path d="M10.6 18.6h2.8"/>'),
    bulb: s('<path d="M9.4 17.4a5.6 5.6 0 1 1 5.2 0"/><path d="M9.8 20.4h4.4"/>'),
    bolt: s('<path d="M13.4 2.6 5.8 13.4h5l-1.2 8 7.6-10.8h-5l1.2-8Z"/>'),
    muscle: s('<path d="M4.6 8.4c3-2.4 6.4-2 8.4.4l4.4 5.4c1.4 1.8 1 4.2-1 5-1.6.6-3-.2-3.8-1.6l-1-1.8-4.2-1.4C5 13.8 3.4 11.6 4.6 8.4Z"/>'),
    brain: s('<path d="M12 5.4a2.8 2.8 0 0 0-5.4-.6A2.9 2.9 0 0 0 4.4 8c-1 1-1 2.6-.2 3.6-.8 1.2-.4 3 .9 3.6.1 1.6 1.5 2.8 3.1 2.8H12Z"/><path d="M12 5.4a2.8 2.8 0 0 1 5.4-.6A2.9 2.9 0 0 1 19.6 8c1 1 1 2.6.2 3.6.8 1.2.4 3-.9 3.6-.1 1.6-1.5 2.8-3.1 2.8H12Z"/><path d="M12 5.4V18"/>'),
    heart: s('<path d="M12 20s-7.6-4.6-7.6-9.6A4.4 4.4 0 0 1 12 7.6a4.4 4.4 0 0 1 7.6 2.8C19.6 15.4 12 20 12 20Z"/>'),
    help: s('<circle cx="12" cy="12" r="8.6"/><path d="M9.6 9.4a2.5 2.5 0 1 1 3.2 2.4c-.6.2-.8.7-.8 1.3v.5"/><circle cx="12" cy="17" r=".9" fill="currentColor" stroke="none"/>'),
    info: s('<circle cx="12" cy="12" r="8.6"/><path d="M12 11v5.4"/><circle cx="12" cy="7.8" r=".9" fill="currentColor" stroke="none"/>'),
    video: s('<rect x="3" y="6" width="12.5" height="12" rx="2.4"/><path d="m15.5 11 5.5-3.2v8.4L15.5 13"/>'),
    play: s('<path d="M8 4.8 19 12 8 19.2Z"/>'),
    refresh: s('<path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.4h-4.4"/>'),
    moon: s('<path d="M20 14.4A8.2 8.2 0 0 1 9.6 4a8.6 8.6 0 1 0 10.4 10.4Z"/>'),
    sun: s('<circle cx="12" cy="12" r="4.2"/><path d="M12 2.6v2.2m0 14.4v2.2M2.6 12h2.2m14.4 0h2.2M5.4 5.4l1.6 1.6m10 10 1.6 1.6m0-13.2-1.6 1.6M7 17l-1.6 1.6"/>'),
    pencil: s('<path d="M4 20h4.2L20 8.2a2.4 2.4 0 0 0-3.4-3.4L4.8 16.6Z"/><path d="M15.4 6.4 17.6 8.6"/>'),
    clipboard: s('<rect x="5" y="4.6" width="14" height="16.4" rx="2.4"/><path d="M9 4.6V3.2h6v1.4"/><path d="M8.6 11h6.8M8.6 15h4.6"/>'),
    flask: s('<path d="M9.4 3h5.2v4.6l4 10.2A2 2 0 0 1 16.8 21H7.2a2 2 0 0 1-1.8-3.2l4-10.2V3Z"/><path d="M7.4 14.4h9.2"/>'),
    home: s('<path d="M3.6 10.4 12 3.6l8.4 6.8V20a1.4 1.4 0 0 1-1.4 1.4h-4.6V15H9.6v6.4H5A1.4 1.4 0 0 1 3.6 20Z"/>'),
    coin: s('<circle cx="12" cy="12" r="8.4"/><path d="M12 7.6v8.8M14.4 9.6H10.8a1.9 1.9 0 0 0 0 3.8h2.4a1.9 1.9 0 0 1 0 3.8H9.6"/>'),
    gift: s('<rect x="3.4" y="8.6" width="17.2" height="4" rx="1.2"/><path d="M5.2 12.6V20a1.4 1.4 0 0 0 1.4 1.4h10.8a1.4 1.4 0 0 0 1.4-1.4v-7.4"/><path d="M12 8.6V21.4"/><path d="M12 8.6C10.6 5 9.4 3.4 7.8 3.4a2.2 2.2 0 0 0 0 5.2Zm0 0c1.4-3.6 2.6-5.2 4.2-5.2a2.2 2.2 0 0 1 0 5.2Z"/>'),
    link: s('<path d="M10 14a4 4 0 0 1 0-5.6l2-2a4 4 0 0 1 5.6 5.6l-1 1"/><path d="M14 10a4 4 0 0 1 0 5.6l-2 2A4 4 0 0 1 6.4 12l1-1"/>'),
    dot: s('<circle cx="12" cy="12" r="3"/>')
  };

  var EMO = {
    '🎯': 'target', '🔥': 'flame', '✅': 'check', '☑️': 'check', '✔️': 'check', '❌': 'x', '✕': 'x', '✖️': 'x', '❎': 'x',
    '📅': 'calendar', '🗓️': 'calendar', '🗓': 'calendar', '⏰': 'clock', '🕐': 'clock', '🕑': 'clock', '🕒': 'clock', '🕓': 'clock', '🕔': 'clock', '🕕': 'clock', '⌛': 'hourglass', '⏳': 'hourglass', '⏱️': 'timer', '⏱': 'timer', '⌚': 'clock',
    '📚': 'book', '📖': 'book', '📕': 'book', '📗': 'book', '📘': 'book', '📙': 'book', '🎓': 'cap', '🏫': 'home', '🏠': 'home',
    '📝': 'note', '📄': 'note', '🗒️': 'note', '📋': 'clipboard', '📌': 'pin', '📍': 'pin',
    '🔒': 'lock', '🔐': 'lock', '🔓': 'unlock', '🔔': 'bell', '🔕': 'bell', '📢': 'bell', '📣': 'bell',
    '💬': 'chat', '🗨️': 'chat', '💭': 'chat', '🗑️': 'trash', '🗑': 'trash', '➕': 'plus', '＋': 'plus', '✚': 'plus',
    '⭐': 'star', '🌟': 'star', '✨': 'star', '🏆': 'trophy', '🥇': 'trophy', '🥈': 'trophy', '🥉': 'trophy',
    '📈': 'chart', '📉': 'chart', '📊': 'chart', '⚙️': 'gear', '⚙': 'gear', '🔧': 'gear', '🛠️': 'gear',
    '🔍': 'search', '🔎': 'search', '👤': 'user', '👥': 'user', '🙋': 'user', '📱': 'phone', '📲': 'phone', '☎️': 'phone',
    '💡': 'bulb', '⚡': 'bolt', '💪': 'muscle', '🧠': 'brain', '❤️': 'heart', '❤': 'heart', '💚': 'heart', '💙': 'heart',
    '❓': 'help', '❔': 'help', 'ℹ️': 'info', 'ℹ': 'info', '🎬': 'video', '📹': 'video', '▶️': 'play', '▶': 'play', '⏯️': 'play',
    '🔄': 'refresh', '🔁': 'refresh', '🔃': 'refresh', '🌙': 'moon', '🌛': 'moon', '☀️': 'sun', '☀': 'sun', '🌞': 'sun',
    '✏️': 'pencil', '✍️': 'pencil', '🖊️': 'pencil', '🧪': 'flask', '🔬': 'flask', '💰': 'coin', '💵': 'coin', '💸': 'coin', '🎁': 'gift', '🔗': 'link', '🔖': 'note', '🏷️': 'note', '🏷': 'note', '📑': 'note', '🧾': 'note', '🗂️': 'note', '🈯': 'book', '🔠': 'book', '🔡': 'book', '📓': 'book', '📔': 'book', '📒': 'book',
    '🚀': 'bolt', '🌟': 'star', '🙌': 'star', '😀': 'star', '👍': 'check', '👌': 'check', '🤝': 'link', '🆕': 'plus', '🆓': 'star', '📶': 'chart', '🎵': 'play', '🎶': 'play', '🎨': 'star', '🧩': 'star', '🕹️': 'play', '🎮': 'play', '🏅': 'trophy', '📎': 'link', '🖼️': 'video', '🖥️': 'phone', '💻': 'phone', '⌨️': 'phone', '🖱️': 'phone', '🔌': 'bolt', '🧭': 'target', '🗺️': 'pin', '⚖️': 'chart', '🧮': 'chart', '📐': 'chart', '📏': 'chart', '🔢': 'chart', '🅰️': 'book', '🔤': 'book', '🈶': 'book', '🉐': 'book'
  };

  var keys = Object.keys(EMO).sort(function (a, b) { return b.length - a.length; });
  var re;
  try {
    re = new RegExp('(' + keys.map(function (k) { return k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); }).join('|') + '|[\\uFE0F\\u200D\\u20E3])', 'g');
  } catch (e) { return; }

  var SKIP = /^(SCRIPT|STYLE|TEXTAREA|CODE|PRE|OPTION)$/;

  function swap(root) {
    if (!root || root.nodeType !== 1 && root.nodeType !== 9) return;
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
      acceptNode: function (n) {
        if (!n.nodeValue) return NodeFilter.FILTER_REJECT;
        if (SKIP.test(n.parentNode && n.parentNode.nodeName)) return NodeFilter.FILTER_REJECT;
        if (n.parentNode && n.parentNode.classList && n.parentNode.classList.contains('ds-i')) return NodeFilter.FILTER_REJECT;
        return NodeFilter.FILTER_ACCEPT;
      }
    });
    var nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    for (var i = 0; i < nodes.length; i++) {
      var node = nodes[i], t = node.nodeValue;
      re.lastIndex = 0;
      if (!re.test(t)) continue;
      re.lastIndex = 0;
      var frag = document.createDocumentFragment(), last = 0, m;
      while ((m = re.exec(t))) {
        if (m.index > last) frag.appendChild(document.createTextNode(t.slice(last, m.index)));
        var name = EMO[m[1]];
        if (name) {
          var span = document.createElement('span');
          span.className = 'ds-i';
          span.setAttribute('aria-hidden', 'true');
          span.innerHTML = I[name] || I.dot;
          frag.appendChild(span);
        }
        last = m.index + m[1].length;
      }
      if (last < t.length) frag.appendChild(document.createTextNode(t.slice(last)));
      if (node.parentNode) node.parentNode.replaceChild(frag, node);
    }
  }
  window.dsSwapEmoji = swap;

  var queued = false;
  function scan() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      swap(document.body);
    });
  }

  function start() {
    swap(document.body);
    try {
      var mo = new MutationObserver(function (muts) {
        for (var i = 0; i < muts.length; i++) {
          if (muts[i].addedNodes && muts[i].addedNodes.length) { scan(); return; }
        }
      });
      mo.observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    setTimeout(scan, 900);
    setTimeout(scan, 2200);
    setTimeout(scan, 4200);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})();
