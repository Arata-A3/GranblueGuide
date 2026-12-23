// マルチ一覧（multi.html）と素材一覧（items.html）の表示を、data.js の中身から作る。
(function () {
    'use strict';
    const D = window.GBG_DATA;
    const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    // 「刻の流砂（低い確率）」のように終わりに付いた注記を、括弧を外して小さな札にする
    function withNote(text) {
        const m = /^(.*?)[（(]([^（）()]*)[）)]$/.exec(String(text));
        return m ? `${esc(m[1])}<small class="note">${esc(m[2])}</small>` : esc(text);
    }
    const EL = { 火: 'fire', 水: 'water', 土: 'earth', 風: 'wind', 光: 'light', 闇: 'dark' };

    // 素材の名前（別名を含む）→ 素材一覧の id
    const nameToId = new Map();
    D.items.forEach((it) => [it.name].concat(it.alias || []).forEach((n) => nameToId.set(n, it.id)));

    // 箱の中身の1つを札にする。素材一覧にあるものは押すと飛べる。
    // 「刻の流砂（とても低い確率）」のように、かっこの前の名前で探す。
    function chip(text, here) {
        const base = text.replace(/[（(].*$/, '');
        const id = nameToId.get(base);
        if (id) return `<a class="chip l" href="${here ? '' : 'items.html'}#${id}">${withNote(text)}</a>`;
        return `<span class="chip">${withNote(text)}</span>`;
    }

    function boxTag(type) {
        const t = D.boxTypes.find((b) => type.startsWith(b.name)) || { cls: 'other' };
        return `<span class="bx bx-${t.cls}">${esc(type)}</span>`;
    }

    function srcList(src) {
        return `<details class="src-mini"><summary>調べた資料</summary><ul>${src.map((s) =>
            `<li><a href="${esc(s.u)}" rel="noopener" target="_blank">${esc(s.t)}</a> <small>${esc(s.d)}</small></li>`).join('')}</ul></details>`;
    }

    function renderMulti(root) {
        const levels = ['初心者', '中級者', '中上級者', '上級者'];
        let html = `<div class="flt" role="group" aria-label="難しさでしぼる"><button type="button" class="on" data-lv="">全部</button>${levels.filter((l) => D.multis.some((m) => m.level === l)).map((l) => `<button type="button" data-lv="${l}">${l}</button>`).join('')}</div>`;
        html += `<nav class="jump" aria-label="マルチの一覧">${D.multis.map((m) => `<a href="#${m.id}" data-lv="${m.level}">${esc(m.short || m.name)}</a>`).join('')}</nav>`;
        html += D.multis.map((m) => {
            const step = m.step ? `<a class="lv lv-step" href="index.html#s${m.step}">STEP ${m.step}</a>` : '';
            const bosses = m.bosses ? `<div class="bosses">${m.bosses.map((b) =>
                `<div class="boss"><span class="el el-${EL[b.el] || 'none'}">${esc(b.el)}</span><b>${esc(b.name)}</b>${b.host ? `<small>自発: ${esc(b.host)}</small>` : ''}</div>`).join('')}</div>` : '';
            const rows = (m.rows || []).map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('');
            const table = m.table ? `<table class="mini"><tr>${m.table.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>${rows}</table>` : '';
            const boxes = m.boxes.map((b) => `<div class="box-row">${boxTag(b.type)}<div class="chips">${b.items.map((i) => chip(i)).join('')}</div></div>`).join('');
            const unsure = m.unsure ? ` <span class="unsure">要確認</span>` : '';
            return `<article class="card multi" id="${m.id}" data-lv="${m.level}">
  <h3>${withNote(m.name)}<span class="lv lv-${levels.indexOf(m.level)}">${esc(m.level)}</span>${step}</h3>
  <p class="what">${esc(m.what)}</p>
  <dl class="cond"><dt>挑める条件</dt><dd>${esc(m.cond)}</dd><dt>自発に使う物</dt><dd>${esc(m.host)}</dd></dl>
  ${bosses}${table}
  <div class="boxes"><div class="boxes-h">箱と、おもに出る物${unsure}</div>${boxes}</div>
  ${m.note ? `<p class="mnote">${esc(m.note)}</p>` : ''}
  ${srcList(m.src)}
</article>`;
        }).join('');
        root.innerHTML = html;
        filter(root, '.multi, .jump a');
    }

    function renderItems(root) {
        const tags = D.itemTags;
        // 出る所: マルチの箱から自動で集める
        const where = new Map();
        D.multis.forEach((m) => m.boxes.forEach((b) => b.items.forEach((i) => {
            const id = nameToId.get(i.replace(/[（(].*$/, ''));
            if (!id) return;
            if (!where.has(id)) where.set(id, new Map());
            const w = where.get(id);
            if (!w.has(m.id)) w.set(m.id, { m, boxes: [] });
            if (!w.get(m.id).boxes.includes(b.type)) w.get(m.id).boxes.push(b.type);
        })));
        let html = `<div class="flt" role="group" aria-label="種類でしぼる"><button type="button" class="on" data-lv="">全部</button>${tags.map((t) => `<button type="button" data-lv="${t}">${t}</button>`).join('')}</div>`;
        html += `<input class="search" type="search" placeholder="素材の名前で探す" aria-label="素材の名前で探す">`;
        html += D.items.map((it) => {
            const w = where.get(it.id);
            const fromMulti = w ? Array.from(w.values()).map((x) =>
                `<a class="chip l" href="multi.html#${x.m.id}">${esc(x.m.short || x.m.name)}<small>${esc(x.boxes.join('・'))}</small></a>`).join('') : '';
            const other = (it.from || []).map((f) => `<span class="chip">${withNote(f)}</span>`).join('');
            const tagHtml = (it.tags || []).map((t) => `<span class="tg${t === '大事に使う' ? ' tg-warn' : ''}">${esc(t)}</span>`).join('');
            return `<article class="card item" id="${it.id}" data-lv="${(it.tags || []).join(' ')}" data-name="${esc([it.name, it.yomi || ''].concat(it.alias || []).join(' '))}">
  <h3>${esc(it.name)}${it.yomi ? `<small>（${esc(it.yomi)}）</small>` : ''}${tagHtml}</h3>
  <p>${esc(it.desc)}</p>
  <div class="kv"><span class="k">使い道</span>${it.use.length ? `<ul>${it.use.map((u) => `<li>${withNote(u)}</li>`).join('')}</ul>` : '<span class="sub">このページでは調べきれていません。</span>'}</div>
  <div class="kv"><span class="k">出る所</span><div class="chips">${fromMulti}${other}${!fromMulti && !other ? '<span class="sub">このページでは調べきれていません。</span>' : ''}</div></div>
</article>`;
        }).join('');
        root.innerHTML = html;
        filter(root, '.item', true);
        const q = root.querySelector('.search');
        q.addEventListener('input', () => {
            const v = q.value.trim();
            root.querySelectorAll('.item').forEach((el) => { el.dataset.q = !v || el.dataset.name.includes(v) ? '' : 'no'; });
            apply(root, '.item');
        });
    }

    function apply(root, sel) {
        root.querySelectorAll(sel).forEach((el) => {
            const lv = el.dataset.lv || '';
            const cur = root.dataset.lv || '';
            const okLv = !cur || lv.split(' ').includes(cur);
            el.hidden = !okLv || el.dataset.q === 'no';
        });
    }

    function filter(root, sel) {
        root.querySelectorAll('.flt button').forEach((btn) => btn.addEventListener('click', () => {
            root.querySelectorAll('.flt button').forEach((b) => b.classList.toggle('on', b === btn));
            root.dataset.lv = btn.dataset.lv;
            apply(root, sel);
        }));
    }

    function goHash() {
        if (!location.hash) return;
        const el = document.getElementById(decodeURIComponent(location.hash.slice(1)));
        if (!el) return;
        el.hidden = false;
        el.classList.add('flash');
        el.scrollIntoView();
        setTimeout(() => el.classList.remove('flash'), 1600);
    }

    const m = document.getElementById('multi-list');
    if (m) renderMulti(m);
    const i = document.getElementById('item-list');
    if (i) renderItems(i);
    const legend = document.getElementById('box-legend');
    if (legend) legend.innerHTML = D.boxTypes.map((b) => `<div class="box-row">${boxTag(b.name)}<div>${esc(b.desc)}</div></div>`).join('');
    goHash();
    window.addEventListener('hashchange', goHash);
})();
