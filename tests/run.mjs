// 自動テスト: node tests/run.mjs
// ファイルの中身の点検（バージョンのそろい、絵文字）と、ヘッドレス Chrome での画面の点検
// （一覧の表示、括弧の説明が無いこと、メニューと明るさ、描く前の明るさ、オフライン）をまとめて流す。
import http from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, readdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (f) => readFileSync(join(ROOT, f), 'utf8');
let fails = 0;
const ok = (cond, name, detail = '') => {
    console.log(`${cond ? 'OK  ' : 'NG  '} ${name}${!cond && detail ? ' : ' + detail : ''}`);
    if (!cond) fails++;
};

// ---- ファイルの点検 ----
const V = JSON.parse(read('version.json')).version;
const PAGES = ['index.html', 'multi.html', 'items.html'];
for (const p of PAGES) {
    const html = read(p);
    const vs = [...html.matchAll(/\?v=([\d.]+)/g)].map((m) => m[1]);
    ok(vs.length > 0 && vs.every((v) => v === V), `${p} の ?v= が ${V}`, vs.join(','));
    ok(html.includes(`<button type="button" id="ver">v${V}</button>`), `${p} のバージョン表示が v${V}`);
    ok(html.indexOf('granblueGuide.settings') < html.indexOf('style.css'), `${p} の明るさのスクリプトが CSS より前`);
}
ok(read('sw.js').includes(`const V = '${V}'`), `sw.js の V が ${V}`);
ok([...read('manifest.webmanifest').matchAll(/\?v=([\d.]+)/g)].every((m) => m[1] === V), `manifest の ?v= が ${V}`);
const EMOJI = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{FE0F}]/u;
for (const f of readdirSync(ROOT).filter((f) => /\.(html|js|css|json|webmanifest)$/.test(f))) {
    const m = read(f).match(EMOJI);
    ok(!m, `${f} に絵文字が無い`, m && m[0]);
}
// 移動のときになめらかに流れるスクロールは酔いやすいので使わない
for (const f of readdirSync(ROOT).filter((f) => /\.(js|css|html)$/.test(f))) {
    ok(!/smooth/.test(read(f)), `${f} になめらかなスクロールが無い`);
}

// ---- 配信 ----
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const server = http.createServer((req, res) => {
    let p = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (p.endsWith('/')) p += 'index.html';
    try {
        const body = readFileSync(join(ROOT, p));
        res.writeHead(200, { 'Content-Type': TYPES[extname(p)] || 'application/octet-stream' });
        res.end(body);
    } catch { res.writeHead(404); res.end(); }
});
await new Promise((r) => server.listen(0, '127.0.0.1', r));
const BASE = `http://127.0.0.1:${server.address().port}/`;

// ---- Chrome ----
const port = 9334;
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const chrome = spawn(CHROME, ['--headless=new', `--remote-debugging-port=${port}`, `--user-data-dir=${mkdtempSync(join(tmpdir(), 'gbg-'))}`, 'about:blank'], { stdio: 'ignore' });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let targets = [];
for (let i = 0; i < 50 && !targets.length; i++) {
    try { targets = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).filter((t) => t.type === 'page'); } catch { }
    await sleep(200);
}
const ws = new WebSocket(targets[0].webSocketDebuggerUrl);
await new Promise((r) => ws.addEventListener('open', r));
let seq = 0; const waits = new Map();
ws.addEventListener('message', (ev) => { const m = JSON.parse(ev.data); if (m.id && waits.has(m.id)) { waits.get(m.id)(m); waits.delete(m.id); } });
const send = (method, params = {}) => new Promise((r) => { const i = ++seq; waits.set(i, r); ws.send(JSON.stringify({ id: i, method, params })); });
const ev = async (expr) => (await send('Runtime.evaluate', { expression: expr, awaitPromise: true, returnByValue: true })).result.result?.value;
const go = async (url) => { await send('Page.navigate', { url }); await sleep(1500); };
await send('Page.enable');
await send('Network.enable');

try {
    // 一覧の表示
    await go(BASE + 'multi.html');
    const multi = await ev(`({ cards: document.querySelectorAll('.multi').length, want: GBG_DATA.multis.length })`);
    ok(multi.cards > 0 && multi.cards === multi.want, 'マルチ一覧の札の数', JSON.stringify(multi));
    await go(BASE + 'items.html');
    const items = await ev(`({ cards: document.querySelectorAll('.item').length, want: GBG_DATA.items.length })`);
    ok(items.cards > 0 && items.cards === items.want, '素材一覧の札の数', JSON.stringify(items));

    // 画面の文に括弧の説明が無い（読み仮名と、記事の題名は許す）
    const ALLOW = ['（ルシファーHL）攻略'];
    for (const p of PAGES) {
        await go(BASE + p);
        const bad = await ev(`(() => {
            document.querySelectorAll('details').forEach((d) => d.open = true);
            const t = document.body.innerText;
            return [...t.matchAll(/[（(]([^（）()]*)[）)]/g)].map((m) => m[0])
                .filter((s) => !/^[（(][\\u3041-\\u309F\\u30A0-\\u30FF]+[）)]$/.test(s));
        })()`);
        const left = bad.filter((s) => !ALLOW.some((a) => a.startsWith(s)));
        ok(left.length === 0, `${p} に括弧の説明が無い`, left.slice(0, 5).join(' '));
    }

    // メニュー、設定、明るさの切り替えと保存
    await go(BASE + 'index.html');
    const theme = await ev(`(async () => {
        const out = {};
        document.querySelector('.menu-btn').click();
        out.menu = document.querySelector('.menu-panel').open;
        document.querySelector('[data-act="settings"]').click();
        out.settings = document.querySelector('.settings-panel').open;
        for (const k of ['dark', 'light', 'auto']) {
            document.querySelector('.theme-btn[data-theme="' + k + '"]').click();
            out[k] = {
                attr: document.documentElement.dataset.theme || 'auto',
                saved: JSON.parse(localStorage.getItem('granblueGuide.settings')).appearance || 'auto',
                meta: document.querySelector('meta[name="theme-color"]').content === getComputedStyle(document.body).getPropertyValue('--bg').trim(),
                pressed: document.querySelector('.theme-btn[aria-pressed="true"]').dataset.theme,
            };
        }
        document.querySelector('.panel-back').click();
        out.back = document.querySelector('.menu-panel').open;
        document.querySelector('[data-act="history"]').click();
        await new Promise((r) => setTimeout(r, 500));
        out.history = !!document.querySelector('dialog[open]') && document.querySelector('dialog[open]').innerText.includes('${V}');
        return out;
    })()`);
    ok(theme.menu && theme.settings && theme.back, 'メニューと設定の行き来', JSON.stringify(theme));
    for (const k of ['dark', 'light', 'auto']) {
        const t = theme[k];
        ok(t.attr === k && t.saved === k && t.meta && t.pressed === k, `明るさ「${k}」の切り替えと保存`, JSON.stringify(t));
    }
    ok(theme.history, '変更の記録が開く');

    // 単語のリンク: 本物のマウスで押すと、ページを動かさずに説明の窓が出る
    const clickAt = async (x, y) => {
        for (const type of ['mousePressed', 'mouseReleased']) await send('Input.dispatchMouseEvent', { type, x, y, button: 'left', clickCount: 1 });
        await sleep(300);
    };
    for (const [sel, want] of [['a.t[href^="#g-"]', '属性'], ['a.t[href^="items.html#"]', '素材一覧で']]) {
        await go(BASE + 'index.html');
        const pos = await ev(`(() => {
            const a = [...document.querySelectorAll('${sel}')].find((x) => x.closest('details') === null || x.closest('.node')) ;
            for (let p = a; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
            a.scrollIntoView({ block: 'center' });
            const r = a.getClientRects()[0];
            window.__before = { y: scrollY, hash: location.hash, text: a.textContent };
            return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
        })()`);
        await clickAt(pos.x, pos.y);
        const r = await ev(`(() => {
            const d = document.querySelector('.term-pop');
            return { open: !!d && d.open, title: d ? d.querySelector('h2').textContent : '', text: d ? d.innerText : '',
                moved: scrollY !== __before.y || location.hash !== __before.hash, word: __before.text, path: location.pathname };
        })()`);
        ok(r.open && !r.moved && r.path.endsWith('index.html') && r.text.length > 10 && (want === '属性' || r.text.includes(want)),
            `単語「${r.word}」を押すと説明の窓が出てページは動かない`, JSON.stringify(r));
        await send('Input.dispatchKeyEvent', { type: 'keyDown', key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 });
        await sleep(200);
        ok(await ev(`!document.querySelector('.term-pop').open`), 'Esc で説明の窓が閉じる');
    }

    // 描く前の明るさ: app.js を止めて、head のスクリプトだけで当たるか
    await ev(`localStorage.setItem('granblueGuide.settings', JSON.stringify({ appearance: 'dark' }))`);
    await go('about:blank');
    await send('Network.setBlockedURLs', { urls: ['*app.js*'] });
    await go(BASE + 'index.html?nosw');
    const head = await ev(`({ theme: document.documentElement.dataset.theme, menu: !!document.querySelector('.menu-btn') })`);
    ok(head.theme === 'dark' && !head.menu, 'head のスクリプトだけで暗い明るさが当たる', JSON.stringify(head));
    await send('Network.setBlockedURLs', { urls: [] });
    await ev(`localStorage.removeItem('granblueGuide.settings')`);

    // オフライン
    await go(BASE + 'multi.html');
    await ev(`navigator.serviceWorker.ready.then(() => new Promise((r) => setTimeout(r, 1500)))`);
    await send('Network.emulateNetworkConditions', { offline: true, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
    for (const p of PAGES) {
        await go(BASE + p);
        const n = await ev(`document.querySelectorAll('main *').length`);
        ok(n > 20, `${p} が通信なしでも開く`, String(n));
    }
    await send('Network.emulateNetworkConditions', { offline: false, latency: 0, downloadThroughput: -1, uploadThroughput: -1 });
} finally {
    ws.close();
    chrome.kill();
    server.close();
}
console.log(fails ? `\n${fails} 件が失敗` : '\nすべて通過');
process.exit(fails ? 1 : 0);
