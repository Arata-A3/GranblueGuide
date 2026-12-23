// 進め方のページ: 「いまの自分に合わせる」の問いと答え、「いまここ」の記録、たたまれた所へのリンクを開く処理。
(function () {
    'use strict';
    const KEY = 'granblueGuide.now';
    const ANS = 'granblueGuide.answers';
    const nodes = Array.from(document.querySelectorAll('.node'));

    function mark(n) {
        nodes.forEach((d) => {
            const k = Number(d.dataset.n);
            d.classList.toggle('now', k === n);
            d.classList.toggle('past', n > 0 && k < n);
        });
    }

    // 目的の要素を囲む、たたまれた所をすべて開く
    function reveal(id) {
        const el = document.getElementById(id);
        if (!el) return null;
        for (let p = el; p; p = p.parentElement) if (p.tagName === 'DETAILS') p.open = true;
        return el;
    }

    // 答えから、次にやることを順に並べる。a は問いごとの選んだ番号。
    function plan(a) {
        const list = [];
        const add = (step, text) => { if (!list.some((x) => x.step === step)) list.push({ step, text }); };
        if (a.tk === 0) add(1, '特別訓練の七段まで、お題を片付ける。');
        if (a.tk === 1) add(2, '初伝を終わらせ、十天衆を1人仲間にする。迷ったら火のエッセル。');
        if (a.tk >= 2 && a.ju === 0) add(2, '初伝でもらった素材で、十天衆を1人仲間にする。迷ったら火のエッセル。');
        if (a.tk === 2) add(3, '中伝を終わらせ、もらった六竜武器とオメガウェポンを編成に入れる。');
        if (a.el === 0) add(4, '得意属性を1つ決める。決めきれなければ、次の古戦場で有利な風。');
        if (a.el === 1) add(5, '得意属性のマグナ3で武器を集め、マグナ召喚石をLv250にする。');
        if (a.sh === 0) add(6, '終末の神器を作って4凸にする。2つ目のスキルはアルファ・ペンデュラム。');
        if (a.ko === 0) add(9, '次の古戦場に出る。肉を500～800個ため、勲章275個で金剛晶を取る。');
        if (a.tk === 3 || (a.tk === 4 && a.ke === 0)) add(7, '上伝のお題を片付け、賢者を仲間にする。迷ったらカイム。');
        if (a.ko === 1) add(9, '古戦場で戦貨ガチャ4箱を目指す。フルオートで安定して勝てるHELLを回す。');
        if (a.el === 2 && a.ju >= 1 && a.ke >= 1) add(8, '2つ目の属性を、次の古戦場で有利な属性から育て始める。');
        if (a.ju === 1) add(10, '十天衆を最終上限解放する。順はエッセル、シエテ、オクトー。');
        if (a.ke === 1) add(11, '賢者の武器をサンドボックスで5凸にし、最終上限解放する。');
        if (a.sh === 1) add(12, '禁禍とルシファーHLに挑み、福音の恩寵で終末の神器を5凸にする。');
        add(12, '禁禍の武器を集め、Rank200とExtra枠の解放のあとレヴァンスに挑む。');
        add(13, 'ルシゼロ、終末の神器の超越、クラスVのジョブに進む。');
        return list.slice(0, 3);
    }

    const qs = Array.from(document.querySelectorAll('.diag .q'));
    let answers = {};
    try { answers = JSON.parse(localStorage.getItem(ANS) || '{}') || {}; } catch (_) {}

    function showPlan(setNow) {
        qs.forEach((q) => q.querySelectorAll('button').forEach((b) =>
            b.setAttribute('aria-pressed', String(answers[q.dataset.q] === Number(b.dataset.v)))));
        const left = qs.filter((q) => !(q.dataset.q in answers)).length;
        const next = document.getElementById('next');
        const note = document.getElementById('diag-left');
        if (!next) return;
        next.hidden = left > 0;
        note.hidden = left === 0;
        note.textContent = `あと${left}つ答えると、ここに次にやることが出ます。`;
        if (left) return;
        const list = plan(answers);
        next.querySelector('ol').innerHTML = list.map((x) =>
            `<li><a href="#s${x.step}">ステップ${x.step}</a> ${x.text}</li>`).join('');
        if (setNow) {
            try { localStorage.setItem(KEY, String(list[0].step)); } catch (_) {}
            mark(list[0].step);
        }
    }
    qs.forEach((q) => q.addEventListener('click', (e) => {
        const b = e.target.closest('button[data-v]');
        if (!b) return;
        answers[q.dataset.q] = Number(b.dataset.v);
        try { localStorage.setItem(ANS, JSON.stringify(answers)); } catch (_) {}
        showPlan(true);
    }));

    document.addEventListener('click', (e) => {
        if (e.defaultPrevented) return;
        const a = e.target.closest('a[href^="#"]');
        if (!a) return;
        const id = decodeURIComponent(a.getAttribute('href').slice(1));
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
    showPlan(false);
    if (location.hash) {
        const el = reveal(decodeURIComponent(location.hash.slice(1)));
        if (el) el.scrollIntoView();
    }
})();
