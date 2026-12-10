// ハンドブックの図 (src/lib/figures.ts・figureThumb.ts・figureCheck.ts) と、画面・書き出し・一覧のカード
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act, createElement, Suspense } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { figuresOf, HANDBOOK } from '../src/content/handbook-all';
import { thumbOf } from '../src/content/handbook-figures';
import { checkFigure, checkFigures, KINDS } from '../src/lib/figureCheck';
import { figureHtml, sectionFigures, type Figure } from '../src/lib/figures';
import { wrapText } from '../src/lib/figureText';
import { figureThumb, GROUP_THUMBS } from '../src/lib/figureThumb';
import { HANDBOOK_GROUPS } from '../src/lib/handbook';
import { handbookTopicBody } from '../src/prerender/pages';
import Handbook from '../src/screens/Handbook';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const SAMPLES = JSON.parse(readFileSync(join(__dirname, 'fixtures/figures-max.json'), 'utf8')).figures as Figure[];
const dom = (html: string) => {
  const d = document.createElement('div');
  d.innerHTML = html;
  return d;
};
const clone = <T>(v: T): T => JSON.parse(JSON.stringify(v));
const sample = (kind: string, panels = false): any => clone(SAMPLES.find((f) => f.kind === kind && (f.panels !== undefined) === panels)!);
const withFigures = HANDBOOK.filter((t) => figuresOf(t.id).length > 0);

describe('figureHtml', () => {
  it('見本は 8 種類を全部含み、検査を通る', () => {
    expect([...new Set(SAMPLES.map((f) => f.kind))].sort()).toEqual([...KINDS].sort());
    expect(checkFigures({ figures: SAMPLES }, 1)).toEqual([]);
  });

  it('どの図も、題 (figcaption) で名付けた figure に、中身と説明を置く', { timeout: 30_000 }, () => {
    for (const f of SAMPLES) {
      const el = dom(figureHtml(f, 'u')).firstElementChild!;
      expect(el.tagName, f.title).toBe('FIGURE');
      expect(el.querySelector(`#${el.getAttribute('aria-labelledby')}`)?.textContent).toBe(f.title);
      expect(el.querySelector('.hb-fig__caption')?.textContent).toBe(f.caption);
      expect(el.querySelector('.hb-fig__body')!.children.length).toBeGreaterThan(0);
      // 図を見ずに分かる説明は、ちょうど 1 回だけ読む
      const alts = [...el.querySelectorAll('[role="img"]')].map((x) => x.getAttribute('aria-label')).concat([...el.querySelectorAll('caption')].map((x) => x.textContent));
      expect(alts, f.title).toEqual([f.alt]);
    }
  });

  it('表は本物の表 (列の見出しと行の見出し)。ほかの種類の SVG は viewBox の幅が 360 で、字が 13', () => {
    const t = dom(figureHtml(sample('table'), 'u'));
    expect(t.querySelectorAll('thead th[scope="col"]')).toHaveLength(5);
    expect(t.querySelectorAll('tbody th[scope="row"]')).toHaveLength(12);
    for (const k of ['seq', 'graph', 'range', 'gantt', 'bars']) {
      const svgs = dom(SAMPLES.concat(figuresOf('arch-dev-models')).filter((f) => f.kind === k).map((f) => figureHtml(f, 'u')).join('')).querySelectorAll('svg.hf-svg');
      expect(svgs.length, k).toBeGreaterThan(0);
      for (const s of svgs) {
        expect(s.getAttribute('viewBox')).toMatch(/^0 0 360 \d+$/);
        for (const x of s.querySelectorAll('text')) expect(x.getAttribute('font-size')).toBe('13');
      }
    }
  });

  it('種類ごとの形: flow は段と矢印と戻り、seq は登場者の線とやり取り、graph は箱と線、layers は入れ子、gantt は ◆ と凡例', () => {
    const flow = dom(figureHtml(sample('flow'), 'u'));
    expect(flow.querySelectorAll('.hf-step')).toHaveLength(7);
    expect(flow.querySelectorAll('.hf-arrow')).toHaveLength(6);
    expect(flow.querySelectorAll('.hf-back--to')).toHaveLength(2);
    const seq = dom(figureHtml(sample('seq'), 'u'));
    expect(seq.querySelectorAll('.hf-life')).toHaveLength(4);
    expect(seq.querySelectorAll('.hf-h')).toHaveLength(8);
    expect(seq.querySelectorAll('.hf-note')).toHaveLength(2);
    const graph = dom(figureHtml(sample('graph'), 'u'));
    expect(graph.querySelectorAll('.hf-box')).toHaveLength(3);
    expect(graph.querySelectorAll('path.hf-l')).toHaveLength(5);
    expect(dom(figureHtml(sample('layers', true), 'u')).querySelectorAll('.hf-layers')).toHaveLength(2);
    const gantt = dom(figureHtml(figuresOf('arch-dev-models').find((f) => f.kind === 'gantt')!, 'u'));
    expect(gantt.querySelectorAll('.hf-mark')).toHaveLength(1 + 1 + 3 + 3 + 1 + 7);
    expect(gantt.querySelectorAll('.hf-legend li')).toHaveLength(10);
    expect(dom(figureHtml(sample('bars'), 'u')).querySelectorAll('.hf-bar')).toHaveLength(7);
  });

  it('graph の線は、下へ曲がっても、自分へ戻っても、図の枠の中に入る', () => {
    const n = (id: string, col: number, note?: string) => ({ id, label: id, row: 1, col, ...(note ? { note } : {}) });
    for (const note of [undefined, '添え書き']) {
      const f = { section: 1, kind: 'graph', title: '題', caption: '説明', alt: 'つながり', nodes: [n('A', 1, note), n('B', 2, note), n('C', 3, note)], edges: [{ from: 'A', to: 'B' }, { from: 'B', to: 'C' }, { from: 'A', to: 'C' }] } as any;
      expect(checkFigure(f, 1)).toEqual([]);
      const svg = dom(figureHtml(f, 'u')).querySelector('svg')!;
      const height = Number(svg.getAttribute('viewBox')!.split(' ')[3]);
      const curve = [...svg.querySelectorAll('path')].map((p) => p.getAttribute('d')!).find((d) => d.includes('Q'))!;
      const [, y0, , ky, , y1] = curve.match(/-?[\d.]+/g)!.map(Number);
      const low = Math.max(...[...Array(51)].map((_, i) => ((t) => (1 - t) ** 2 * y0 + 2 * t * (1 - t) * ky + t * t * y1)(i / 50)));
      expect(low, curve).toBeGreaterThan(Math.max(y0, y1));
      expect(height).toBeGreaterThanOrEqual(low + 2);
    }
    const self = { section: 1, kind: 'graph', title: '題', caption: '説明', alt: 'つながり', nodes: [n('A', 1), n('B', 2)], edges: [{ from: 'A', to: 'B' }, { from: 'B', to: 'B' }] } as any;
    const svg = dom(figureHtml(self, 'u')).querySelector('svg')!;
    const ys = [...svg.querySelectorAll('path')].find((p) => p.getAttribute('d')!.includes('C'))!.getAttribute('d')!.match(/-?[\d.]+/g)!.map(Number).filter((_, i) => i % 2 === 1);
    // 3 次ベジエの端から 0.75 のところまでしか膨らまない
    expect(Math.min(...ys) + 3).toBeGreaterThanOrEqual(0);
    expect(Number(svg.getAttribute('viewBox')!.split(' ')[3])).toBeGreaterThanOrEqual(Math.max(...ys) - 3);
  });

  it('データの字はどこも escape する (要素も属性も増えない)', { timeout: 30_000 }, () => {
    // 引用符を先に閉じる字。属性の escape が漏れれば、要素に onerror が生える
    const evil = '" onerror=1 x="<img src=x onerror=1>\'&';
    const paint = (v: any): any => (typeof v === 'string' ? evil : Array.isArray(v) ? v.map(paint) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, ['kind', 'id', 'from', 'to', 'at', 'over', 'axis', 'tone', 'arrow', 'shape', 'row', 'col'].includes(k) ? x : paint(x)])) : v);
    for (const f of [...SAMPLES, ...withFigures.flatMap((t) => figuresOf(t.id))]) {
      const d = dom(figureHtml(paint(f), 'u'));
      expect(d.querySelector('img, [onerror]'), f.title).toBeNull();
      expect(d.textContent).toContain(evil);
      expect(d.querySelectorAll('figure')).toHaveLength(1);
    }
  });

  it('全項目の図のデータが描け、検査を通る', { timeout: 30_000 }, () => {
    expect(withFigures.map((t) => t.id)).toEqual(expect.arrayContaining(['dns', 'equivalence-boundary', 'arch-dev-models']));
    for (const t of withFigures) {
      expect(checkFigures({ figures: figuresOf(t.id) }, t.sections.length), t.id).toEqual([]);
      for (const f of figuresOf(t.id)) expect(figureHtml(f, 'u')).not.toMatch(/NaN|undefined|Infinity/);
    }
  });

  it('画面と書き出しは、どの節にも同じ図を同じ順で、段落の後・コマンドの前に出す', { timeout: 60_000 }, async () => {
    window.matchMedia ??= ((q: string) => ({ matches: false, media: q, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList) as typeof window.matchMedia;
    Object.defineProperty(document, 'scrollingElement', { value: document.documentElement, configurable: true });
    for (const t of withFigures) {
      const host = document.createElement('div');
      document.body.appendChild(host);
      const root = createRoot(host);
      await act(async () => root.render(createElement(Suspense, null, createElement(Handbook, { topic: t.id }))));
      await vi.waitFor(() => expect(host.querySelectorAll('section.hb-section').length).toBeGreaterThan(0), { timeout: 20_000 });
      const body = dom(handbookTopicBody(t).join('\n'));
      const onScreen = [...host.querySelectorAll('figure.hb-fig')];
      expect(onScreen.map((x) => x.outerHTML), t.id).toEqual([...body.querySelectorAll('figure.hb-fig')].map((x) => x.outerHTML));
      const want = t.sections.flatMap((_, i) => sectionFigures(figuresOf(t.id), i + 1).map(({ fig }) => [`s${i + 1}`, fig.title]));
      expect(onScreen.map((x) => [x.closest('section')!.id, x.querySelector('figcaption')!.textContent])).toEqual(want);
      for (const x of onScreen) {
        const order = [...x.closest('section')!.children];
        const at = order.indexOf(x.parentElement!);
        expect(order.slice(at).some((e) => e.matches('.hb-section__text')), `${t.id} 図の後に段落が無い`).toBe(false);
        expect(order.slice(0, at).some((e) => e.matches('.hb-code')), `${t.id} 図の前にコマンドが無い`).toBe(false);
      }
      // id はページの中で重ならない
      const ids = [...host.querySelectorAll('[id]')].map((x) => x.id);
      expect(new Set(ids).size).toBe(ids.length);
      await act(async () => root.unmount());
      host.remove();
    }
  });
});

describe('図の字の折り返し', () => {
  it('幅に収め、\\n で必ず改行し、行頭に「、」を置かず、英数字とカタカナの続きを割らない', () => {
    expect(wrapText('あいうえお', 100, 13)).toEqual(['あいうえお']);
    expect(wrapText('あ\nい', 100, 13)).toEqual(['あ', 'い']);
    for (const l of wrapText('コードをトークンに替える', 100, 13)) expect(l).not.toMatch(/^(ー|クン|ン)/);
    for (const l of wrapText('あいうえおかき、くけこ', 91, 13)) expect(l).not.toMatch(/^、/);
    expect(wrapText('abc example.com', 60, 13)[1]).toBe('example.com');
  });
});

describe('一覧の小さな絵', () => {
  it('図から描いた絵は、字を持たず、読み上げず、同じ大きさの枠 (240 × 96) で、枠からはみ出す箱が無い', () => {
    for (const f of [...SAMPLES, ...withFigures.flatMap((t) => figuresOf(t.id))]) {
      const s = dom(figureThumb(f)).querySelector('svg')!;
      expect(s.getAttribute('aria-hidden')).toBe('true');
      expect(s.getAttribute('viewBox')).toBe('0 0 240 96');
      expect(s.querySelector('text'), f.title).toBeNull();
      expect(s.textContent).toBe('');
      expect(s.outerHTML).not.toMatch(/NaN|undefined|Infinity/);
      for (const r of s.querySelectorAll('rect')) {
        const [x, y, w, h] = ['x', 'y', 'width', 'height'].map((k) => Number(r.getAttribute(k)));
        expect(x >= 0 && y >= 0 && x + w <= 240 && y + h <= 96, `${f.title} ${r.outerHTML}`).toBe(true);
      }
    }
  });

  it('ハンドブックのどの項目にも、図が 2 枚以上ある', () => {
    expect(HANDBOOK.filter((t) => figuresOf(t.id).length < 2).map((t) => t.id)).toEqual([]);
  });

  it('図のある項目はその 1 枚目 ("thumb": true があればそれ) の絵、無い項目は分類の絵になる', () => {
    for (const t of HANDBOOK) {
      const fs = figuresOf(t.id);
      if (fs.length === 0) expect(thumbOf(t.id), t.id).toBeUndefined();
      else expect(thumbOf(t.id), t.id).toBe(figureThumb(fs.find((f) => f.thumb) ?? fs[0]));
    }
    expect(Object.keys(GROUP_THUMBS).sort()).toEqual(HANDBOOK_GROUPS.map((g) => g.id).sort());
  });

  it('一覧のカードは、絵・分類の札・題 (h3 のリンク)・説明の順で、リンクは題だけを名前に持つ', async () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    await act(async () => root.render(createElement(Handbook, {})));
    const cards = [...host.querySelectorAll('article.hb-card')];
    expect(cards).toHaveLength(HANDBOOK.length);
    for (const c of cards) {
      expect([...c.children].map((x) => x.className)).toEqual(['hb-card__thumb', 'hb-card__group', 'hb-card__title', 'hb-card__summary']);
      expect(c.querySelector('.hb-card__thumb')!.getAttribute('aria-hidden')).toBe('true');
      expect(c.querySelectorAll('.hb-card__thumb svg')).toHaveLength(1);
      expect(c.querySelectorAll('a')).toHaveLength(1);
      expect(c.querySelector('h3 > a')!.textContent).toBe(c.querySelector('h3')!.textContent);
    }
    await act(async () => root.unmount());
    host.remove();
  });
});

describe('図の検査 (checkFigure): 壊した写しは理由を添えて NG', () => {
  const cases: [string, string, (f: any) => void, RegExp][] = [
    ['節が無い', 'bars', (f) => (f.section = 2), /section \(2\) の節がありません/],
    ['知らない種類', 'bars', (f) => (f.kind = 'pie'), /kind \(pie\)/],
    ['title が空', 'bars', (f) => (f.title = ' '), /title がありません/],
    ['caption が無い', 'bars', (f) => delete f.caption, /caption がありません/],
    ['alt が無い', 'bars', (f) => delete f.alt, /alt がありません/],
    ['alt が題と同じ', 'bars', (f) => (f.alt = f.title), /alt は title/],
    ['知らない欄', 'bars', (f) => (f.colour = 'x'), /知らない欄 colour/],
    ['ほかの種類の欄', 'bars', (f) => (f.steps = []), /知らない欄 steps/],
    ['知らない tone', 'bars', (f) => (f.items[0].tone = 'red'), /tone \(red\)/],
    ['中の知らない欄', 'bars', (f) => (f.items[0].color = 'x'), /知らない欄 color/],
    ['棒が多い', 'bars', (f) => f.items.push(...clone(f.items)), /items は 2〜8 個/],
    ['負の値', 'bars', (f) => (f.items[0].value = -1), /0 以上の数/],
    ['max を越える値', 'bars', (f) => (f.max = 10), /max は/],
    ['列の数が違う', 'table', (f) => f.rows[0].pop(), /列の数が head/],
    ['行が多い', 'table', (f) => f.rows.push(f.rows[0]), /rows は 1〜12 個/],
    ['セルが長い', 'table', (f) => (f.rows[0][3] = 'とても長い説明の文を 5 列の表の 1 つのセルに入れると何行にもなって読めなくなる'), /行になります/],
    ['段が多い', 'flow', (f) => f.steps.push(...clone(f.steps.slice(0, 2))), /steps は 2〜8 個/],
    ['段の字が長い', 'flow', (f) => (f.steps[0].label = 'とても長い段の名前をここに書くと、箱の中で何行にも折り返してしまい、一目では読めない段になる'), /行になります/],
    ['戻る向きが逆', 'flow', (f) => (f.back[0] = { from: 1, to: 3 }), /後の段 from から前の段 to/],
    ['最後の段に next', 'flow', (f) => (f.steps[6].next = 'x'), /最後の段/],
    ['登場者が多い', 'seq', (f) => f.actors.push({ id: 'e', label: 'E' }), /actors は 2〜4 個/],
    ['id が重なる', 'seq', (f) => (f.actors[1].id = 'a'), /id が重なっています/],
    ['やり取りの行き先が無い', 'seq', (f) => (f.messages[1].to = 'z'), /to \(z\) が actors にありません/],
    ['注記が多い', 'seq', (f) => (f.messages[1] = { note: '3 つ目' }), /注記 \(note\) は 2 個/],
    ['登場者の字が箱に収まらない', 'seq', (f) => (f.actors[0].label = 'とてもとても長い名前の登場者その一の一の一の一'), /行になります/],
    ['線の行き先が無い', 'graph', (f) => (f.edges[0].to = 'z'), /to \(z\) が nodes にありません/],
    ['箱の場所が重なる', 'graph', (f) => (f.nodes[1].col = 1.5), /場所が c と重なります/],
    ['row が整数でない', 'graph', (f) => (f.nodes[0].row = 1.5), /row は/],
    ['同じ向きの線が 2 本', 'graph', (f) => f.edges.push({ ...f.edges[0] }), /同じ向きの線/],
    ['箱の字が収まらない', 'graph', (f) => (f.nodes[0].label = 'とても長い箱の名前をここに書くと箱の中で何行にも折り返して読めない箱になる'), /行になります/],
    ['線のラベルを置けない', 'graph', (f) => f.edges.forEach((e: any) => (e.label = '長い長いラベルを置くと、ほかの箱に当たる')), /置く所がありません|行になります/],
    ['目盛りに無い値', 'range', (f) => (f.tracks[0].points[0].at = 99), /at \(99\) が axis にありません/],
    ['目盛りの順が逆', 'range', (f) => f.axis.reverse(), /小さい順/],
    ['区間の前後が逆', 'range', (f) => (f.tracks[1].bands[0] = { from: 10, to: 6, label: 'x' }), /from が to より後ろ/],
    ['区間が重なる', 'range', (f) => f.tracks[1].bands.push({ from: 8, to: 16, label: 'x' }), /bands が重なっています/],
    ['行の見出しが空', 'table', (f) => (f.rows[0][0] = ''), /rows\[0\]\[0\] の字がありません/],
    ['列の見出しが空', 'table', (f) => (f.head[1] = ''), /空にしてよいのは左上だけ/],
    ['輪の字が段の高さに収まらない', 'flow', (f) => Object.assign(f, { steps: [{ label: '一' }, { label: '二' }], back: undefined, loop: 'とても長い輪の名前を書く例' }), /loop「.*」が、またぐ段の高さに収まりません/],
    ['戻りの字が段の高さに収まらない', 'flow', (f) => (f.back = [{ from: 2, to: 1, label: '十文字の戻りのラベル' }]), /back\[0\] の label「.*」が、またぐ段の高さ/],
    // 画面と同じ配置 (figures.ts) が知らせるもの
    ['字が図の幅からはみ出す', 'seq', (f) => (f.messages[1].label = 'https://example.com/a/very/long/path/that/cannot/be/broken/anywhere'), /図の幅からはみ出します/],
    ['字どうしが重なる', 'range', (f) => ['axis', 'linear', 'tracks'].forEach((k) => delete f[k]) ?? (f.strips = [{ cells: [1, 2, 3, 4].map((i) => ({ label: `averylongword-without-breaks-${i}` })) }]), /と「.*」が重なります/],
    ['線がほかの箱を横切る', 'graph', (f) => Object.assign(f, { nodes: [1, 2].flatMap((row) => [1, 2, 3, 4].map((col) => ({ id: `${row}${col}`, label: '高\nい\n箱', note: 'あ\nい\nう\nえ', row, col }))), edges: [{ from: '11', to: '14' }] }), /線 11 → 14 がほかの箱を横切ります/],
    ['自分へ戻る線を描く所が無い', 'graph', (f) => Object.assign(f, { nodes: [1, 2, 3, 4].map((col) => ({ id: `${col}`, label: `${col}`, row: 1, col })), edges: [{ from: '2', to: '2' }] }), /自分へ戻る線/],
    ['棒を描く幅が無い', 'bars', (f) => (f.items[0].text = 'とても長い値の説明をここに書くと棒が描けない'), /棒を描く幅が足りません/],
    ['点が近すぎる', 'range', (f) => Object.assign(f, { axis: [0, 100], tracks: [{ points: [{ at: 95 }, { at: 99 }] }] }), /点 95 と 99 が近すぎて/],
    ['種類の混ぜ書き', 'range', (f) => (f.stack = [{ label: 'a' }, { label: 'b' }]), /どれか 1 つ/],
  ];
  it.each(cases)('%s', (_, kind, fn, want) => {
    const f = sample(kind);
    expect(checkFigure(f, 1)).toEqual([]);
    fn(f);
    expect(checkFigure(f, 1).join('\n')).toMatch(want);
  });

  it('layers と gantt と小図', () => {
    const broken = (f: any, fn: (f: any) => void) => {
      const c = clone(f);
      fn(c);
      return checkFigure(c, 9).join('\n');
    };
    const layers = sample('layers', true);
    expect(broken(layers, (f) => (f.panels[0].shape = 'cone'))).toMatch(/panels\[0\]: shape/);
    expect(broken(layers, (f) => delete f.panels[0].heading)).toMatch(/heading がありません/);
    expect(broken(layers, (f) => f.panels.pop())).toMatch(/panels は 2〜3 個/);
    expect(broken(layers, (f) => (f.layers = []))).toMatch(/種類ごとの欄は小図の中/);
    const vm = clone(SAMPLES.filter((f) => f.kind === 'layers')[1]) as any;
    expect(broken(vm, (f) => (f.panels[0].layers[0].inner[0].inner[0].inner = [{ label: 'x' }]))).toMatch(/2 重まで/);
    // 中の箱は、数と入れ子で狭くなる (決め打ちの幅で見ない)
    const inner = (f: any, v: any) => (f.panels[0].layers = [{ label: '外', inner: v }]);
    const names = ['コンテナランタイム', 'アプリケーション', 'ログの収集'].map((label) => ({ label }));
    expect(broken(vm, (f) => inner(f, [1, 2, 3].map((i) => ({ label: `${i}`, inner: names }))))).toMatch(/箱が狭すぎます/);
    expect(broken(vm, (f) => inner(f, [1, 2, 3, 4, 5].map(() => ({ label: 'コントロールプレーン' }))))).toMatch(/「コントロールプレーン」が \d 行/);
    expect(broken(vm, (f) => inner(f, names))).toBe('');
    const gantt = figuresOf('arch-dev-models').find((f) => f.kind === 'gantt');
    expect(broken(gantt, () => {})).toBe('');
    expect(broken(gantt, (f) => (f.rows[0].bars[0].to = 5))).toMatch(/4 のマスで重なります/);
    expect(broken(gantt, (f) => f.rows[0].marks.push(16))).toMatch(/marks \(16\)/);
    expect(broken(gantt, (f) => (f.rows[2].bars[1].label = '設計する'))).toMatch(/棒の中の字/);
  });

  it('docs/content-format.md の書き方の例は、8 種類とも検査を通る', () => {
    const doc = readFileSync(join(__dirname, '../docs/content-format.md'), 'utf8');
    const examples = [...doc.slice(doc.indexOf('### ハンドブックの図')).matchAll(/```json\n([\s\S]*?)```/g)].map((m) => m[1]).filter((x) => x.includes('"section"')).map((x) => JSON.parse(x));
    expect([...new Set(examples.map((f) => f.kind))].sort()).toEqual([...KINDS].sort());
    for (const f of examples) expect(checkFigure(f, 9), f.title).toEqual([]);
  });

  it('表の空欄 (デシジョンテーブルの「起きない」など) は書け、空のセルになる', () => {
    const f = { section: 1, kind: 'table', title: '題', caption: '説明', alt: '表の説明', head: ['', '規則 1', '規則 2'], rows: [['条件', 'Y', { text: '', tone: 'muted' }], ['動作', '', 'X']] } as any;
    expect(checkFigure(f, 1)).toEqual([]);
    expect([...dom(figureHtml(f, 'u')).querySelectorAll('tbody td')].map((x) => x.textContent)).toEqual(['Y', '', '', 'X']);
  });

  it('thumb は 1 枚だけ・figures が無ければ NG', () => {
    const f = { ...sample('bars'), thumb: true };
    expect(checkFigures({ figures: [f, f] }, 1).join()).toMatch(/thumb は 1 枚だけ/);
    expect(checkFigures({}, 1).join()).toMatch(/figures/);
    expect(checkFigures({ figures: [sample('bars')], x: 1 }, 1).join()).toMatch(/知らない欄 x/);
  });
});
