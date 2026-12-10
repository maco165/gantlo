// ハンドブックの図と一覧のカードの、ブラウザでの検査。scripts/e2e-handbook.mjs から呼ぶ。390 幅と 1280 幅のそれぞれで次を確かめる:
//   1. 図のある全項目 (src/content/handbook/figures/) と、種類と数の上限の見本 (tests/fixtures/figures-max.json を項目のページに差し込む) について、
//      図の数がデータと同じで、図の字が 12px 以上・SVG の枠と箱からはみ出さない・字どうしが重ならない・図の中が横にはみ出さない・ページが横にはみ出さない
//   2. 一覧のカード: どのカードにも同じ高さの絵があり、PC は 2 列以上・スマホは 1 列で、説明は 3 行まで。題でない所 (絵) を押しても項目が開く
import './ts-loader.mjs';
import { existsSync, readFileSync } from 'node:fs';

const { figureHtml } = await import('../src/lib/figures.ts');
const { textWidth } = await import('../src/lib/figureText.ts');
const here = (p) => new URL(p, import.meta.url);
const read = (p) => JSON.parse(readFileSync(here(p), 'utf8'));
const figuresOf = (id) => (existsSync(here(`../src/content/handbook/figures/${id}.json`)) ? read(`../src/content/handbook/figures/${id}.json`).figures : []);

/** ページの中の図の困りごと (ブラウザの中で動く)。測るのは画面の上の実寸 */
export function measureFigures() {
  const bad = [];
  let texts = 0;
  const name = (el) => `${el.closest('.hb-fig').querySelector('.hb-fig__title').textContent}: 「${el.textContent.slice(0, 20)}」`;
  const inside = (r, o, slack) => r.left >= o.left - slack && r.right <= o.right + slack && r.top >= o.top - slack && r.bottom <= o.bottom + slack;
  for (const svg of document.querySelectorAll('.hb-fig svg.hf-svg')) {
    const frame = svg.getBoundingClientRect();
    const scale = frame.width / svg.viewBox.baseVal.width;
    const all = [...svg.querySelectorAll('text')].map((el) => ({ el, r: el.getBoundingClientRect() }));
    texts += all.length;
    for (const { el, r } of all) {
      const px = parseFloat(getComputedStyle(el).fontSize) * scale;
      if (px < 12) bad.push(`${name(el)} の字が ${px.toFixed(1)}px`);
      if (!inside(r, frame, 1)) bad.push(`${name(el)} が図の枠からはみ出す`);
      const box = el.parentElement.closest('[data-box]')?.querySelector('rect:not(.hf-ground), polygon');
      if (box && !inside(r, box.getBoundingClientRect(), 1)) bad.push(`${name(el)} が箱からはみ出す`);
    }
    for (const [i, a] of all.entries())
      for (const b of all.slice(i + 1)) if (Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left) > 2 && Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top) > 3) bad.push(`${name(a.el)} と「${b.el.textContent}」が重なる`);
  }
  for (const body of document.querySelectorAll('.hb-fig__body')) {
    const frame = body.getBoundingClientRect();
    // 図の枠は overflow: hidden なので、ページの横のはみ出しの検査では分からない
    if (body.scrollWidth > body.clientWidth + 1) bad.push(`${name(body)} の中が横にはみ出す (${body.scrollWidth} > ${body.clientWidth})`);
    for (const el of body.querySelectorAll('th, td, .hf-step, .hf-layer, .hf-arrow > span, .hf-back > span, .hf-tag, .hf-panel, .hf-legend li')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || el.textContent === '') continue;
      texts++;
      if (parseFloat(getComputedStyle(el).fontSize) < 12) bad.push(`${name(el)} の字が 12px より小さい`);
      if (!inside(r, frame, 1)) bad.push(`${name(el)} が図の枠からはみ出す`);
      if (el.scrollWidth > el.clientWidth + 1 && getComputedStyle(el).display !== 'inline') bad.push(`${name(el)} が箱からはみ出す`);
    }
  }
  return { bad, texts };
}

export async function runFigures(browser, { base, check, noHorizontalOverflow }) {
  const topics = read('../src/content/handbook/topics.json').topics;
  const samples = read('../tests/fixtures/figures-max.json').figures;
  for (const [name, width, height] of [
    ['phone', 390, 844],
    ['pc', 1280, 860],
  ]) {
    const tag = `[${name} 図]`;
    const page = await browser.newPage({ viewport: { width, height } });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    const measure = async (what) => {
      const { bad, texts } = await page.evaluate(measureFigures);
      check(texts > 0 && bad.length === 0, `${tag} ${what}: 図の字が 12px 以上で、枠と箱に収まり、重ならない (字 ${texts} 個${bad.length ? '、' + bad.join(' / ') : ''})`);
      await noHorizontalOverflow(page, width, `${tag} ${what}`);
    };
    const open = async (id) => {
      await page.goto(`${base}handbook/${id}/`);
      await page.locator('section.hb-section .hb-fig').first().waitFor();
      await page.evaluate(() => document.fonts.ready);
    };
    const withFigures = topics.filter((t) => figuresOf(t.id).length > 0);
    for (const t of withFigures) {
      await open(t.id);
      const shown = await page.locator('section.hb-section .hb-fig').count();
      check(shown === figuresOf(t.id).length, `${tag} ${t.id}: 図が ${figuresOf(t.id).length} 枚 (${shown})`);
      await measure(t.id);
    }
    // 種類と数の上限の見本
    await open(withFigures[0].id);
    await page.evaluate((html) => {
      for (const f of document.querySelectorAll('.hb-fig')) f.remove();
      document.querySelector('section.hb-section').insertAdjacentHTML('beforeend', html);
    }, samples.map((f, i) => figureHtml(f, `sample-${i}`)).join(''));
    await page.evaluate(() => document.fonts.ready);
    await measure('種類と数の上限の見本');

    // 字の幅の見積もり (check:content が使う) は、本物の幅より小さくない (書き手の手元で通った図が、画面ではみ出さないように)
    const under = await page.evaluate(() => {
      const c = document.createElement('canvas').getContext('2d');
      c.font = `600 13px ${getComputedStyle(document.querySelector('.hf-svg')).fontFamily}`;
      return ['example.com. は?', 'フルリゾルバ', 'ServerHello', 'If-None-Match', '3 ウェイハンドシェイク', 'SEQ=100, ACK=301', 'com.example.app'].map((s) => [s, c.measureText(s).width]);
    });
    const slim = under.filter(([s, w]) => textWidth(s, 13) < w * 0.98);
    check(slim.length === 0, `${tag} 字の幅の見積もりが本物より小さくない ${slim.map(([s]) => s).join('・')}`);

    // 一覧のカード
    await page.goto(`${base}handbook/`);
    await page.locator('.hb-card').first().waitFor();
    const cards = await page.evaluate(() =>
      [...document.querySelectorAll('.hb-card')].map((c) => {
        const r = c.getBoundingClientRect();
        const s = c.querySelector('.hb-card__summary');
        return { left: Math.round(r.left), thumb: Math.round(c.querySelector('.hb-card__thumb svg')?.getBoundingClientRect().height ?? 0), lines: Math.round(s.clientHeight / parseFloat(getComputedStyle(s).lineHeight)) };
      }),
    );
    const cols = new Set(cards.map((c) => c.left)).size;
    check(cards.length === topics.length && new Set(cards.map((c) => c.thumb)).size === 1 && cards[0].thumb > 60, `${tag} 一覧: どのカードにも同じ高さの絵がある (${cards.length} 枚・高さ ${[...new Set(cards.map((c) => c.thumb))].join(',')})`);
    check(width < 768 ? cols === 1 : cols >= 2, `${tag} 一覧: カードは ${width < 768 ? '1 列' : '2 列以上'} (${cols} 列)`);
    check(cards.every((c) => c.lines <= 3), `${tag} 一覧: カードの説明は 3 行まで (${Math.max(...cards.map((c) => c.lines))} 行)`);
    const card = page.locator('.hb-card').first();
    await card.click({ position: { x: 40, y: 40 } });
    // 開かなければ、止まらずに下の検査で FAIL にする
    await page.locator('section.hb-section').first().waitFor({ timeout: 10_000 }).catch(() => {});
    check(new URL(page.url()).pathname === `${new URL(base).pathname}handbook/${topics[0].id}/`, `${tag} 一覧: カードの絵を押しても項目が開く (${page.url()})`);
    check(errors.length === 0, `${tag} ページのエラーが無い ${errors.join(' / ')}`);
    await page.close();
  }
}
