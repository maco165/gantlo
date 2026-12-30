// テーマと文字のコントラストの、ブラウザでの検査。scripts/e2e.mjs (npm run e2e) から呼ぶ。
// 390 幅と 1280 幅で、主な画面 (ホーム・計画・復習・レッスンの問題と応答 400 / 200 / 409・完了 201・404・コース・設定と記録を消す確かめ・カードの中の結果と読み込みの確かめ) を開き、次を確かめる:
//   - テーマが Gothic で読み込まれている (地の token --color-background-body が #101314 で、body の地がその色)
//   - 文字を持つ見える要素 (本文・補助の文字・ボタン・リンク・ステータスのコード・入力欄) のどれも、文字の色と実際の地の色
//     (根から要素まで地を塗り重ね、opacity の祖先は字と地の両方を奥の地に重ねる) のコントラスト比が 4.5:1 以上。大きな文字の 3:1 の例外は使わない
//   - 押せないボタン (disabled・aria-disabled) は WCAG 1.4.3 の対象外なので数えない。空の入力欄は placeholder の字と色を測る
//   - ハンドブックの本文の語の吹き出しを出した状態も測る
//   - 390 幅でスマホのメニューを開いた状態も測る (開いたモーダルの外は操作できないので、モーダルの中だけを測る)
//   - 画面の色 (設定の「端末に合わせる・ライト・ダーク」): 既定はダーク、選ぶとすぐ変わって読み直しても残る、JS が動く前から選んだ色、
//     「端末に合わせる」が OS の設定の変化に付いていく、上端の色 (meta theme-color) も合う
//   - ライトでも主な画面 (ダークより絞る) の文字が 4.5:1 以上
//   - 測り方の確かめ: opacity の群 (祖先の opacity も含む) を地と字の両方に重ねて測れること (合成のページで約 3.98:1 になる)
import { EXAM_SEED, answer, coverLessons, hasKind, isPlainFill, loadLessons, pickWalkLesson, startLesson } from './e2e-lessons.mjs';

/** WCAG 1.4.3 の最小のコントラスト比。大きな文字の例外 (3:1) は使わない */
export const MIN_CONTRAST = 4.5;
/** Gothic のテーマの地の色 (@astryxdesign/theme-gothic の theme.css の --color-background-body)。ダークの地 */
export const GOTHIC_BODY = 'rgb(16, 19, 20)';
/** ライトの地の色 (src/themes/gantlo の --color-background-body) */
export const LIGHT_BODY = 'rgb(245, 244, 240)';

// 測るレッスンは問題データから選ぶ (並べ替え・4 択・穴埋めを持つもの。実習が無ければ実習を持つレッスンも足す)
const LESSONS = loadLessons();
const walkLesson = pickWalkLesson(LESSONS);
const lessonsToMeasure = [
  walkLesson,
  ...coverLessons(LESSONS, {
    ...(hasKind(walkLesson, 'lab') ? {} : { 実習: (l) => hasKind(l, 'lab') }),
    // テスト設計のコースの 2 種類 (数値入力と記述+自己採点) の画面も測る
    数値入力: (l) => hasKind(l, 'number'),
    記述: (l) => hasKind(l, 'free'),
  }),
];

/**
 * 画面の中の文字を持つ要素ごとに、文字の色・地の色・コントラスト比を測る (ブラウザの中で動く)。
 * 地は要素から上へたどり、半透明の地を下から順に重ねる。たどり着く前に地が不透明になれば、そこで止める
 */
function measureInPage() {
  const parse = (c) => {
    let m = c.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)$/);
    if (m) return [Number(m[1]), Number(m[2]), Number(m[3]), m[4] === undefined ? 1 : Number(m[4])];
    m = c.match(/^color\(srgb ([\d.]+) ([\d.]+) ([\d.]+)(?: \/ ([\d.]+))?\)$/);
    if (m) return [Number(m[1]) * 255, Number(m[2]) * 255, Number(m[3]) * 255, m[4] === undefined ? 1 : Number(m[4])];
    return null;
  };
  // linear-gradient の色の止まりがすべて同じ色ならその色、そうでなければ null
  const flatGradient = (img) => {
    const m = img.match(/^linear-gradient\((.*)\)$/);
    if (!m) return null;
    const stops = [...m[1].matchAll(/rgba?\([^)]*\)|color\(srgb [^)]*\)/g)].map((x) => x[0]);
    const rest = m[1].replace(/rgba?\([^)]*\)|color\(srgb [^)]*\)/g, '').replace(/[\s,]/g, '');
    if (stops.length < 1 || rest !== '' || !stops.every((c) => c === stops[0])) return null;
    return parse(stops[0]);
  };
  // 上に a (透明度つき) を、下に b (不透明) を重ねた色
  const over = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => {
    const [r, g, b] = c.slice(0, 3).map((v) => {
      const s = v / 255;
      return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  const ratio = (a, b) => {
    const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
    return (hi + 0.05) / (lo + 0.05);
  };
  const hex = (c) => '#' + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');

  // a と b を t : (1 - t) で混ぜた色 (opacity の群を、その奥の地の上に重ねる)
  const mix = (a, b, t) => [0, 1, 2].map((i) => a[i] * t + b[i] * (1 - t)).concat(1);

  /**
   * 画面に見えている字の色と地の色を、根 (html) から要素まで順に塗って求める。
   * 各段で自分の地 (半透明なら奥の地に重ねる) を塗り、opacity が 1 未満の段は、その段より内側に塗った字と地の両方を
   * その段より奥の地の上に opacity で重ねる (opacity の群)。不透明な地があっても、opacity を持つ祖先まで全部たどる。
   * 画像の地 (グラデーションなど) は測れないので印を付ける
   */
  const composite = (el, fg) => {
    const path = [];
    for (let e = el; e; e = e.parentElement) path.unshift(e);
    let image = false;
    const paint = (i, under) => {
      const cs = getComputedStyle(path[i]);
      // 両端が同じ色の linear-gradient は 1 色の膜 (テーマが hover の重ねに使う) なので、地の色の上に重ねて測る。それ以外の画像は測れない
      const film = flatGradient(cs.backgroundImage);
      if (cs.backgroundImage !== 'none' && !film) image = true;
      const own = parse(cs.backgroundColor);
      const painted = own && own[3] > 0 ? over(own, under) : under;
      const bgHere = film && film[3] > 0 ? over(film, painted) : painted;
      const inner = i === path.length - 1 ? { bg: bgHere, fg: over(fg, bgHere) } : paint(i + 1, bgHere);
      const op = Number(cs.opacity);
      return op < 1 ? { bg: mix(inner.bg, under, op), fg: mix(inner.fg, under, op) } : inner;
    };
    const r = paint(0, [255, 255, 255, 1]); // どこにも地が無ければブラウザの既定 (白)
    return { ...r, image };
  };

  const visible = (el) => {
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1) return false; // 読み上げにだけ伝える文 (1px に縮めたもの) は見えない
    const cs = getComputedStyle(el);
    return cs.visibility !== 'hidden' && cs.display !== 'none' && el.checkVisibility?.({ opacityProperty: true, visibilityProperty: true }) !== false;
  };
  const inactive = (el) => el.closest(':disabled, [aria-disabled="true"], [inert]') !== null;

  const out = [];
  // 開いたモーダル (スマホのメニューの引き出しなど) があれば、その外は見えても操作できない (inert) ので、中だけを測る
  const modal = [...document.querySelectorAll('dialog[open]')].find((d) => d.matches(':modal')) ?? null;
  const els = [...document.querySelectorAll('body *')].filter((el) => {
    if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'svg', 'path', 'TITLE'].includes(el.tagName)) return false;
    if (el.closest('svg, dialog:not([open])')) return false;
    const own = [...el.childNodes].some((n) => n.nodeType === Node.TEXT_NODE && n.textContent.trim() !== '');
    const field = (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') && el.type !== 'checkbox' && el.type !== 'radio' && (el.value !== '' || el.placeholder !== '');
    return (own || field) && visible(el) && !inactive(el) && (modal === null || modal.contains(el));
  });
  for (const el of els) {
    const isField = el.tagName === 'INPUT' || el.tagName === 'TEXTAREA';
    // 空の入力欄は placeholder の字を、その色 (::placeholder) で測る
    const usePlaceholder = isField && el.value === '';
    const color = getComputedStyle(el, usePlaceholder ? '::placeholder' : null).color;
    const fg = parse(color);
    const text = (isField ? (usePlaceholder ? el.placeholder : el.value) : el.textContent).trim().replace(/\s+/g, ' ').slice(0, 30);
    if (!fg) {
      out.push({ text, ratio: 0, fg: color, bg: '', note: '文字の色が読めない' });
      continue;
    }
    const shown = composite(el, fg);
    out.push({ text, ratio: ratio(shown.fg, shown.bg), fg: hex(shown.fg), bg: hex(shown.bg), note: shown.image ? '地に画像あり' : usePlaceholder ? 'placeholder' : '' });
  }
  return out;
}

/**
 * 今の画面のコントラストを測り、4.5:1 に届かない文字を挙げて check する。測った中で最小の比を返す。
 * must に挙げた文字 (ステータスのコード・ボタンの字など) が測った中にあることも確かめる (測り漏れで通らないように)
 */
export async function checkContrast(page, check, label, must = []) {
  const rows = await page.evaluate(measureInPage);
  if (must.length > 0) {
    const missing = must.filter((t) => !rows.some((r) => r.text === t));
    check(missing.length === 0, `${label}: 測った文字に ${must.join('・')} が入っている ${missing.join(' / ')}`);
  }
  const low = rows.filter((r) => r.ratio < MIN_CONTRAST || r.note === '地に画像あり');
  const min = rows.reduce((m, r) => (r.ratio < m.ratio ? r : m), { ratio: Infinity, text: '', fg: '', bg: '' });
  const ph = rows.filter((r) => r.note === 'placeholder').map((r) => `placeholder「${r.text}」${r.ratio.toFixed(2)}:1 ${r.fg}/${r.bg}`);
  check(
    rows.length > 0 && low.length === 0,
    `${label}: 文字と地のコントラストが ${MIN_CONTRAST}:1 以上 (${rows.length} 要素、最小 ${min.ratio.toFixed(2)}:1「${min.text}」${min.fg} / ${min.bg}${ph.length ? '、' + ph.join('、') : ''})${low.length ? ' 届かない: ' + low.map((r) => `「${r.text}」${r.ratio.toFixed(2)} ${r.fg}/${r.bg} ${r.note}`).join(' / ') : ''}`,
  );
  return min;
}

/** テーマが Gothic で読み込まれているか (地の token と body の地) */
async function checkGothic(page, check, label) {
  const got = await page.evaluate(() => {
    const probe = document.createElement('span');
    probe.style.backgroundColor = 'var(--color-background-body)';
    (document.querySelector('.astryx-app-shell') ?? document.body).append(probe);
    const token = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { token, body: getComputedStyle(document.body).backgroundColor, scheme: getComputedStyle(document.documentElement).colorScheme };
  });
  check(got.token === GOTHIC_BODY && got.body === GOTHIC_BODY, `${label}: テーマが Gothic (地の token と body の地が #101314。token ${got.token}・body ${got.body}・color-scheme ${got.scheme})`);
}

/** 画面の色の切り替え (390 幅の設定の画面で)。e2e は OS の設定がライトの端末として始める (既定がダークであることも分かる) */
export async function checkColorMode(browser, { base, check }) {
  const tag = '[画面の色]';
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, colorScheme: 'light' });
  const page = await context.newPage();
  const open = async () => {
    await page.goto(`${base}settings/`);
    await page.locator('h1', { hasText: '設定' }).waitFor();
  };
  const pick = (name) => page.getByRole('radiogroup', { name: '画面の色' }).getByRole('radio', { name }).click();
  /** 地の色と上端の色が want (light・dark) になるのを待ち、なったかを確かめる */
  const is = async (want, label) => {
    const [body, top] = want === 'light' ? [LIGHT_BODY, '#f5f4f0'] : [GOTHIC_BODY, '#101314'];
    const read = () => page.evaluate(() => [getComputedStyle(document.body).backgroundColor, document.querySelector('meta[name="theme-color"]')?.content]);
    let got = await read();
    for (let i = 0; i < 20 && (got[0] !== body || got[1] !== top); i++) {
      await page.waitForTimeout(100);
      got = await read();
    }
    check(got[0] === body && got[1] === top, `${tag} ${label} (地 ${got[0]}・上端 ${got[1]})`);
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('gantlo.v1') ?? '{}').profile?.colorMode);

  await open();
  await is('dark', '選んでいなければ、OS の設定がライトでもダーク');
  await pick('ライト');
  await is('light', 'ライトを選ぶと、すぐ明るくなる');
  await page.emulateMedia({ colorScheme: 'dark' });
  await open();
  await is('light', '読み直しても、OS の設定がダークでもライトのまま');
  // JS の本体を止めて読み直す: 最初の描画から選んだ色 (index.html の小さな script)
  const before = async (want, label) => {
    await page.route('**/assets/*.js', (r) => r.abort());
    await page.reload({ waitUntil: 'domcontentloaded' });
    await is(want, label);
    const main = await page.locator('#root > main').evaluate((el) => [getComputedStyle(el).backgroundColor, getComputedStyle(document.body).backgroundColor]);
    check(main[0] === main[1], `${tag} ${label}: 書き出した本文の地も同じ色 (${main.join('・')})`);
    await page.unroute('**/assets/*.js');
  };
  await before('light', 'ライトは JS が動く前から明るい');
  await open();
  await pick('端末に合わせる');
  await is('dark', '端末に合わせると、OS の設定のダークになる');
  await page.emulateMedia({ colorScheme: 'light' });
  await is('light', '端末に合わせると、OS の設定がライトに変わればすぐ付いていく');
  await before('light', '端末に合わせる (OS はライト) も JS が動く前から明るい');
  await page.emulateMedia({ colorScheme: 'dark' });
  await before('dark', '端末に合わせる (OS はダーク) は JS が動く前から暗い');
  await open();
  check((await saved()) === 'system', `${tag} 端末に合わせるが記録に残る (${await saved()})`);
  await page.emulateMedia({ colorScheme: 'light' });
  await pick('ダーク');
  await is('dark', 'ダークを選ぶと、OS の設定がライトでもダーク');
  check((await saved()) === undefined, `${tag} 既定のダークに戻すと記録から消える (${await saved()})`);
  await context.close();
}

/** ライトの主な画面の文字と地。ダークで全部の画面を測るので、ここは色の使い方が違うものに絞る */
export async function runLight(browser, { base, check }) {
  const mins = [];
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[contrast ライト ${name}]`;
    const context = await browser.newContext({ viewport: { width, height } });
    await context.addInitScript(() => {
      if (localStorage.getItem('gantlo.v1') === null) {
        localStorage.setItem('gantlo.v1', JSON.stringify({ v: 1, profile: { dailyGoalXp: 30, colorMode: 'light' }, streak: { count: 0, lastDay: null }, xp: { total: 0, byDay: {} }, lessons: {}, answers: {} }));
      }
    });
    const page = await context.newPage();
    const measure = async (screen, must = []) => {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      const body = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      check(body === LIGHT_BODY, `${tag} ${screen}: ライトの地 (${body})`);
      const min = await checkContrast(page, check, `${tag} ${screen}`, must);
      mins.push({ label: `ライト ${name} ${screen}`, ratio: min.ratio, text: min.text });
    };
    const response = (code) => page.locator(`section.response[data-status="${code}"]`).waitFor();

    // レッスン: 誤答 (400) と正答 (200)、並べ替えの 409、完了の本文 (JSON の色)。どれもそれぞれ最初の 1 回を測る
    const seen = new Set();
    const first = (key) => !seen.has(key) && seen.add(key);
    await page.goto(`${base}lesson/${walkLesson.id}/`);
    await page.getByTestId('lesson-intro').waitFor();
    await measure('レッスンの要点', ['問題を始める']);
    await startLesson(page);
    for (const q of walkLesson.questions) {
      await page.getByRole('heading', { name: q.prompt }).waitFor();
      if (isPlainFill(q) && first('400')) {
        await measure('レッスンの問題 (穴埋め)', ['____']);
        await answer(page, q, 'wrong');
        await response(400);
        await measure('応答 400', ['400', 'Bad Request']);
      } else if (q.kind === 'order' && first('409')) {
        await measure('レッスンの問題 (並べ替え)');
        await answer(page, q, 'unsorted');
        await response(409);
        await measure('応答 409 (並べ替えの帯)', ['409', 'Conflict']);
      } else {
        if (q.kind === 'choice' && first('choice')) {
          await measure('レッスンの問題 (4 択)');
          await page.getByRole('radio').first().click();
          await measure('レッスンの問題 (4 択を選んだ)', ['POST 答えを送る']);
        }
        await answer(page, q, 'right');
        await response(200);
        if (first('200')) await measure('応答 200', ['200', 'OK']);
      }
      await page.getByRole('button', { name: /^(次の問題へ|POST 結果を記録する)$/ }).click();
    }
    await response(201);
    await measure('完了 201', ['201', 'Created']);
    check(['400', '409', 'choice', '200'].every((k) => seen.has(k)), `${tag} レッスンの画面を全部測った (${[...seen].join(',')})`);

    await page.goto(base);
    await page.locator('.home-fields li').first().waitFor();
    await measure('ホーム', ['How to use', 'くり返す']);
    if (width < 768) {
      await page.getByRole('button', { name: 'メニューを開く' }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
      await page.waitForTimeout(400);
      await measure('スマホのメニュー', ['計画 (Gantt)']);
    }
    for (const [screen, path, ready] of [
      ['コース', `course/${walkLesson.course}/`, '.net__row'],
      ['計画', 'plan/', '.gantt__row'],
      ['進捗', 'progress/', '.prog__table tbody tr'],
      ['用語集', 'glossary/', 'li.gloss-item'],
      ['模擬試験 (始める前)', 'exam/', 'h1'],
      ['アニメーションの一覧', 'animation/', '.film-pick'],
      ['アニメーション', 'animation/search-to-page/', '.anim-stage .as-svg'],
      ['ハンドブックの一覧', 'handbook/', 'h1'],
      // 図 (表・流れ・層) の字。SVG の字は測れないが、同じ色の組み合わせを使う
      ['ハンドブックの図 (表と流れ)', 'handbook/test-basics-overview/', '.hb-fig'],
      ['ハンドブックの図 (層)', 'handbook/unix-to-containers/', '.hb-fig'],
      ['試す', 'try/', '[data-testid="try-notice"]'],
    ]) {
      await page.goto(base + path);
      await page.locator(ready).first().waitFor();
      await measure(screen);
    }
    // ボタンと札の hover の地 (--color-tint-hover はライトでは黒なので、そのまま敷くと読めない)
    await page.goto(`${base}glossary/`);
    await page.locator('.gloss-filter[aria-pressed="false"]').first().hover();
    await measure('用語集 (札に hover)');
    await page.goto(`${base}plan/`);
    await page.locator('.btn:not(:disabled, .btn--primary)').first().hover();
    await measure('計画 (ボタンに hover)');
    await page.goto(`${base}exam/?seed=${EXAM_SEED}`);
    await page.getByRole('button', { name: '模擬試験を始める' }).click();
    await page.getByTestId('exam-run').waitFor();
    await measure('模擬試験 (途中)');
    await page.goto(`${base}handbook/http/`);
    await page.locator('a.hb-term').first().hover();
    await page.locator('.term-tip').waitFor();
    await measure('ハンドブックの用語の吹き出し', ['用語集で詳しく →']);

    await page.goto(`${base}settings/`);
    await page.getByRole('button', { name: '予定を作る' }).click();
    await page.locator('input[type="file"]').setInputFiles({ name: 'gantlo-progress.json', mimeType: 'application/json', buffer: Buffer.from(await page.evaluate(() => localStorage.getItem('gantlo.v1'))) });
    await page.locator('.settings__confirm').waitFor();
    await page.getByRole('radio', { name: '10 XP' }).click();
    await measure('設定', ['画面の色', 'PUT 置き換える', 'DELETE 記録を消す', '1 日の目標を 10 XP にしました']);
    await page.getByRole('button', { name: 'DELETE 記録を消す' }).click();
    await page.getByRole('alertdialog').waitFor();
    await page.waitForTimeout(400);
    await measure('設定 (記録を消す確かめ)', ['記録を消しますか?', '消す', 'やめる']);
    await context.close();
  }
  return mins;
}

/**
 * 測り方そのものの確かめ。白い地のページに、opacity 0.5 の黒い地・白い字の箱 (A) と、opacity 0.5 の外側の中の黒い地・白い字 (C) を置く。
 * どちらも見た目は #808080 の地に白い字 (約 3.98:1) なので、4.5:1 に届かないと測れること。opacity の無い箱 (OK) は 21:1
 */
async function checkOpacityGroups(browser, check) {
  const page = await browser.newPage();
  await page.setContent(`<!doctype html><html><body style="margin:0;background:#ffffff;color:#000000">
    <div style="opacity:0.5;background:#000000;color:#ffffff;padding:8px">A 白い字</div>
    <div style="opacity:0.5"><div style="background:#000000;color:#ffffff;padding:8px">C 白い字</div></div>
    <div style="background:#000000;color:#ffffff;padding:8px">OK 白い字</div>
  </body></html>`);
  const rows = await page.evaluate(measureInPage);
  const get = (t) => rows.find((r) => r.text === t)?.ratio ?? NaN;
  const [a, c, ok] = [get('A 白い字'), get('C 白い字'), get('OK 白い字')];
  const near = (x) => Math.abs(x - 3.98) < 0.05;
  check(near(a) && a < MIN_CONTRAST, `[contrast 測り方] opacity 0.5 の箱の中の白い字は、#808080 の地として約 3.98:1 と測る (A ${a.toFixed(2)}:1)`);
  check(near(c) && c < MIN_CONTRAST, `[contrast 測り方] opacity 0.5 の祖先の中の黒い地の白い字も、約 3.98:1 と測る (C ${c.toFixed(2)}:1)`);
  check(Math.abs(ok - 21) < 0.01, `[contrast 測り方] opacity の無い黒い地の白い字は 21:1 (${ok.toFixed(2)}:1)`);
  await page.close();
}

/**
 * @param {import('playwright').Browser} browser
 * @param {{ base: string, check: (cond: boolean, label: string) => void }} opts
 * @returns {Promise<{ label: string, ratio: number, text: string }[]>} 画面ごとの最小の比
 */
export async function runContrast(browser, { base, check }) {
  const mins = [];
  await checkOpacityGroups(browser, check);
  await checkColorMode(browser, { base, check });
  mins.push(...(await runLight(browser, { base, check })));
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[contrast ${name}]`;
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    const measure = async (screen, must = []) => {
      // 字 (書体) の読み込みと画面の動きが落ち着いてから測る
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(200);
      const min = await checkContrast(page, check, `${tag} ${screen}`, must);
      mins.push({ label: `${name} ${screen}`, ratio: min.ratio, text: min.text });
    };
    const next = () => page.getByRole('button', { name: /^(次の問題へ|POST 結果を記録する)$/ }).click();
    const response = (code) => page.locator(`section.response[data-status="${code}"]`).waitFor();

    await page.goto(base);
    await page.locator('.home-fields li').first().waitFor();
    await checkGothic(page, check, `${tag} ホーム`);
    await measure('ホーム', ['How to use', 'くり返す']);
    if (width < 768) {
      // スマホのメニュー (左から開く引き出し) を開いた状態
      await page.getByRole('button', { name: 'メニューを開く' }).click();
      await page.waitForFunction(() => [...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
      await page.waitForTimeout(400);
      await measure('スマホのメニュー', ['計画 (Gantt)']);
      await page.keyboard.press('Escape');
      await page.waitForFunction(() => ![...document.querySelectorAll('dialog[open]')].some((d) => d.matches(':modal')));
    }

    await page.goto(`${base}plan/`);
    await page.locator('.gantt__row').first().waitFor();
    await measure('計画');

    // 復習 (今日の分が無いとき)
    await page.goto(`${base}review/`);
    await page.locator('h1', { hasText: '復習' }).waitFor();
    await measure('復習 (予定なし)');

    // レッスン: 問題 → 不正解 400 → 正解 200 → 並べ替えの 409 → 4 択 → 実習 → 完了 201。どの画面もそれぞれ最初の 1 回を測る
    const seen = new Set();
    const first = (key) => !seen.has(key) && seen.add(key);
    for (const lesson of lessonsToMeasure) {
      await page.goto(`${base}lesson/${lesson.id}/`);
      // はじめてのレッスンは要点が先に出る。最初の 1 回は要点の画面を測ってから始める
      if (first('intro')) {
        await page.getByTestId('lesson-intro').waitFor();
        await measure('レッスンの要点', ['問題を始める']);
      }
      await startLesson(page);
      for (const q of lesson.questions) {
        await page.getByRole('heading', { name: q.prompt }).waitFor();
        if (isPlainFill(q) && first('400')) {
          // 値を入れる前は、空欄の placeholder (____) の字を測る
          await measure('レッスンの問題 (穴埋め・入力前)', ['____']);
          // 空欄を全部埋めるまで答えを送るボタンは押せない (押せないボタンは測らない) ので、全部に入れる
          for (const input of await page.locator('[data-testid="fill-code"] input').all()) await input.fill('-x');
          await measure('レッスンの問題 (穴埋め)', ['POST 答えを送る', '-x']);
          await answer(page, q, 'wrong');
          await response(400);
          await measure('応答 400', ['400', 'Bad Request', '次の問題へ']);
        } else if (q.kind === 'order' && first('409')) {
          await measure('レッスンの問題 (並べ替え)');
          await answer(page, q, 'unsorted');
          await response(409);
          await measure('応答 409 (並べ替えの帯)', ['409', 'Conflict']);
        } else if (q.kind === 'number' && first('number')) {
          // 答えを入れる前は送るボタンを押せない (押せないボタンは測らない) ので、問題の画面だけを測る
          await measure('レッスンの問題 (数値入力)');
          // 整数として読めない答えは 422 を欄に出す (採点しない)
          await page.getByRole('textbox', { name: '答え (整数)' }).fill('よん');
          await page.getByRole('button', { name: 'POST 答えを送る' }).click();
          await page.getByText('422 Unprocessable Content', { exact: false }).first().waitFor();
          // 測る文字は頭の 30 字で比べる (measureInPage)
          await measure('数値入力の 422', ['422 Unprocessable Content: 整数と']);
          await answer(page, q, 'wrong');
          await response(400);
          await measure('応答 400 (数値入力の誤答の理由)', ['400', 'Bad Request']);
        } else if (q.kind === 'free' && first('free')) {
          await measure('レッスンの問題 (記述)', ['仕様', '自分の答え']);
          await page.getByRole('textbox', { name: '自分の答え' }).fill('観点を書いた');
          await page.getByRole('button', { name: 'GET 模範解答を見る' }).click();
          await page.getByTestId('free-model').waitFor();
          await measure('記述の模範解答と観点', ['模範解答', '必須', 'POST 自己採点を送る']);
          await page.getByRole('button', { name: 'POST 自己採点を送る' }).click();
          await response(400);
          await measure('応答 400 (記述の欠けた観点)', ['400', 'Bad Request', '入っていなかった必須の観点']);
        } else if (q.kind === 'lab' && first('lab')) {
          for (const box of await page.getByRole('checkbox').all()) await box.check();
          await measure('レッスンの問題 (実習)');
          await page.getByRole('button', { name: 'POST 実習を終える' }).click();
          await response(200);
        } else {
          if (q.kind === 'choice' && first('choice')) await measure('レッスンの問題 (4 択)');
          await answer(page, q, 'right');
          await response(200);
          if (first('200')) await measure('応答 200', ['200', 'OK']);
        }
        await next();
      }
      await response(201);
      if (first('201')) await measure('完了 201', ['201', 'Created', 'もう一度解く', 'ホームへ戻る']);
    }
    check(['400', '409', 'lab', 'choice', '200', '201'].every((k) => seen.has(k)), `${tag} レッスンの画面を全部測った (${[...seen].join(',')})`);

    await page.goto(`${base}lesson/no-such-lesson/`);
    await page.getByText('Not Found', { exact: true }).waitFor();
    await measure('404', ['404', 'Not Found']);

    // 復習 (今日の分があるとき): レッスンで間違えた問題の予定を今日 (手元の日付) にする
    await page.evaluate(() => {
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      const p = JSON.parse(localStorage.getItem('gantlo.v1') ?? '{}');
      for (const a of Object.values(p.answers ?? {})) if (a.wrong > 0) a.nextReview = today;
      localStorage.setItem('gantlo.v1', JSON.stringify(p));
    });
    await page.goto(`${base}review/`);
    await page.getByRole('button', { name: '復習を始める' }).waitFor();
    await measure('復習 (今日の分あり)', ['復習を始める']);

    // 進捗 (レッスンを解いたあとの記録で) と用語集 (全部の語と、全角で探したあと)
    await page.goto(`${base}progress/`);
    await page.locator('.prog__table tbody tr').first().waitFor();
    await measure('進捗', ['正答率', '7 日の XP', 'コースごとの進み具合', '今日']);
    // コースの画面 (レッスンを解いたあとの記録で。済み・次・まだの行と、次のレッスンのボタン)
    await page.goto(`${base}course/${lessonsToMeasure[0].course}/`);
    await page.locator('.net__row').first().waitFor();
    await measure('コース', ['Network', `GET /course/${lessonsToMeasure[0].course}`]);
    await page.goto(`${base}glossary/`);
    await page.locator('#gloss-pane article.gloss, li.gloss-item').first().waitFor();
    if (width < 768) await page.locator('li.gloss-item button').first().click();
    await page.locator('article.gloss').first().waitFor();
    await measure('用語集', ['HTTP', '11 の規格 (12 語)', '用語・別名・説明から探す']);
    await page.getByRole('searchbox', { name: '用語を探す' }).fill('ＨＴＴＰ');
    await page.waitForFunction(() => document.querySelector('li.gloss-item')?.getAttribute('data-term') === 'http');
    await measure('用語集 (全角で探したあと)', ['ＨＴＴＰ', '200']);

    // ハンドブックの本文の語の短い意味の吹き出し (components/TermTip.tsx) を出した状態
    await page.goto(`${base}handbook/http/`);
    await page.locator('a.hb-term').first().hover();
    await page.locator('.term-tip').waitFor();
    await measure('ハンドブックの用語の吹き出し', ['用語集で詳しく →']);

    // 設定と、記録を消す前の確かめ (画面の中の dialog)

    await page.goto(`${base}settings/`);
    await page.getByRole('button', { name: 'DELETE 記録を消す' }).waitFor();
    await measure('設定', ['DELETE 記録を消す', 'GET 記録を書き出す (JSON)']);
    await page.getByRole('button', { name: 'DELETE 記録を消す' }).click();
    const dialog = page.getByRole('alertdialog');
    await dialog.waitFor();
    await page.waitForTimeout(400);
    await measure('設定 (記録を消す確かめ)', ['記録を消しますか?', '消す', 'やめる']);
    await dialog.getByRole('button', { name: 'やめる' }).click();
    await dialog.waitFor({ state: 'hidden' });
    // カードの中の結果と、記録の読み込みの確かめ (Astryx の Banner。gantlo で使うのはここだけ)
    await page.getByRole('radio', { name: '20 XP' }).click();
    await page.getByRole('button', { name: '予定を作る' }).click();
    await page.locator('input[type="file"]').setInputFiles({ name: 'gantlo-progress.json', mimeType: 'application/json', buffer: Buffer.from(await page.evaluate(() => localStorage.getItem('gantlo.v1'))) });
    await page.locator('.settings__confirm').waitFor();
    // 読み込むと前の結果は消えるので、確かめを出したあとにもう一度目標を変えて結果を出す
    await page.getByRole('radio', { name: '30 XP' }).click();
    await page.getByText('1 日の目標を 30 XP にしました').waitFor();
    await measure('設定 (カードの中の結果と読み込みの確かめ)', ['1 日の目標を 30 XP にしました', 'GET 予定を書き出す (.ics)', '今の記録を、読み込んだ記録で置き換えますか?', 'PUT 置き換える']);

    // このサイトについて (ソースコードと Issue のボタン・知っておくこと)
    await page.goto(`${base}about/`);
    await page.locator('h1', { hasText: 'このサイトについて' }).waitFor();
    await measure('このサイトについて', ['このサイトについて', 'GitHub のリポジトリを開く', 'Issue を書く', '記録の置き場所']);
    // パンくずのリンクは、周りの字と色だけで分けず下線を持つ (Lighthouse の link-in-text-block。3:1 か下線が要る)
    const crumbLinks = await page.locator('nav.crumbs a').evaluateAll((as) => as.map((a) => getComputedStyle(a).textDecorationLine));
    check(crumbLinks.length > 0 && crumbLinks.every((d) => d.includes('underline')), `${tag} パンくずのリンクに下線がある (${crumbLinks.join(',')})`);

    // 試す画面: 送る前 (外へ送ることの断り・選ぶ所) と、応答 (差し替え) を出したあと
    await page.route(/^https:\/\/(httpbin\.org|api\.github\.com)\//, (route) =>
      route.fulfill({ status: 404, headers: { 'access-control-allow-origin': new URL(base).origin, 'content-type': 'application/json' }, body: '{"ok":false}' }),
    );
    await page.goto(`${base}try/`);
    await page.getByTestId('try-notice').waitFor();
    await measure('試す (送る前)', ['送る (外のサービスへ)', '送り先と道']);
    await page.getByRole('button', { name: '送る (外のサービスへ)' }).click();
    await page.getByTestId('try-result').waitFor();
    await measure('試す (応答)', ['本物の応答']);
    await context.close();

    // 模擬試験: 始める前・残り 5 分を切った途中 (残り時間が誤りの色)・時間切れの結果 (408 と未回答の行)。時計を進めるので別の context で開く
    const examContext = await browser.newContext({ viewport: { width, height } });
    await examContext.clock.install();
    const examPage = await examContext.newPage();
    const measureExam = async (screen, must = []) => {
      await examPage.evaluate(() => document.fonts.ready);
      await examPage.waitForTimeout(200);
      const min = await checkContrast(examPage, check, `${tag} ${screen}`, must);
      mins.push({ label: `${name} ${screen}`, ratio: min.ratio, text: min.text });
    };
    await examPage.goto(`${base}exam/?seed=${EXAM_SEED}`);
    await examPage.getByRole('button', { name: '模擬試験を始める' }).waitFor();
    await measureExam('模擬試験 (始める前)', ['模擬試験を始める', '75% 以上']);
    // ボタンの上にポインタがある状態 (テーマが hover で 1 色の膜 = 両端が同じ色の linear-gradient を重ねる)。
    // 押したあとのポインタの位置しだいで、途中の画面の送るボタンがたまたまこの状態になるので、ここで毎回わざと作って測る
    await examPage.getByRole('button', { name: '模擬試験を始める' }).hover();
    await measureExam('模擬試験 (始めるボタンに hover)', ['模擬試験を始める']);
    await examPage.getByRole('button', { name: '模擬試験を始める' }).click();
    await examPage.locator('[data-testid="exam-run"]').waitFor();
    await examContext.clock.fastForward('56:00');
    await examPage.locator('.exam-clock--low').waitFor();
    // 時計は動き続けるので、測る直前の字を must に渡す (秒が進んで食い違わないよう、時計をその場で止める)
    await examContext.clock.pauseAt((await examPage.evaluate(() => Date.now())) + 1000);
    const clockText = (await examPage.locator('.exam-clock').innerText()).trim();
    await measureExam('模擬試験 (残り 5 分を切った途中)', [clockText]);
    await examContext.clock.resume();
    await examContext.clock.fastForward('05:00');
    await examPage.locator('section.response[data-status="408"]').waitFor();
    await measureExam('模擬試験 (時間切れの結果)', ['408', '未回答 · 復習へ']);
    await examContext.close();
  }
  return mins;
}
