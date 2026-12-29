// PC の左のメニューを隠す・出すボタン (#140) の、ブラウザでの通しの検査。scripts/e2e.mjs (npm run e2e) から呼ぶ。
// 1280 幅と 768 幅で次を確かめる:
//   1. 初めはメニューが出ている。隠すボタンを押すとメニューが消え、本文が左へ広がり、戻すボタンが同じ位置 (左上) に出て手元 (focus) が移る
//   2. 別の画面へ移っても、読み直しても隠れたまま。戻すボタンが見出しや本文に重ならず、横にはみ出さない
//   3. 隠しても画面を作り直さない (解いている途中の状態とスクロールの位置が消えない)
//   4. キーボード (Enter) で戻せて、読み直しても出たまま
//   5. 隠したまま 390 幅で開いても、スマホの画面はそのまま (戻すボタンは出ない)
// E2E_SHOT_DIR を付けると画面の写しを置く
const MENU = 'nav.astryx-side-nav';

export async function runNavToggle(browser, { base, check, noHorizontalOverflow }) {
  for (const width of [1280, 768]) {
    const tag = `[pc ${width} メニューの開閉]`;
    const context = await browser.newContext({ viewport: { width, height: 860 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const shot = async (name) => {
      if (process.env.E2E_SHOT_DIR) await page.screenshot({ path: `${process.env.E2E_SHOT_DIR}/nav-${width}-${name}.png` });
    };
    const hide = page.getByRole('button', { name: 'メニューを隠す' });
    const show = page.getByRole('button', { name: 'メニューを出す' });
    const menuCount = () => page.locator(MENU).count();
    const mainLeft = async () => Math.round((await page.getByRole('main').boundingBox()).x);

    await page.goto(`${base}handbook/`);
    // 書き出した HTML にも h1 があるので、描き始めたことは隠すボタンで見る。本文はそのあとに読むので、出るまで待つ
    await hide.waitFor();
    await page.locator('h1').first().waitFor();
    check((await menuCount()) === 1 && (await show.count()) === 0, `${tag} 初めはメニューが出ている`);
    await shot('open');
    const wideLeft = await mainLeft();
    const before = await hide.boundingBox();
    const scroller = page.getByRole('main');
    await scroller.evaluate((el) => el.scrollTo(0, 300));
    const scrolled = await scroller.evaluate((el) => el.scrollTop);
    await page.locator('h1').first().evaluate((el) => (el.dataset.kept = '1'));
    await hide.click();
    await show.waitFor();
    await page.waitForTimeout(500);
    check((await menuCount()) === 0, `${tag} 押すとメニューが消える`);
    check(wideLeft > 200 && (await mainLeft()) <= 1, `${tag} 本文が左の端まで広がる (${wideLeft} → ${await mainLeft()})`);
    const after = await show.boundingBox();
    check(Math.abs(after.x - before.x) <= 2 && Math.abs(after.y - before.y) <= 8, `${tag} 戻すボタンが同じ位置に出る (${before.x},${before.y} → ${after.x},${after.y})`);
    check(await show.evaluate((el) => el === document.activeElement), `${tag} 手元が戻すボタンへ移る`);
    check((await page.locator('h1').first().getAttribute('data-kept')) === '1', `${tag} 隠しても画面を作り直さない`);
    check(scrolled > 0 && (await scroller.evaluate((el) => el.scrollTop)) > 0, `${tag} 隠してもスクロールの位置が先頭に戻らない (隠す前 ${scrolled})`);

    for (const [name, path] of [['ホーム', ''], ['計画', 'plan/'], ['ハンドブック', 'handbook/'], ['用語集', 'glossary/'], ['進捗', 'progress/'], ['設定', 'settings/'], ['アニメーション', 'animation/'], ['模擬試験', 'exam/']]) {
      await page.goto(`${base}${path}`);
      await page.locator('h1').first().waitFor();
      await show.waitFor();
      check((await menuCount()) === 0, `${tag} ${name}: 開き直しても隠れたまま`);
      const b = await show.boundingBox();
      // ボタンの範囲に、見出し・文・リンク・ほかのボタンが入り込んでいないこと
      const hits = await page.evaluate((r) => {
        const out = [];
        const walker = document.createTreeWalker(document.querySelector('[role="main"], main'), NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          if (!n.textContent.trim() || n.parentElement.closest('button[aria-label="メニューを出す"]')) continue;
          // 読み上げ用の見えない文 (1px に切った箱の中) は数えない
          let clipped = false;
          for (let el = n.parentElement; el; el = el.parentElement) if (el.offsetWidth <= 1 && getComputedStyle(el).overflow !== 'visible') clipped = true;
          if (clipped) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          for (const t of range.getClientRects()) if (t.width > 1 && t.height > 1 && t.left < r.x + r.width && t.right > r.x && t.top < r.y + r.height && t.bottom > r.y) out.push(n.textContent.trim().slice(0, 20));
        }
        return out;
      }, b);
      check(hits.length === 0, `${tag} ${name}: 戻すボタンが文に重ならない ${hits.join(' / ')}`);
      await noHorizontalOverflow(page, width, `${tag} ${name}`);
      await shot(`hidden-${path.replaceAll('/', '') || 'home'}`);
    }

    // サイトの中のリンクで移る (ページを読み直さない) ときも隠れたまま
    await page.goto(`${base}handbook/`);
    await show.waitFor();
    await page.getByRole('main').locator('a[href*="/handbook/"]').first().click();
    await page.waitForTimeout(600);
    check((await menuCount()) === 0 && (await show.count()) === 1, `${tag} リンクで移っても隠れたまま (${new URL(page.url()).pathname})`);

    // 390 幅ではスマホの画面のまま
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base);
    await page.locator('h1').first().waitFor();
    check((await show.count()) === 0 && (await hide.count()) === 0, `${tag} 390 幅では開閉のボタンを出さない`);
    await page.getByRole('button', { name: 'メニューを開く' }).click();
    await page.locator('dialog[open]').getByRole('link', { name: 'ハンドブック' }).waitFor();
    check(true, `${tag} 390 幅では引き出しのメニューが開く`);
    await page.setViewportSize({ width, height: 860 });
    await page.goto(base);
    await show.focus();
    await page.keyboard.press('Enter');
    await hide.waitFor();
    check((await menuCount()) === 1 && (await hide.evaluate((el) => el === document.activeElement)), `${tag} Enter で戻り、手元が隠すボタンへ移る`);
    await page.reload();
    await hide.waitFor();
    check((await menuCount()) === 1, `${tag} 読み直しても出たまま`);
    check(errors.length === 0, `${tag} ページのエラーが無い ${errors.join(' / ')}`);
    await context.close();
  }
}
