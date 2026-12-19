(function () {
    function initV2UI() {
      var t = document.querySelector('.wave-letters');
      if (t && !t.dataset.done) {
        var txt = t.textContent; t.textContent = ''; t.dataset.done = '1';
        for (var i = 0; i < txt.length; i++) {
          var s = document.createElement('span');
          s.className = 'wl' + (txt[i] === ' ' ? ' sp' : '');
          s.textContent = txt[i] === ' ' ? '\u00A0' : txt[i];
          s.style.animationDelay = (i * 0.12) + 's';
          t.appendChild(s);
        }
      }
      var chips = document.getElementById('ai-subject-chips');
      if (chips && !chips.dataset.done && typeof AI_KB !== 'undefined') {
        chips.dataset.done = '1';
        chips.innerHTML = AI_KB.map(function (s) { return aiChip(s.emoji + ' ' + s.name, 'منهج ' + s.name); }).join('');
      }
    }
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initV2UI); else initV2UI();
    window.addEventListener('load', initV2UI);
  })();
