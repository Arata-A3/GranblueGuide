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

    // 単語の説明: ページを動かさずに、小さな窓で見せる
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let pop = null;
    function termPop(title, body, more) {
        if (!pop) {
            pop = document.createElement('dialog');
            pop.className = 'panel term-pop';
            pop.innerHTML = '<div class="panel-head"><h2></h2><button type="button" class="panel-icon panel-close" aria-label="閉じる">'
                + '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div>'
                + '<div class="panel-body"><p class="term-body"></p><p class="term-more"></p></div>';
            pop.querySelector('.panel-close').addEventListener('click', () => pop.close());
            pop.addEventListener('click', (e) => { if (e.target === pop) pop.close(); });
            document.body.appendChild(pop);
        }
        pop.setAttribute('aria-label', title);
        pop.querySelector('h2').textContent = title;
        pop.querySelector('.term-body').innerHTML = body;
        pop.querySelector('.term-more').innerHTML = more || '';
        pop.querySelector('.term-more').hidden = !more;
        if (!pop.open) pop.showModal();
        pop.querySelector('.panel-body').scrollTop = 0;
        pop.querySelector('.panel-close').focus();
    }
    function showTerm(a) {
        const href = a.getAttribute('href');
        if (href.startsWith('#')) {
            const dt = document.getElementById(decodeURIComponent(href.slice(1)));
            if (!dt || dt.tagName !== 'DT') return false;
            const dd = dt.nextElementSibling;
            termPop(dt.textContent, dd ? dd.innerHTML : '');
            return true;
        }
        const m = /^items\.html#(.+)$/.exec(href);
        const D = window.GBG_DATA;
        const it = m && D && D.items.find((x) => x.id === decodeURIComponent(m[1]));
        if (!it) return false;
        termPop(it.name + (it.yomi ? `（${it.yomi}）` : ''), esc(it.desc), `<a href="${esc(href)}">素材一覧で使い道と出る所を見る</a>`);
        return true;
    }

    document.addEventListener('click', (e) => {
        const t = e.target.closest('a.t');
        if (t && !e.ctrlKey && !e.metaKey && !e.shiftKey && showTerm(t)) {
            e.preventDefault();
            return;
        }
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
