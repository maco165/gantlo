// アニメーションの、ブラウザでの通しの検査。scripts/e2e.mjs (npm run e2e) から呼ぶ。
// スマホ (390 幅) と PC (1280 幅) で次を確かめる:
//   1. メニューから一覧、一覧から 1 本が開く。知らない id は 404
//   2. 「次へ」で全部の段を回り、どの段も: 図が画面に見え、今の段の見出しが図に隠れず画面に見え、図の字が 12px 以上で、枠と箱に収まり、字どうしが重ならない
//   3. 動く包みは、道の途中でも枠から出ない (道の点は tests/animation.test.ts が見る)
//   4. 動きを減らす設定では、動く部品 (animateMotion) を出さない
//      ふつうの設定では、開くと自動で流れ、「止める」で止まる
//   5. 横にはみ出さない。ページのエラーが無い
//   6. 章の # 付きの URL を直に開くと、その章の段が図に出る

function measureStage() {
  const bad = [];
  const svg = document.querySelector('.anim-stage .as-svg');
  const frame = svg.getBoundingClientRect();
  const main = document.querySelector('.anim-stage').getBoundingClientRect();
  const top = document.querySelector('.mobile-bar')?.getBoundingClientRect().bottom ?? 0;
  if (frame.top < top - 1 || frame.bottom > innerHeight + 1) bad.push(`図が画面から切れる (${Math.round(frame.top)}〜${Math.round(frame.bottom)})`);
  const head = document.querySelector('.anim-step.is-now h3').getBoundingClientRect();
  const beside = head.left >= main.right;
  if (head.top < (beside ? top : main.bottom) - 1 || head.bottom > innerHeight) bad.push(`今の段の見出しが見えない (y=${Math.round(head.top)}、図の下端 ${Math.round(main.bottom)})`);
  const texts = [...svg.querySelectorAll('g.as:not(.as-move) > text')].map((el) => ({ el, r: el.getBoundingClientRect() }));
  const scale = frame.width / 360;
  for (const { el, r } of texts) {
    if (Number(el.getAttribute('font-size')) * scale < 12) bad.push(`「${el.textContent}」が 12px より小さい`);
    if (r.left < frame.left - 1 || r.right > frame.right + 1 || r.top < frame.top - 1 || r.bottom > frame.bottom + 1) bad.push(`「${el.textContent}」が枠の外`);
    const box = el.parentElement.querySelector('.as-box')?.getBoundingClientRect();
    if (box && (r.left < box.left - 1 || r.right > box.right + 1)) bad.push(`「${el.textContent}」が箱からはみ出す`);
  }
  for (const [i, a] of texts.entries())
    for (const b of texts.slice(i + 1)) if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 4 * scale) bad.push(`「${a.el.textContent}」と「${b.el.textContent}」が重なる`);
  return bad;
}

export async function runAnimation(browser, { base, check, noHorizontalOverflow }) {
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[${name} アニメーション]`;
    const phone = width < 768;
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    await page.goto(base);
    await page.locator('.home-fields li').first().waitFor();
    if (phone) {
      await page.getByRole('button', { name: 'メニューを開く' }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
      await page.waitForTimeout(400);
    }
    await (phone ? page.locator('dialog[open]') : page.locator('nav.astryx-side-nav')).getByRole('link', { name: 'アニメーション' }).click();
    const picks = page.locator('.film-pick');
    await picks.first().waitFor();
    const links = [];
    for (let i = 0; i < (await picks.count()); i++) {
      await picks.nth(i).click();
      const href = await page.getByRole('link', { name: 'はじめから見る' }).evaluate((e) => e.href);
      const chapters = await page.locator('.film-chapters a').evaluateAll((els) => els.map((e) => e.href));
      const n = Number(/(\d+) 章/.exec(await picks.nth(i).innerText())[1]);
      check((await picks.nth(i).getAttribute('aria-pressed')) === 'true' && chapters.length === n && chapters.every((h, c) => h === `${href}#c${c + 1}`), `${tag} 一覧 ${i + 1} 本目: 選ぶと ${n} 章が並び、その章へのリンクになる`);
      await noHorizontalOverflow(page, width, `${tag} 一覧 ${i + 1} 本目`);
      if (phone) {
        const low = await page.locator('.page--index :is(button, a)').evaluateAll((els) => els.filter((e) => e.offsetHeight < 44).map((e) => `${e.textContent} ${e.offsetHeight}`));
        check(low.length === 0, `${tag} 一覧 ${i + 1} 本目: 押せる所がどれも高さ 44px 以上 ${low.join('・')}`);
      }
      links.push(href);
    }
    check(new Set(links).size >= 2, `${tag} 一覧に 2 本以上ある (${links.length})`);
    // 選んだ 1 本は、中身を開いて戻っても残る
    await page.locator('.film-head a').click();
    await page.locator('.anim-stage').waitFor();
    await page.goBack();
    await picks.last().waitFor();
    check((await picks.last().getAttribute('aria-pressed')) === 'true', `${tag} 中身から戻ると、選んでいた 1 本のまま`);
    // 章と「関係するレッスン」のリンクは、その場所へ送る
    for (const [name, id] of [['4', 'c4'], ['関係するレッスン', 'anim-solve']]) {
      await page.goto(`${base}animation/`);
      await (id === 'c4' ? page.locator('.film-chapters a').nth(3) : page.locator('.film-after a').last()).click();
      const near = await page.waitForFunction((x) => { const r = document.getElementById(x)?.getBoundingClientRect(); return r && r.top >= -5 && r.top < innerHeight; }, id, { timeout: 10_000 }).then(() => true, () => false);
      check(near, `${tag} 一覧の「${name}」のリンクで、その場所 (#${id}) が開く`);
      if (id === 'anim-solve') {
        // 送る動きが止まってから、見出しが上に留まる帯や図に隠れていないことを見る
        const shown = await page.waitForFunction((x) => { const el = document.getElementById(x); const r = el.getBoundingClientRect(); return el.contains(document.elementFromPoint(r.left + 8, r.top + r.height / 2)); }, id, { timeout: 5_000 }).then(() => true, () => false);
        check(shown, `${tag} 「${name}」の見出しが、上の帯に隠れない`);
      }
    }

    /** ページの頭へ戻す (1 段目になる)。送っている途中の行き先が消える 1.5 秒を待つ */
    const toTop = async () => {
      await page.waitForTimeout(1600);
      await page.evaluate(() => (document.getElementById('astryx-app-shell-main') ?? document.scrollingElement).scrollTo({ top: 0, behavior: 'instant' }));
      await page.waitForFunction(() => /^1 /.test(document.querySelector('.anim-count').textContent.trim()));
    };
    for (const href of links) {
      const id = new URL(href).pathname.split('/').at(-2);
      await page.goto(`${base}animation/${id}/`);
      await page.locator('.anim-stage .as-svg').waitFor();
      await page.evaluate(() => document.fonts.ready);
      // 速く回すため、図の動きを止める (配置は同じ)
      await page.addStyleTag({ content: '.as,.as *,.as-slide,.as-box,.anim-bar span{transition:none!important;animation:none!important}' });
      // 自動で流れ始める (題を見る間のあと 1 段目へ送り、続けて 2 段目へ)。止めてから、手で全部の段を回る
      const flowed = await page.waitForFunction(() => /^2 /.test(document.querySelector('.anim-count').textContent.trim()), null, { timeout: 40_000 }).then(() => true, () => false);
      check(flowed, `${tag} ${id}: 開くと自動で流れる`);
      await page.getByRole('button', { name: '止める' }).click();
      check((await page.getByRole('button', { name: '再生' }).count()) === 1, `${tag} ${id}: 「止める」で止まる`);
      await toTop();
      // 滑らかなスクロールのまま送っても、図は前の段へ戻らない (下で scrollBy を差し替えると見えないので、先に見る)
      const seen = await page.evaluate(async () => {
        const el = document.querySelector('.anim-count');
        const out = [];
        const o = new MutationObserver(() => out.push(parseInt(el.textContent, 10)));
        o.observe(el, { characterData: true, childList: true, subtree: true });
        const next = [...document.querySelectorAll('.anim-controls button')].at(-1);
        for (const wait of [1200, 1200, 150, 150, 1800]) {
          next.click();
          await new Promise((r) => setTimeout(r, wait));
        }
        o.disconnect();
        return out;
      });
      check(seen.length > 0 && seen.every((n, i) => i === 0 || n >= seen[i - 1]) && seen.at(-1) === 6, `${tag} ${id}: 滑らかに送っても段が戻らず、5 回で 6 段目に着く (${seen.join(' → ')})`);
      await toTop();
      await page.evaluate(() => {
        const by = Element.prototype.scrollBy;
        Element.prototype.scrollBy = function (o) {
          return by.call(this, { ...o, behavior: 'instant' });
        };
      });
      const total = await page.locator('.anim-step').count();
      const next = page.getByRole('button', { name: '次へ' });
      const bad = [];
      await noHorizontalOverflow(page, width, `${tag} ${id}`);
      for (let i = 1; i < total; i++) {
        await next.click();
        await page.waitForTimeout(40);
        const count = (await page.locator('.anim-count').textContent()).trim();
        if (count !== `${i + 1} / ${total}`) bad.push(`${i + 1} 段目に進まない (${count})`);
        bad.push(...(await page.evaluate(measureStage)).map((m) => `${i + 1} 段目: ${m}`));
      }
      check(bad.length === 0, `${tag} ${id}: 全 ${total} 段の図が見え、字が 12px 以上で収まり、重ならない${bad.length ? ` ${bad.join(' / ')}` : ''}`);
      check(await next.isDisabled(), `${tag} ${id}: 終わりの段で「次へ」が押せない`);
      await noHorizontalOverflow(page, width, `${tag} ${id} の終わり`);

      await page.goto(`${base}animation/${id}/#c3`);
      await page.locator('.anim-stage .as-svg').waitFor();
      await page.waitForTimeout(900);
      const ch = await page.locator('.anim-stage__chapter').textContent();
      check(/^3\./.test(ch.trim()), `${tag} ${id}: #c3 を直に開くと 3 章の図が出る (${ch})`);
    }
    await page.goto(`${base}animation/no-such/`);
    await page.locator('.status__line').first().waitFor();
    check(/404/.test((await page.locator('.status__line').first().textContent()) ?? ''), `${tag} 知らない id は 404`);
    check(errors.length === 0, `${tag} ページのエラーが無い ${errors.join(' / ')}`);
    await context.close();

    const calm = await browser.newContext({ viewport: { width, height }, reducedMotion: 'reduce' });
    const p2 = await calm.newPage();
    await p2.goto(`${base}animation/search-to-page/`);
    await p2.locator('.anim-stage .as-svg').waitFor();
    for (let i = 0; i < 3; i++) await p2.getByRole('button', { name: '次へ' }).click();
    check((await p2.locator('.as-move').count()) > 0 && (await p2.locator('animateMotion').count()) === 0, `${tag} 動きを減らす設定では、包みを止めて出す`);
    await calm.close();
  }
}
