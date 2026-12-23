// ガイドのページ: 「いまここ」の記録と、たたまれた所へのリンクを開く処理。
(function () {
    'use strict';
    const KEY = 'granblueGuide.now';
    const nodes = Array.from(document.querySelectorAll('.node'));

    function mark(n) {
        nodes.forEach((d) => {
            const k = Number(d.dataset.n);
            d.classList.toggle('now', k === n);
            d.classList.toggle('past', n > 0 && k < n);
        });
        document.querySelectorAll('.where a').forEach((a) => a.classList.toggle('sel', Number(a.dataset.now) === n && a === document.querySelector(`.where a[data-now="${n}"]`)));
    }

    // 目的の要素を囲む、たたまれた所をすべて開く
    function reveal(id) {
        const el = document.getElementById(id);
        if (!el) return null;
        for (let p = el; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
        return el;
    }

    document.addEventListener('click', (e) => {
        const a = e.target.closest('a[href^="#"]');
        if (!a) return;
        const id = decodeURIComponent(a.getAttribute('href').slice(1));
        if (a.dataset.now) {
            const n = Number(a.dataset.now);
            try { localStorage.setItem(KEY, String(n)); } catch (_) {}
            mark(n);
        }
        const el = reveal(id);
        if (el) {
            e.preventDefault();
            history.replaceState(null, '', '#' + id);
            el.scrollIntoView({ block: 'start' });
            el.classList.add('flash');
            setTimeout(() => el.classList.remove('flash'), 1600);
        }
    });

    let saved = 0;
    try { saved = Number(localStorage.getItem(KEY)) || 0; } catch (_) {}
    if (saved) mark(saved);
    if (location.hash) {
        const el = reveal(decodeURIComponent(location.hash.slice(1)));
        if (el) el.scrollIntoView();
    }
})();
