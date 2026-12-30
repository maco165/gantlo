// テスト設計の模擬試験の画面の、ブラウザでの通しの検査 (#84)。scripts/e2e.mjs (npm run e2e) から呼ぶ。
// 本編の模擬試験と同じ画面と関数で動くので、共通の動き (やめる・続きから・時間切れ・2 つのタブ) は scripts/e2e-exam.mjs に任せ、
// ここではテスト設計の試験に固有のことを、スマホ (390 幅) と PC (1280 幅) で、空の localStorage から確かめる:
//   1. /gantlo/test-exam/ が 200 で、メニューの「テスト設計の模擬試験」だけが選ばれ、問題の数・制限時間・合格の線・初級 24 問・中級 16 問が出る
//   2. 始めると 40 問が出て、初級 (test-basics) 24 問・中級 (test-techniques) 16 問。4 択と数値入力だけで、同じ問題は 2 回出ない
//   3. 解いている間は正誤の枠と AI に聞くリンクを出さない。数値入力は整数でない答えを 422 で止め、整数なら次の問題へ進む
//   4. 30 問正解 (初級 20・中級 10) で送ると、201 Created・合格・区分ごとの正答率 (20 / 24・10 / 16)・いちばん低い中級と、
//      中級で間違えた問題のあるレッスンへのリンクが出る
//   5. 記録 (gantlo.v1) の回はテスト設計の欄 (testExams) に残り、本編の欄 (exams) には書かず、途中の回 (gantlo.test-exam.v1) は消え、本編の途中の回のキーは使わない。
//      テスト設計の画面のこれまでの回に出て、本編の模擬試験の画面には出ない
//   6. 横にはみ出さない。外へ何も送らず、ページのエラーが無い
import { EXAM_SEED, choiceRadio, loadLessons } from './e2e-lessons.mjs';

const KEY = 'gantlo.v1';
const SAVE_KEY = 'gantlo.test-exam.v1';
const MAIN_SAVE_KEYS = ['gantlo.exam.v2', 'gantlo.exam.v1'];
const SUBMIT = 'POST 答えを送って次へ';
const TITLE = 'テスト設計の模擬試験';
const TOTAL = 40;
const COUNTS = { 'test-basics': 24, 'test-techniques': 16 };
/** 区分ごとに先頭から正解にする数 (合わせて 30 問で合格。中級がいちばん低い) */
const PLAN = { 'test-basics': 20, 'test-techniques': 10 };

const byId = new Map();
for (const l of loadLessons()) {
  if (!(l.course in COUNTS)) continue;
  for (const q of l.questions) byId.set(q.id, { q, lesson: l });
}

const currentId = (page) => page.locator('[data-testid="exam-run"]').getAttribute('data-question');

/** 開いている問題に答えて送る。数値入力は正解か、よくある誤答の 1 つ目 */
async function answerExam(page, q, right) {
  if (q.kind === 'choice') await choiceRadio(page, q, right ? q.answer : q.choices.find((c) => c.id !== q.answer).id).check();
  else if (q.kind === 'number') await page.getByRole('textbox', { name: '答え (整数)' }).fill(String(right ? q.answer : q.wrong[0].answer));
  await page.getByRole('button', { name: SUBMIT }).click();
}

export async function runTestExam(browser, { base, check, noHorizontalOverflow }) {
  const origin = new URL(base).origin;
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[${name} テスト設計の模擬試験]`;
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
    const res = await page.goto(`${base}test-exam/?seed=${EXAM_SEED}`);
    check(res?.status() === 200, `${tag} /gantlo/test-exam/ が 200 (${res?.status()})`);
    await page.getByRole('heading', { level: 1, name: TITLE }).waitFor();
    check((await statusCode()) === '200', `${tag} 始める前は 200 OK`);
    const intro = await page.locator('#astryx-app-shell-main').innerText();
    check(intro.includes('40 問') && intro.includes('60 分') && intro.includes('75% 以上') && intro.includes('このサイトが決めた目安'), `${tag} 問題の数・制限時間・合格の目安が出る`);
    check(['初級 · ', '中級 · ', '24 問', '16 問'].every((t) => intro.includes(t)), `${tag} 出題の範囲に初級 24 問・中級 16 問が出る`);
    check(intro.includes('まだ受けていません'), `${tag} 空の記録では「まだ受けていません」`);
    let menu = page.locator('nav.astryx-side-nav');
    if (phone) {
      await page.getByRole('button', { name: 'メニューを開く' }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
      await page.waitForTimeout(400);
      menu = page.locator('dialog[open]');
    }
    const current = await menu.locator('a').evaluateAll((as) => as.filter((a) => a.hasAttribute('aria-current')).map((a) => a.getAttribute('href')));
    check(JSON.stringify(current) === JSON.stringify(['/gantlo/exam/']) && (await page.locator('.tabs [aria-current]').innerText()) === 'テスト設計', `${tag} メニューの「模擬試験」と、画面の中の「テスト設計」が選ばれた印 (${current.join(',')})`);
    if (phone) {
      await noHorizontalOverflow(page, width, `${tag} メニュー`);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => ![...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
    }
    await noHorizontalOverflow(page, width, `${tag} 始める前`);

    // 2〜3. 40 問を解く
    await page.getByRole('button', { name: `${TITLE}を始める` }).click();
    const used = { 'test-basics': 0, 'test-techniques': 0 };
    const seen = [];
    const wrongIds = [];
    let leaked = 0;
    let unknown = 0;
    let numberChecked = false;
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
      // 最初の数値入力: 整数でない答えは 422 で止め、同じ問題のまま
      if (ref.q.kind === 'number' && !numberChecked) {
        numberChecked = true;
        await page.getByRole('textbox', { name: '答え (整数)' }).fill('1.5');
        await page.getByRole('button', { name: SUBMIT }).click();
        await page.waitForTimeout(100);
        const main = await page.locator('[data-testid="exam-run"]').innerText();
        check((await currentId(page)) === id && main.includes('422'), `${tag} 数値入力で整数でない答えは 422 を出して進まない`);
        await noHorizontalOverflow(page, width, `${tag} 数値入力`);
      }
      used[ref.lesson.course]++;
      const right = used[ref.lesson.course] <= PLAN[ref.lesson.course];
      if (!right) wrongIds.push(id);
      await answerExam(page, ref.q, right);
      if (i < TOTAL - 1) {
        await page.waitForFunction((prev) => document.querySelector('[data-testid="exam-run"]')?.getAttribute('data-question') !== prev, id);
        if ((await page.locator('[data-testid="exam-run"] section.response').count()) > 0) leaked++;
      }
    }
    await page.getByTestId('exam-review').waitFor();
    await page.getByRole('button', { name: 'POST 採点する' }).click();
    check(unknown === 0 && seen.length === TOTAL, `${tag} 40 問すべてがテスト設計の初級・中級の問題 (${seen.length} 問)`);
    const per = Object.keys(COUNTS).map((c) => seen.filter((s) => s.lesson.course === c).length);
    check(per.join('・') === '24・16', `${tag} 初級 24 問・中級 16 問 (${per.join('・')})`);
    check(seen.every((s) => s.q.kind === 'choice' || s.q.kind === 'number'), `${tag} 4 択と数値入力だけ (記述は出ない)`);
    check(seen.some((s) => s.q.kind === 'number') && numberChecked, `${tag} 数値入力の問題が出て、答えられる`);
    check(new Set(seen.map((s) => s.q.id)).size === TOTAL, `${tag} 同じ問題は 2 回出ない`);
    check(leaked === 0, `${tag} 解いている間は正誤の枠と AI に聞くリンクを出さない (${leaked} か所)`);

    // 4. 結果
    await page.getByRole('heading', { level: 1, name: new RegExp(`${TITLE}の結果`) }).waitFor();
    check((await statusCode()) === '201', `${tag} 時間内に終えると 201 Created`);
    const h1 = await page.getByRole('heading', { level: 1 }).innerText();
    check(h1.includes('合格') && !h1.includes('不合格'), `${tag} 30 / 40 は合格 (${h1})`);
    const resultText = await page.locator('#astryx-app-shell-main').innerText();
    check(resultText.includes('30 / 40') && resultText.includes('区分ごとの正答率'), `${tag} 正答 30 / 40 と区分ごとの正答率が出る`);
    check(resultText.includes('20 / 24 (83%)') && resultText.includes('10 / 16 (63%)'), `${tag} 初級 20 / 24 (83%)・中級 10 / 16 (63%) が出る`);
    check(resultText.includes('いちばん低いのは中級'), `${tag} いちばん低い区分は中級`);
    const wantReread = [...new Set(seen.filter((s) => s.lesson.course === 'test-techniques' && wrongIds.includes(s.q.id)).map((s) => s.lesson.title))];
    const gotReread = await page.locator('.exam-reread a').allInnerTexts();
    check(wantReread.length > 0 && gotReread.length === wantReread.length && wantReread.every((t) => gotReread.includes(t)), `${tag} 読み直すレッスンは中級で間違えた問題のレッスン (${gotReread.join('・')})`);
    check((await page.locator('.result__code--wrong').count()) === 10, `${tag} 問題ごとの結果に不正解が 10 行`);
    await noHorizontalOverflow(page, width, `${tag} 結果`);

    // 5. 記録
    const p = await read(KEY);
    const rec = p?.testExams?.[0];
    check(p?.testExams?.length === 1 && rec.correct === 30 && rec.total === 40 && rec.timeUp === false, `${tag} 回の記録はテスト設計の欄 (testExams) に残る (${JSON.stringify(rec)})`);
    check(p?.exams === undefined, `${tag} 本編の回の記録の欄 (exams) には書かない`);
    check((await read(SAVE_KEY)) === null, `${tag} 終えると途中の回 (${SAVE_KEY}) は消える`);
    const mainSaves = await Promise.all(MAIN_SAVE_KEYS.map((k) => read(k)));
    check(mainSaves.every((v) => v === null), `${tag} 本編の模擬試験の途中の回のキー (${MAIN_SAVE_KEYS.join('・')}) は使わない`);
    check(wrongIds.every((id) => typeof p.answers[id]?.nextReview === 'string') && p.xp.total === 30 * 3, `${tag} 間違えた 10 問が復習に入り、XP は 90 (${p?.xp?.total})`);
    await page.goto(`${base}test-exam/?seed=${EXAM_SEED}`);
    await page.getByRole('heading', { level: 1, name: TITLE }).waitFor();
    check((await page.locator('#astryx-app-shell-main').innerText()).includes('30 / 40 問 (75%)'), `${tag} テスト設計の画面のこれまでの回に 30 / 40 問 (75%) が出る`);
    await page.goto(`${base}exam/?seed=${EXAM_SEED}`);
    await page.getByRole('heading', { level: 1, name: '模擬試験' }).waitFor();
    check((await page.locator('#astryx-app-shell-main').innerText()).includes('まだ受けていません'), `${tag} 本編の模擬試験の画面のこれまでの回には出ない`);

    check(outside.length === 0, `${tag} サイトの外へ何も送らない ${outside.join(' ')}`);
    check(errors.length === 0, `${tag} ページのエラーが無い ${errors.join(' / ')}`);
    await context.close();
  }
}
