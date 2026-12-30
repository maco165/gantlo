// アーキテクチャの模擬試験の画面の、ブラウザでの通しの検査 (#109)。scripts/e2e.mjs (npm run e2e) から呼ぶ。
// 共通の動き (やめる・続きから・時間切れ・2 つのタブ) は scripts/e2e-exam.mjs に任せ、この試験に固有のことを 390 幅と 1280 幅で確かめる:
//   1. /gantlo/arch-exam/ が 200 で、メニューの項目だけが選ばれ、問題の数・制限時間・合格の目安・6 つの区分が出る
//   2. 6 つの区分から決まった数 (合わせて 40 問) が重ならずに出る。解いている間は正誤の枠と AI に聞くリンクを出さない
//   3. 30 問正解で、201 Created・合格・区分ごとの正答率・いちばん低い AI と MCP の読み直すレッスンが出る
//   4. 記録は archExams だけに残り、ほかの試験の欄と画面には出ない。横にはみ出さず、外へ何も送らない
import { EXAM_SEED, arrangeOrder, choiceRadio, loadLessons, orderIds, unsortedTarget } from './e2e-lessons.mjs';

const KEY = 'gantlo.v1';
const SAVE_KEY = 'gantlo.arch-exam.v1';
const OTHER_SAVE_KEYS = ['gantlo.exam.v2', 'gantlo.exam.v1', 'gantlo.test-exam.v1'];
const SUBMIT = 'POST 答えを送って次へ';
const TITLE = 'アーキテクチャの模擬試験';
const TOTAL = 40;
/** 区分ごとの名前・出る数・先頭から正解にする数 (合わせて 30 問で合格。AI と MCP がいちばん低い)・レッスンの id の形 */
const SECTIONS = {
  structure: { name: 'システム構成と信頼性', count: 8, right: 7, ids: /^architecture-system-l[1256]$/ },
  design: { name: '設計の方法', count: 10, right: 9, ids: /^architecture-(software-l\d|system-l4)$/ },
  dev: { name: '開発モデル', count: 6, right: 5, ids: /^architecture-dev-/ },
  data: { name: 'データ', count: 8, right: 5, ids: /^architecture-(data-l\d|system-l3)$/ },
  ai: { name: 'AI と MCP', count: 4, right: 1, ids: /^architecture-ai-/ },
  history: { name: '歴史と構造の変化', count: 4, right: 3, ids: /^architecture-history-/ },
};
const WEAKEST = 'ai';

const sectionOf = (lesson) => Object.keys(SECTIONS).find((k) => SECTIONS[k].ids.test(lesson.id));
const byId = new Map();
for (const l of loadLessons()) {
  if (l.course !== 'architecture') continue;
  for (const q of l.questions) byId.set(q.id, { q, lesson: l, section: sectionOf(l) });
}

const currentId = (page) => page.locator('[data-testid="exam-run"]').getAttribute('data-question');

/** 開いている問題に答えて送る (並べ替えは、出してから 0.4 秒は答えを受け付けないので待つ) */
async function answerExam(page, q, right) {
  if (q.kind === 'choice') await choiceRadio(page, q, right ? q.answer : q.choices.find((c) => c.id !== q.answer).id).check();
  else if (q.kind === 'number') await page.getByRole('textbox', { name: '答え (整数)' }).fill(String(right ? q.answer : q.wrong[0].answer));
  else if (q.kind === 'order') {
    await arrangeOrder(page, q, right ? q.answer : unsortedTarget(await orderIds(page), q.answer));
    await page.waitForTimeout(450);
  }
  await page.getByRole('button', { name: SUBMIT }).click();
}

export async function runArchExam(browser, { base, check, noHorizontalOverflow }) {
  const origin = new URL(base).origin;
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[${name} アーキテクチャの模擬試験]`;
    const phone = width < 768;
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    const errors = [];
    const outside = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('request', (req) => {
      const url = new URL(req.url());
      if (url.origin === origin || url.protocol === 'data:' || url.protocol === 'blob:') return;
      outside.push(`${req.method()} ${req.url()}`);
    });
    const read = (k) => page.evaluate((key) => JSON.parse(localStorage.getItem(key) ?? 'null'), k);
    const statusCode = async () => (await page.locator('.status__code').first().innerText()).trim();

    // 1. 始める前
    const res = await page.goto(`${base}arch-exam/?seed=${EXAM_SEED}`);
    check(res?.status() === 200, `${tag} /gantlo/arch-exam/ が 200 (${res?.status()})`);
    await page.getByRole('heading', { level: 1, name: TITLE }).waitFor();
    check((await statusCode()) === '200', `${tag} 始める前は 200 OK`);
    const intro = await page.locator('#astryx-app-shell-main').innerText();
    check(intro.includes('40 問') && intro.includes('60 分') && intro.includes('75% 以上') && intro.includes('このサイトが決めた目安'), `${tag} 問題の数・制限時間・合格の目安が出る`);
    check(Object.values(SECTIONS).every((x) => intro.includes(`${x.name} · `)), `${tag} 出題の範囲に 6 つの区分が出る`);
    check(intro.includes('まだ受けていません'), `${tag} 空の記録では「まだ受けていません」`);
    let menu = page.locator('nav.astryx-side-nav');
    if (phone) {
      await page.getByRole('button', { name: 'メニューを開く' }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
      await page.waitForTimeout(400);
      menu = page.locator('dialog[open]');
    }
    const current = await menu.locator('a').evaluateAll((as) => as.filter((a) => a.hasAttribute('aria-current')).map((a) => a.getAttribute('href')));
    check(JSON.stringify(current) === JSON.stringify(['/gantlo/exam/']) && (await page.locator('.tabs [aria-current]').innerText()) === 'アーキテクチャ', `${tag} メニューの「模擬試験」と、画面の中の「アーキテクチャ」が選ばれた印 (${current.join(',')})`);
    if (phone) {
      await noHorizontalOverflow(page, width, `${tag} メニュー`);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => ![...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
    }
    await noHorizontalOverflow(page, width, `${tag} 始める前`);

    // 2〜3. 40 問を解く
    await page.getByRole('button', { name: `${TITLE}を始める` }).click();
    const used = Object.fromEntries(Object.keys(SECTIONS).map((k) => [k, 0]));
    const seen = [];
    const wrongIds = [];
    let leaked = 0;
    let unknown = 0;
    for (let i = 0; i < TOTAL; i++) {
      await page.locator('[data-testid="exam-run"]').waitFor();
      const id = await currentId(page);
      const ref = byId.get(id);
      if (!ref) {
        unknown++;
        break;
      }
      seen.push(ref);
      if ((await page.getByRole('link', { name: /Claude|ChatGPT/ }).count()) > 0) leaked++;
      if (i === 0) await noHorizontalOverflow(page, width, `${tag} 解いている途中`);
      used[ref.section]++;
      const right = used[ref.section] <= SECTIONS[ref.section].right;
      if (!right) wrongIds.push(id);
      await answerExam(page, ref.q, right);
      if (i < TOTAL - 1) {
        await page.waitForFunction((prev) => document.querySelector('[data-testid="exam-run"]')?.getAttribute('data-question') !== prev, id);
        if ((await page.locator('[data-testid="exam-run"] section.response').count()) > 0) leaked++;
      }
    }
    await page.getByTestId('exam-review').waitFor();
    await page.getByRole('button', { name: 'POST 採点する' }).click();
    check(unknown === 0 && seen.length === TOTAL, `${tag} 40 問すべてがアーキテクチャの問題 (${seen.length} 問)`);
    const per = Object.keys(SECTIONS).map((c) => seen.filter((s) => s.section === c).length);
    const wantPer = Object.values(SECTIONS).map((x) => x.count);
    check(per.join('・') === wantPer.join('・'), `${tag} 区分ごとの問題の数が ${wantPer.join('・')} (${per.join('・')})`);
    check(new Set(seen.map((s) => s.q.id)).size === TOTAL, `${tag} 同じ問題は 2 回出ない`);
    check(leaked === 0, `${tag} 解いている間は正誤の枠と AI に聞くリンクを出さない (${leaked} か所)`);

    // 4. 結果
    await page.getByRole('heading', { level: 1, name: new RegExp(`${TITLE}の結果`) }).waitFor();
    check((await statusCode()) === '201', `${tag} 時間内に終えると 201 Created`);
    const h1 = await page.getByRole('heading', { level: 1 }).innerText();
    check(h1.includes('合格') && !h1.includes('不合格'), `${tag} 30 / 40 は合格 (${h1})`);
    const resultText = await page.locator('#astryx-app-shell-main').innerText();
    check(resultText.includes('30 / 40') && resultText.includes('区分ごとの正答率'), `${tag} 正答 30 / 40 と区分ごとの正答率が出る`);
    check(resultText.includes('9 / 10 (90%)') && resultText.includes('1 / 4 (25%)'), `${tag} 設計の方法 9 / 10 (90%)・AI と MCP 1 / 4 (25%) が出る`);
    check(resultText.includes(`いちばん低いのは${SECTIONS[WEAKEST].name}`), `${tag} いちばん低い区分は ${SECTIONS[WEAKEST].name}`);
    const wantReread = [...new Set(seen.filter((s) => s.section === WEAKEST && wrongIds.includes(s.q.id)).map((s) => s.lesson.title))];
    const gotReread = await page.locator('.exam-reread a').allInnerTexts();
    check(wantReread.length > 0 && gotReread.length === wantReread.length && wantReread.every((t) => gotReread.includes(t)), `${tag} 読み直すレッスンはいちばん低い区分で間違えた問題のレッスン (${gotReread.join('・')})`);
    check((await page.locator('.result__code--wrong').count()) === 10, `${tag} 問題ごとの結果に不正解が 10 行`);
    await noHorizontalOverflow(page, width, `${tag} 結果`);

    // 5. 記録
    const p = await read(KEY);
    const rec = p?.archExams?.[0];
    check(p?.archExams?.length === 1 && rec.correct === 30 && rec.total === 40 && rec.timeUp === false, `${tag} 回の記録はアーキテクチャの欄 (archExams) に残る (${JSON.stringify(rec)})`);
    check(p?.exams === undefined && p?.testExams === undefined, `${tag} ほかの試験の欄 (exams・testExams) には書かない`);
    check((await read(SAVE_KEY)) === null, `${tag} 終えると途中の回 (${SAVE_KEY}) は消える`);
    const mainSaves = await Promise.all(OTHER_SAVE_KEYS.map((k) => read(k)));
    check(mainSaves.every((v) => v === null), `${tag} ほかの模擬試験の途中の回のキー (${OTHER_SAVE_KEYS.join('・')}) は使わない`);
    check(wrongIds.every((id) => typeof p.answers[id]?.nextReview === 'string') && p.xp.total === 30 * 3, `${tag} 間違えた 10 問が復習に入り、XP は 90 (${p?.xp?.total})`);
    await page.goto(`${base}arch-exam/?seed=${EXAM_SEED}`);
    await page.getByRole('heading', { level: 1, name: TITLE }).waitFor();
    check((await page.locator('#astryx-app-shell-main').innerText()).includes('30 / 40 問 (75%)'), `${tag} この試験の画面のこれまでの回に 30 / 40 問 (75%) が出る`);
    await page.goto(`${base}exam/?seed=${EXAM_SEED}`);
    await page.getByRole('heading', { level: 1, name: '模擬試験' }).waitFor();
    check((await page.locator('#astryx-app-shell-main').innerText()).includes('まだ受けていません'), `${tag} 本編の模擬試験の画面のこれまでの回には出ない`);

    check(outside.length === 0, `${tag} サイトの外へ何も送らない ${outside.join(' ')}`);
    check(errors.length === 0, `${tag} ページのエラーが無い ${errors.join(' / ')}`);
    await context.close();
  }
}
