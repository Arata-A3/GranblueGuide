// どのページにも入れる共通の処理: メニュー、設定（明るさ）、変更の記録、オフライン用の登録。
(function () {
    'use strict';
    const KEY = 'granblueGuide.settings';
    const ICONS = {
        menu: '<path d="M4 6h16M4 12h16M4 18h16"/>',
        close: '<path d="M6 6l12 12M18 6L6 18"/>',
        settings: '<path d="M4 7h10M18 7h2M4 17h4M12 17h8"/><circle cx="16" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
        history: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
        back: '<path d="M15 6l-6 6 6 6"/>',
        auto: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/>',
        light: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
        dark: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
    };
    const icon = (name) => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`;
    const THEMES = [['auto', '端末に合わせる'], ['light', 'ライト'], ['dark', 'ダーク']];

    function load() {
        try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (_) { return {}; }
    }
    function save(s) {
        try { localStorage.setItem(KEY, JSON.stringify(s)); } catch (_) {}
    }

    // 明るさを当てて、ブラウザの上の帯の色も合わせる
    function applyTheme(a) {
        const root = document.documentElement;
        if (a === 'light' || a === 'dark') root.dataset.theme = a; else delete root.dataset.theme;
        const meta = document.querySelector('meta[name="theme-color"]');
        if (meta) meta.setAttribute('content', getComputedStyle(document.body).getPropertyValue('--bg').trim());
        document.querySelectorAll('.theme-btn').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.theme === (a || 'auto'))));
    }

    function makeDialog(cls, title, inner, backTo) {
        const d = document.createElement('dialog');
        d.className = 'panel ' + cls;
        d.setAttribute('aria-label', title);
        d.innerHTML = '<div class="panel-head">'
            + (backTo ? `<button type="button" class="panel-icon panel-back" aria-label="メニューに戻る">${icon('back')}</button>` : '')
            + `<h2>${title}</h2><button type="button" class="panel-icon panel-close" aria-label="閉じる">${icon('close')}</button></div>`
            + `<div class="panel-body">${inner}</div>`;
        d.querySelector('.panel-close').addEventListener('click', () => d.close());
        d.addEventListener('click', (e) => { if (e.target === d) d.close(); });
        if (backTo) d.querySelector('.panel-back').addEventListener('click', () => { d.close(); backTo().showModal(); });
        document.body.appendChild(d);
        return d;
    }

    let menu = null;
    let settings = null;
    const getMenu = () => menu;

    function build() {
        const ver = document.getElementById('ver');
        const verText = ver ? ver.textContent.trim() : '';
        menu = makeDialog('menu-panel', 'メニュー',
            `<button type="button" class="menu-item" data-act="settings">${icon('settings')}<span>設定</span></button>`
            + `<button type="button" class="menu-item" data-act="history">${icon('history')}<span>変更の記録</span><small>${verText}</small></button>`);
        settings = makeDialog('settings-panel', '設定',
            '<h3 class="set-h">明るさ</h3><div class="theme-row" role="group" aria-label="明るさ">'
            + THEMES.map(([k, label]) => `<button type="button" class="theme-btn" data-theme="${k}" aria-pressed="false">${icon(k)}<span>${label}</span></button>`).join('')
            + '</div>', getMenu);
        menu.querySelector('[data-act="settings"]').addEventListener('click', () => { menu.close(); settings.showModal(); });
        menu.querySelector('[data-act="history"]').addEventListener('click', () => { menu.close(); if (window.VersionHistory) VersionHistory.open('version.json'); });
        settings.querySelectorAll('.theme-btn').forEach((b) => b.addEventListener('click', () => {
            const s = load();
            s.appearance = b.dataset.theme === 'auto' ? undefined : b.dataset.theme;
            save(s);
            applyTheme(s.appearance);
        }));

        const tabs = document.querySelector('.tabs');
        if (tabs) {
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'menu-btn';
            btn.setAttribute('aria-label', 'メニュー');
            btn.innerHTML = icon('menu');
            btn.addEventListener('click', () => menu.showModal());
            tabs.appendChild(btn);
        }
    }

    // 単語の説明: ページを動かさずに、小さな窓で見せる
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    let pop = null;
    function termPop(title, body, more) {
        if (!pop) {
            pop = makeDialog('term-pop', '', '<p class="term-body"></p><p class="term-more"></p>');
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
    // ほかのページから用語を引くときは、進め方のページの用語の一覧を読んで使う
    let glossary = null;
    function getGlossary() {
        if (!glossary) {
            glossary = fetch('index.html').then((r) => r.text()).then((t) => new DOMParser().parseFromString(t, 'text/html'));
            glossary.catch(() => { glossary = null; });
        }
        return glossary;
    }
    function fromDoc(doc, id) {
        const dt = doc.getElementById(id);
        if (!dt || dt.tagName !== 'DT') return false;
        const dd = dt.nextElementSibling;
        termPop(dt.textContent, dd ? dd.innerHTML : '');
        return true;
    }
    // 窓で見せられたら true。読み込みが要るときも true を返し、だめなら本来のリンク先へ移る。
    function showTerm(a) {
        const href = a.getAttribute('href');
        if (href.startsWith('#')) return fromDoc(document, decodeURIComponent(href.slice(1)));
        const g = /^index\.html#(g-.+)$/.exec(href);
        if (g) {
            getGlossary().then((doc) => { if (!fromDoc(doc, decodeURIComponent(g[1]))) location.href = href; })
                .catch(() => { location.href = href; });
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
        if (t && !e.ctrlKey && !e.metaKey && !e.shiftKey && showTerm(t)) e.preventDefault();
    });

    build();
    applyTheme(load().appearance);
    matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => applyTheme(load().appearance));
    // ほかのタブで明るさを変えたときも合わせる
    window.addEventListener('storage', (e) => { if (e.key === KEY) applyTheme(load().appearance); });

    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
        navigator.serviceWorker.register('sw.js').catch(() => {});
    }
})();
