// ハンドブックの、ブラウザでの通しの検査 (B-028)。scripts/e2e.mjs (npm run e2e) から呼ぶ。
// スマホ (390 幅) と PC (1280 幅) のそれぞれで次を確かめる:
//   1. ホームからメニュー (PC は左の SideNav、スマホは左から開く引き出し) の「ハンドブック」を押すと /gantlo/handbook/ が開き、
//      200 OK と、目録 (src/content/handbook/topics.json) のすべての項目へのリンクが出る。メニューの項目が選ばれた印になる
//   2. 項目を押すと /gantlo/handbook/<id>/ が開き、本文のデータと同じ数の節があり、どの節にも出典の外部リンクがある
//   3. 項目の「用語集」のリンクから、用語集のその語の位置へ移る (URL の # が残り、語が画面の上半分に見える)
//      戻って進んでも語の位置へ送り、節の # 付きの URL (#s<番号>) を直に開くとその節の位置へ送る
//   4. 知らない項目 (/gantlo/handbook/no-such/) は 404
//   5. どの画面も横にはみ出さない。ページのエラーが無い
//   6. 本文の語の短い意味の吹き出し (components/TermTip.tsx。クラネイの e2e の 15a と同じ観点): 出すまで描かない・カーソルで出て
//      読み上げにも結ぶ・吹き出しへカーソルを移しても消えない・Esc で消える (フォーカスが残っていても戻らない)・Tab で移ると出る・
//      Tab と Shift+Tab で移った語と吹き出しが上の帯 (.mobile-bar) に隠れない・押すと用語集のその語 (#term-<id>) へ移る・
//      どの項目のどの語の吹き出しも画面に収まり隠れない・横にはみ出さない・タッチは 1 回目のタップで出て、外を押すと消え、
//      出た吹き出しか同じ語の 2 回目のタップで用語集のその語へ移る
//   7. 図 (scripts/e2e-figures.mjs)
import { readFileSync } from 'node:fs';
import { runFigures } from './e2e-figures.mjs';

const read = (p) => JSON.parse(readFileSync(new URL(`../src/content/handbook/${p}`, import.meta.url), 'utf8'));
const MEANINGS = new Map(JSON.parse(readFileSync(new URL('../src/content/glossary.json', import.meta.url), 'utf8')).terms.map((t) => [t.id, t.description]));

/**
 * # で送った先 (用語集の語・ハンドブックの節) が見える位置にあるか。ふつうは画面の上半分。終わり近くの語や短い最後の節は、
 * ページの下端より先へは送れないので、下端まで送ってあり、その全体が画面の中に見えていればよい
 */
async function targetInView(page, id, height) {
  const box = await page.locator(`#${id}`).boundingBox();
  // スクロールするのはページ (window) ではなく、本文の箱 (.astryx-layout-content)。箱が無ければ window で測る
  const atBottom = await page.evaluate(() => {
    const c = document.querySelector('.astryx-layout-content');
    if (c && c.scrollHeight > c.clientHeight) return c.scrollTop + c.clientHeight >= c.scrollHeight - 2;
    return window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
  });
  const y = box ? Math.round(box.y) : -1;
  const ok = !!box && box.y >= 0 && (box.y < height / 2 || (atBottom && box.y + box.height <= height));
  return { ok, y };
}

export async function runHandbook(browser, { base, check, noHorizontalOverflow }) {
  const topics = read('topics.json').topics;
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[${name} ハンドブック]`;
    const phone = width < 768;
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));

    // 1. メニューから一覧を開く
    await page.goto(base);
    await page.locator('.home-fields li').first().waitFor();
    if (phone) {
      await page.getByRole('button', { name: 'メニューを開く' }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
      await page.waitForTimeout(400);
    }
    const menu = phone ? page.locator('dialog[open]') : page.locator('nav.astryx-side-nav');
    await menu.getByRole('link', { name: 'ハンドブック' }).click();
    await page.locator('h1', { hasText: 'ハンドブック' }).waitFor();
    check(new URL(page.url()).pathname === `${new URL(base).pathname}handbook/`, `${tag} メニューから /handbook/ が開く (${page.url()})`);
    if (!phone) {
      const selected = await page.locator('nav.astryx-side-nav').getByRole('link', { name: 'ハンドブック' }).getAttribute('aria-current');
      check(selected === 'page', `${tag} メニューのハンドブックが選ばれた印になる (aria-current=${selected})`);
    }
    // 5 つの分野を順に開くと、全部の項目へのリンクが 1 つずつある
    const tabs = page.getByRole('group', { name: '分野' }).getByRole('button');
    const seen = [];
    for (let i = 0; i < (await tabs.count()); i++) {
      await tabs.nth(i).click();
      const hrefs = await page.locator('.hb-shelf li a').evaluateAll((as) => as.map((a) => a.getAttribute('href')));
      seen.push(...hrefs);
      const pressed = await tabs.evaluateAll((bs) => bs.map((b) => b.getAttribute('aria-pressed')));
      const count = Number(await tabs.nth(i).locator('code').innerText());
      check(pressed.filter((x) => x === 'true').length === 1 && pressed[i] === 'true' && count === hrefs.length, `${tag} 分野 ${i + 1}: 選んだ札だけが押され、数 (${count}) が並ぶ項目と同じ`);
      await noHorizontalOverflow(page, width, `${tag} 一覧 分野 ${i + 1}`);
    }
    check(JSON.stringify([...seen].sort()) === JSON.stringify(topics.map((t) => `/gantlo/handbook/${t.id}/`).sort()), `${tag} 分野を全部開くと、全 ${topics.length} 項目へのリンクが 1 つずつある (${seen.length})`);
    // 項目を開いて戻ると、選んでいた分野のまま
    await page.locator('.hb-shelf li a').first().click();
    await page.locator('section.hb-section').first().waitFor();
    await page.goBack();
    await page.locator('.hb-shelf li a').first().waitFor();
    check((await tabs.last().getAttribute('aria-pressed')) === 'true', `${tag} 項目から戻ると、選んでいた分野のまま`);
    // 一覧にいるままメニューの「ハンドブック」を押すと最初の分野、戻ると前に選んだ分野 (URL と画面が食い違わない)
    if (!phone) {
      await menu.getByRole('link', { name: 'ハンドブック' }).click();
      await page.waitForFunction(() => document.querySelector('.tabs button').getAttribute('aria-pressed') === 'true');
      await page.goBack();
      const same = await page.waitForFunction(() => location.search.includes('field=process') && [...document.querySelectorAll('.tabs button')].at(-1).getAttribute('aria-pressed') === 'true', null, { timeout: 5_000 }).then(() => true, () => false);
      check(same, `${tag} 一覧どうしを戻ると、URL と同じ分野が出る (${await page.evaluate(() => location.search)})`);
    }
    if (phone) {
      const low = await page.locator('.page--index :is(button, input, a)').evaluateAll((els) => els.filter((e) => e.offsetHeight > 0 && e.offsetHeight < 44 && !e.closest('p:not(.hb-guide p)')).map((e) => `${e.textContent} ${e.offsetHeight}`));
      check(low.length === 0, `${tag} 一覧の押せる所がどれも高さ 44px 以上 ${low.join('・')}`);
    }
    const search = page.getByRole('searchbox');
    // 全角でも当たり、項目から戻っても探した語が残る
    await search.fill('ＤＮＳ');
    await page.locator('.hb-shelf li a').first().click();
    await page.locator('section.hb-section').first().waitFor();
    await page.goBack();
    await search.waitFor();
    check((await search.inputValue()) === 'ＤＮＳ' && (await page.locator('.hb-shelf li a').count()) >= 1, `${tag} 全角の語で当たり、項目から戻っても残る (${await search.inputValue()})`);
    await search.fill('そんな題は無い');
    check(await page.getByText('当てはまる項目がありません。').isVisible(), `${tag} 当てはまる題が無ければ、そう出る`);

    // 2. 項目を開く
    for (const t of topics) {
      const sections = read(`sections/${t.id}.json`).sections;
      await page.goto(`${base}handbook/`);
      await page.getByRole('searchbox').fill(t.title);
      await page.locator('.hb-shelf').getByRole('link', { name: t.title, exact: true }).click();
      await page.locator('h1', { hasText: t.title }).waitFor();
      await page.locator('section.hb-section').first().waitFor();
      const shown = await page.locator('section.hb-section[id^="s"]').count();
      check(shown === sections.length, `${tag} ${t.id}: 節が ${sections.length} 個 (${shown})`);
      const noSource = await page.evaluate(() => [...document.querySelectorAll('section.hb-section[id^="s"]')].filter((s) => !s.querySelector('a[target="_blank"][href^="https://"]')).map((s) => s.id));
      check(noSource.length === 0, `${tag} ${t.id}: どの節にも出典の外部リンクがある ${noSource.join(',')}`);
      await noHorizontalOverflow(page, width, `${tag} ${t.id}`);
      // noTermLinks の語 (同じ書き方で別の意味に使う語) は、画面の本文でもリンクにしない
      for (const skip of t.noTermLinks ?? []) check((await page.locator(`a.hb-term[data-term="${skip}"]`).count()) === 0, `${tag} ${t.id}: ${skip} は本文でリンクにしない (noTermLinks)`);

      // 3. 用語集へ
      // 一覧の先頭の語では移ったか分からないので、最後の語で見る
      const term = t.terms[t.terms.length - 1];
      await page.locator(`a[href$="glossary/#term-${term}"]`).first().click();
      await page.locator(`#term-${term}`).waitFor();
      check(new URL(page.url()).hash === `#term-${term}`, `${tag} ${t.id}: 用語集の ${term} の位置へ移る (${page.url()})`);
      await page.waitForTimeout(300);
      const top = await targetInView(page, `term-${term}`, height);
      check(top.ok, `${tag} ${t.id}: 用語集の ${term} が画面の上半分に見える (終わり近くの語は、下端まで送って全体が見える) (y=${top.y})`);
      // その語が選ばれる (PC は右の枠にその語の説明、スマホはその行が開く)
      const chosen = phone
        ? (await page.locator(`#term-${term} button`).getAttribute('aria-expanded')) === 'true'
        : (await page.locator(`#gloss-pane article.gloss[data-term="${term}"]`).count()) === 1;
      check(chosen, `${tag} ${t.id}: 用語集で ${term} が選ばれる (${phone ? '行が開く' : '右の枠に説明'})`);

      // 戻って進んでも、語の位置へ送る
      await page.goBack();
      await page.locator('h1', { hasText: t.title }).waitFor();
      await page.goForward();
      await page.locator(`#term-${term}`).waitFor();
      await page.waitForTimeout(300);
      const again = await targetInView(page, `term-${term}`, height);
      check(again.ok, `${tag} ${t.id}: 戻って進んでも ${term} が画面の上半分に見える (終わり近くの語は、下端まで送って全体が見える) (y=${again.y})`);

      // 節の # 付きの URL を直に開くと、その節の位置へ送る (最後の節で見る)
      const last = `s${sections.length}`;
      await page.goto(`${base}handbook/${t.id}/#${last}`);
      await page.locator(`#${last}`).waitFor();
      await page.waitForTimeout(300);
      const at = await targetInView(page, last, height);
      check(at.ok, `${tag} ${t.id}: #${last} を直に開くと、その節が画面の上半分に見える (短い最後の節は、下端まで送って全体が見える) (y=${at.y})`);
    }

    // 4. 知らない項目
    await page.goto(`${base}handbook/no-such/`);
    await page.locator('.status__line').first().waitFor();
    const nf = await page.locator('.status__line').first().textContent();
    check(/404/.test(nf ?? ''), `${tag} 知らない項目は 404 (${nf})`);

    // 6. 本文の語の短い意味の吹き出し
    await checkTermTips(browser, page, { base, check, noHorizontalOverflow, width, height, tag, topics, errors });

    check(errors.length === 0, `${tag} ページのエラーが無い ${errors.join(' / ')}`);
    await context.close();
  }

  // 7. 図と一覧のカード
  await runFigures(browser, { base, check, noHorizontalOverflow });
}

/** 本文の箱 (.astryx-layout-content) とページを先頭へ戻す */
const scrollTop = (page) =>
  page.evaluate(() => {
    document.querySelector('.astryx-layout-content')?.scrollTo(0, 0);
    window.scrollTo(0, 0);
  });

/** 語か吹き出しが、上の帯 (.mobile-bar) の下にはみ出して隠れているか、画面の下へ出ているか。隠れた語の名前を返す */
function hiddenTerm() {
  const a = document.activeElement;
  if (!a?.matches('a.hb-term')) return null;
  const top = document.querySelector('.mobile-bar')?.getBoundingClientRect().bottom ?? 0;
  const r = document.querySelector('.term-tip')?.getBoundingClientRect();
  const t = a.getBoundingClientRect();
  return !r || t.top < top || t.bottom > innerHeight || r.top < top || r.bottom > innerHeight ? a.textContent : null;
}

/**
 * 吹き出しが画面の外へ出ているか、4 隅の近くが吹き出し自身でない (上の帯などに覆われている) か。
 * 隅は角丸 (--radius-container 0.75rem) の外にならないよう、6px 内側を見る
 */
function tipCovered(el, w) {
  const r = el.getBoundingClientRect();
  const pts = [
    [r.left + 6, r.top + 6],
    [r.right - 6, r.top + 6],
    [r.left + 6, r.bottom - 6],
    [r.right - 6, r.bottom - 6],
  ];
  return r.left < 0 || r.right > w || r.top < 0 || r.bottom > innerHeight || pts.some(([x, y]) => !el.contains(document.elementFromPoint(x, y)));
}

async function checkTermTips(browser, page, { base, check, noHorizontalOverflow, width, height, tag, topics, errors }) {
  const t0 = topics[0];
  const glossaryPath = `${new URL(base).pathname}glossary/`;
  const open = async (p, id) => {
    await p.goto(`${base}handbook/${id}/`);
    await p.locator('section.hb-section').first().waitFor();
  };
  await open(page, t0.id);
  const tip = page.locator('.term-tip');
  const first = page.locator('a.hb-term').first();
  const id = await first.getAttribute('data-term');
  const href = await first.getAttribute('href');
  check((await tip.count()) === 0, `${tag} 吹き出しは、出すまで描かない`);
  await first.hover();
  await tip.waitFor();
  check(
    (await tip.innerText()).includes(MEANINGS.get(id)) && (await first.getAttribute('aria-describedby')) === (await tip.getByRole('tooltip').getAttribute('id')),
    `${tag} 用語 (${id}) にカーソルを乗せると、用語集の短い意味が出て、読み上げにも結ぶ`,
  );
  check((await tip.getAttribute('href')) === href && href === `${glossaryPath}#term-${id}`, `${tag} 吹き出しの「用語集で詳しく」は用語集のその語へ (${await tip.getAttribute('href')})`);
  await tip.hover();
  await page.waitForTimeout(400);
  check(await tip.isVisible(), `${tag} カーソルを吹き出しへ移しても消えない`);
  await page.keyboard.press('Escape');
  check((await tip.count()) === 0, `${tag} Esc で消える`);
  await page.mouse.move(0, 0);
  await first.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  check((await tip.count()) === 1 && (await page.evaluate(() => document.activeElement?.getAttribute('data-term'))) === id, `${tag} Tab で語へ移ると出る`);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  check((await tip.count()) === 0, `${tag} フォーカスが残っていても、Esc で消したら戻らない`);
  await page.evaluate(() => document.activeElement?.blur());

  // Tab と Shift+Tab で移った語と吹き出しが、上の帯に隠れず画面に入る
  await scrollTop(page);
  const hidden = [];
  let reached = 0;
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Tab');
    if (await page.evaluate(() => document.activeElement?.matches('a.hb-term'))) reached++;
    const bad = await page.evaluate(hiddenTerm);
    if (bad) hidden.push(`Tab ${bad}`);
  }
  for (let i = 0; i < 80; i++) {
    await page.keyboard.press('Shift+Tab');
    const bad = await page.evaluate(hiddenTerm);
    if (bad) hidden.push(`Shift+Tab ${bad}`);
  }
  check(reached >= 5 && hidden.length === 0, `${tag} Tab と Shift+Tab で移った用語と吹き出しが上の帯に隠れず画面に入る (語 ${reached} 回${hidden.length ? '、隠れた: ' + hidden.join('・') : ''})`);
  await page.evaluate(() => document.activeElement?.blur());

  // 上の帯 (.mobile-bar) は吹き出しより上に重なる。下に入らず、上に出すと帯にかかる語の吹き出しは、帯にかけずに下へ出す (帯が見える幅。いまは 2 つの幅とも)
  if (await page.locator('.mobile-bar').isVisible()) {
    const low = await browser.newContext({ viewport: { width, height } });
    const lp = await low.newPage();
    lp.on('pageerror', (e) => errors.push(`low: ${e.message}`));
    await open(lp, t0.id);
    const lt = lp.locator('a.hb-term').nth(3);
    await lt.focus();
    await lp.locator('.term-tip').waitFor();
    const m = await lp.evaluate(() => ({
      h: document.querySelector('.term-tip').getBoundingClientRect().height,
      th: document.activeElement.getBoundingClientRect().height,
      bar: document.querySelector('.mobile-bar').getBoundingClientRect().bottom,
    }));
    // 語の上端を y にすると、上に出せば画面の中 (y - 6 - h >= 0) だが帯にかかり、下には入らない高さにする
    const y = Math.ceil(m.h + 6 + 10);
    const lowH = Math.floor(y + m.th + 6 + m.h - 20);
    await lp.evaluate(() => document.activeElement?.blur());
    await lp.setViewportSize({ width, height: lowH });
    await lp.evaluate((y) => {
      const a = document.querySelectorAll('a.hb-term')[3];
      document.querySelector('.astryx-layout-content')?.scrollBy(0, a.getBoundingClientRect().top - y);
    }, y);
    await lt.focus();
    await lp.locator('.term-tip').waitFor();
    const r = await lp.evaluate(() => {
      const bar = document.querySelector('.mobile-bar').getBoundingClientRect();
      const tip = document.querySelector('.term-tip').getBoundingClientRect();
      const hit = document.elementFromPoint(bar.left + bar.width / 2, bar.top + bar.height / 2);
      return { barOnTop: !!hit?.closest('.mobile-bar'), termTop: Math.round(document.activeElement.getBoundingClientRect().top), tipTop: Math.round(tip.top), barBottom: Math.round(bar.bottom) };
    });
    check(r.termTop > r.barBottom && r.termTop - 6 - m.h < r.barBottom + 1, `${tag} 帯のすぐ下の語を用意できた (高さ ${lowH}・語の上端 ${r.termTop}・帯の下端 ${r.barBottom})`);
    check(r.tipTop >= r.barBottom, `${tag} 上に出すと帯にかかる語の吹き出しは、帯にかけずに出す (吹き出しの上端 ${r.tipTop}・帯の下端 ${r.barBottom})`);
    // 本文を送って吹き出しを帯の位置まで上げても、帯が上に重なる
    await lp.evaluate(() => {
      const bar = document.querySelector('.mobile-bar').getBoundingClientRect();
      const tip = document.querySelector('.term-tip').getBoundingClientRect();
      document.querySelector('.astryx-layout-content')?.scrollBy(0, tip.top - bar.top);
    });
    const onTop = await lp.evaluate(() => {
      const bar = document.querySelector('.mobile-bar').getBoundingClientRect();
      const tip = document.querySelector('.term-tip')?.getBoundingClientRect();
      if (!tip) return 'no-tip';
      // 吹き出しの横の範囲の中の点で見る (帯の真ん中は、PC の幅では吹き出しに届かない)
      return !!document.elementFromPoint(tip.left + 20, bar.top + bar.height / 2)?.closest('.mobile-bar');
    });
    check(onTop === true, `${tag} 上の帯は吹き出しより上に重なる (帯の真ん中は帯のまま: ${onTop})`);
    await low.close();
  }

  // 押すと用語集のその語へ (カーソルの押下はリンクのまま)
  await scrollTop(page);
  await first.click();
  await page.locator(`#term-${id}`).waitFor();
  const u = new URL(page.url());
  check(u.pathname === glossaryPath && u.hash === `#term-${id}`, `${tag} 用語を押すと用語集のその語へ移る (${u.pathname}${u.hash})`);
  // 吹き出しを押しても同じ所へ
  await open(page, t0.id);
  await page.locator('a.hb-term').first().hover();
  await tip.waitFor();
  await tip.click();
  await page.locator(`#term-${id}`).waitFor();
  const u2 = new URL(page.url());
  check(u2.pathname === glossaryPath && u2.hash === `#term-${id}`, `${tag} 吹き出しを押すと用語集のその語へ移る (${u2.pathname}${u2.hash})`);

  // どの項目のどの語でも、吹き出しが画面に収まり隠れない
  const bad = [];
  let count = 0;
  for (const t of topics) {
    await open(page, t.id);
    for (const a of await page.locator('a.hb-term:visible').all()) {
      await page.mouse.move(0, 0);
      await page.keyboard.press('Escape');
      await a.scrollIntoViewIfNeeded();
      await a.hover();
      await tip.waitFor();
      count++;
      if (await tip.evaluate(tipCovered, width)) bad.push(`${t.id}: ${await a.innerText()}`);
    }
    await noHorizontalOverflow(page, width, `${tag} ${t.id} 吹き出し`);
  }
  check(count >= 20 && bad.length === 0, `${tag} どの項目のどの用語の吹き出しも画面に収まり、隠れない (${count} 語${bad.length ? '、外れた: ' + bad.join('・') : ''})`);
  // 写真 (報告用。GANTLO_TIP_SHOT に置き場所があるときだけ)
  if (process.env.GANTLO_TIP_SHOT) {
    await open(page, t0.id);
    await page.locator('a.hb-term').nth(2).hover();
    await tip.waitFor();
    await page.screenshot({ path: `${process.env.GANTLO_TIP_SHOT}/term-tip-${width}.png` });
  }

  // タッチ: 1 回目のタップで意味が出て移らない。外を押すと消える。出た意味のタップか、同じ語の 2 回目のタップで用語集のその語へ
  const touch = await browser.newContext({ viewport: { width, height }, hasTouch: true, isMobile: width < 768 });
  const tp = await touch.newPage();
  tp.on('pageerror', (e) => errors.push(`touch: ${e.message}`));
  await open(tp, t0.id);
  const tTerm = tp.locator('a.hb-term').first();
  const tTip = tp.locator('.term-tip');
  const here = new URL(tp.url()).pathname;
  await tTerm.tap();
  // 1 回目のタップで移ってしまったら吹き出しは出ない。止まらずに FAIL にする
  await tTip.waitFor({ timeout: 5000 }).catch(() => {});
  const stayed = new URL(tp.url()).pathname === here;
  check(stayed && (await tTip.count()) === 1 && (await tTip.innerText()).includes(MEANINGS.get(id)), `${tag} タップでは移らずに意味が出る (${new URL(tp.url()).pathname})`);
  if (!stayed) {
    // 続きの検査は 1 回目のタップで出ることが前提なので、ここで終える (もう一方の幅の検査は続ける)
    await touch.close();
    return;
  }
  const said = await tp.locator('.hb [aria-live="polite"]').textContent();
  check(said === MEANINGS.get(id), `${tag} 1 回目のタップで、意味を読み上げる箱に同じ文が入る (${said})`);
  await tp.locator('h1').tap();
  check((await tTip.count()) === 0, `${tag} 外を押すと消える`);
  await tTerm.tap();
  await tTip.waitFor();
  await tTip.tap();
  await tp.locator(`#term-${id}`).waitFor();
  const u3 = new URL(tp.url());
  check(u3.pathname === glossaryPath && u3.hash === `#term-${id}`, `${tag} 出た意味をタップすると用語集のその語へ移る (${u3.pathname}${u3.hash})`);
  await open(tp, t0.id);
  await tTerm.tap();
  await tTip.waitFor();
  await tTerm.tap();
  await tp.locator(`#term-${id}`).waitFor();
  const u4 = new URL(tp.url());
  check(u4.pathname === glossaryPath && u4.hash === `#term-${id}`, `${tag} 同じ語をもう 1 回タップすると用語集のその語へ移る (${u4.pathname}${u4.hash})`);
  await touch.close();
}
