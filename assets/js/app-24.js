(function () {
    'use strict';
    var parts = [
        { id: 'frontal', name: 'الفص الجبهي', text: 'يوجد في مقدمة الدماغ. تشارك أجزاؤه في الحركة الإرادية والكلام والذاكرة والانفعال، وفي مهارات مثل التخطيط وحل المشكلات.' },
        { id: 'parietal', name: 'الفص الجداري', text: 'يقع خلف الفص الجبهي في أعلى الدماغ. يدمج إشارات حسية من الجلد ويسهم في معالجة التذوق وبعض المعلومات البصرية.' },
        { id: 'temporal', name: 'الفص الصدغي', text: 'يوجد على جانبي الدماغ. يشارك في معالجة الصوت وبعض المعلومات البصرية؛ وتوجد تراكيب الذاكرة والانفعال في مناطق عميقة منه.' },
        { id: 'occipital', name: 'الفص القذالي', text: 'يوجد في مؤخرة الدماغ، ويسهم في معالجة المعلومات البصرية مثل الشكل واللون.' },
        { id: 'cerebellum', name: 'المخيخ', text: 'يقع أسفل الجزء الخلفي من المخ. ينسّق الحركة الإرادية ويساعد على تعلم المهارات الحركية.' },
        { id: 'brainstem', name: 'جذع الدماغ', text: 'يتصل بالحبل الشوكي، ويتكوّن من الدماغ الأوسط والجسر والنخاع المستطيل. يشارك في تنظيم وظائف أساسية مثل التنفس ونبض القلب.' }
    ];
    var modal = document.getElementById('brain-anatomy-modal');
    var list = document.getElementById('brain-part-list');
    var title = document.getElementById('brain-part-title');
    var description = document.getElementById('brain-part-description');
    if (!modal || !list || !title || !description) return;

    list.innerHTML = parts.map(function (part, index) {
        return '<button type="button" data-brain-part="' + part.id + '" aria-pressed="' + (index === 0 ? 'true' : 'false') + '" class="rounded-xl border px-3 py-2.5 text-[11px] font-black transition ' + (index === 0 ? 'border-orange-400 bg-orange-500/15 text-orange-200' : 'border-white/10 bg-white/5 text-slate-300 hover:border-orange-400/60') + '">' + part.name + '</button>';
    }).join('');
    function selectPart(id) {
        var part = parts.find(function (item) { return item.id === id; }) || parts[0];
        title.textContent = part.name;
        description.textContent = part.text;
        Array.prototype.forEach.call(list.querySelectorAll('[data-brain-part]'), function (button) {
            var active = button.getAttribute('data-brain-part') === part.id;
            button.setAttribute('aria-pressed', active ? 'true' : 'false');
            button.classList.toggle('border-orange-400', active);
            button.classList.toggle('bg-orange-500/15', active);
            button.classList.toggle('text-orange-200', active);
            button.classList.toggle('border-white/10', !active);
            button.classList.toggle('bg-white/5', !active);
            button.classList.toggle('text-slate-300', !active);
        });
    }
    list.addEventListener('click', function (event) {
        var button = event.target.closest('[data-brain-part]');
        if (button) selectPart(button.getAttribute('data-brain-part'));
    });
    window.ysrAnatomyOpenBrain = function () {
        selectPart('frontal');
        modal.classList.remove('hidden');
        modal.style.display = 'flex';
        document.body.style.overflow = 'hidden';
        var close = modal.querySelector('button[aria-label="إغلاق"]');
        if (close) close.focus();
    };
    window.ysrAnatomyCloseBrain = function () {
        modal.classList.add('hidden');
        modal.style.display = 'none';
        document.body.style.overflow = '';
    };
    modal.addEventListener('click', function (event) {
        if (event.target === modal) window.ysrAnatomyCloseBrain();
    });
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && !modal.classList.contains('hidden')) window.ysrAnatomyCloseBrain();
    });
})();
