// ハンドブックの一覧のカードの小さな絵。項目の 1 枚目の図を、字なしで描く (飾りなので読み上げない)。
// 組み立てのとき (vite.config.ts の ?thumb) に図のデータから作り、画面の JS には絵だけを入れる。
import type { BarsBody, Figure, FlowBody, GanttBody, GraphBody, Layer, LayersBody, RangeBody, SeqBody, TableBody, Tone } from './figures.ts';

const W = 240;
const H = 96;
const n1 = (n: number): number => Math.round(n * 10) / 10;
const cls = (base: string, tone?: Tone) => (tone ? `${base} ${base}--${tone}` : base);
const box = (x: number, y: number, w: number, h: number, tone?: Tone, r = 4) => `<rect class="${cls('ht-b', tone)}" x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(w, 1))}" height="${n1(Math.max(h, 1))}" rx="${r}"/>`;
const line = (x1: number, y1: number, x2: number, y2: number, o: { dashed?: boolean; thick?: boolean; tone?: Tone } = {}) =>
  `<line class="${cls('ht-l', o.tone)}${o.dashed ? ' ht-l--dash' : ''}${o.thick ? ' ht-l--thick' : ''}" x1="${n1(x1)}" y1="${n1(y1)}" x2="${n1(x2)}" y2="${n1(y2)}"/>`;
const dot = (x: number, y: number, tone?: Tone, r = 4) => `<circle class="${cls('ht-d', tone)}" cx="${n1(x)}" cy="${n1(y)}" r="${r}"/>`;
const head = (x: number, y: number, dx: number, dy: number, tone?: Tone) => {
  const d = Math.hypot(dx, dy) || 1;
  const [u, v] = [dx / d, dy / d];
  const at = (b: number, s: number) => `${n1(x - u * b - v * s)},${n1(y - v * b + u * s)}`;
  return `<polygon class="${cls('ht-h', tone)}" points="${n1(x)},${n1(y)} ${at(6, 3)} ${at(6, -3)}"/>`;
};
const svg = (inner: string): string => `<svg class="ht" viewBox="0 0 ${W} ${H}" aria-hidden="true" focusable="false">${inner}</svg>`;

function table(b: TableBody): string {
  const cols = b.head.length;
  const rows = b.rows.slice(0, 5);
  const ch = Math.min(18, 88 / (rows.length + 1));
  const top = (H - ch * (rows.length + 1)) / 2;
  const x0 = 34;
  const cw = (W - x0 * 2) / cols;
  const bar = (r: number, c: number, kind: string, t?: Tone) => `<rect class="${cls(kind, t)}" x="${n1(x0 + c * cw + 4)}" y="${n1(top + r * ch + ch / 2 - 2.5)}" width="${n1(cw * 0.62)}" height="5" rx="2.5"/>`;
  return (
    b.head.map((_, c) => bar(0, c, 'ht-s')).join('') +
    rows.map((r, i) => line(x0, top + (i + 1) * ch, W - x0, top + (i + 1) * ch) + r.map((v, c) => (typeof v !== 'string' && v.tone ? `<rect class="ht-b ht-b--${v.tone}" x="${n1(x0 + c * cw + 1)}" y="${n1(top + (i + 1) * ch + 2)}" width="${n1(cw - 2)}" height="${n1(ch - 4)}" rx="2"/>` : v === '' || (typeof v !== 'string' && v.text === '') ? '' : bar(i + 1, c, c === 0 ? 'ht-s' : 'ht-t'))).join('')).join('')
  );
}

function flow(b: FlowBody): string {
  const n = b.steps.length;
  const gap = 12;
  const back = b.loop !== undefined || (b.back?.length ?? 0) > 0;
  const bw = Math.min(54, (W - 24 - gap * (n - 1)) / n);
  const x0 = (W - bw * n - gap * (n - 1)) / 2;
  const bh = Math.min(34, bw * 0.8);
  const y = (H - bh) / 2 - (back ? 8 : 0);
  const mid = (i: number) => x0 + (i - 1) * (bw + gap) + bw / 2;
  const turns = [...(b.back ?? []), ...(b.loop !== undefined ? [{ from: n, to: 1 }] : [])];
  return (
    b.steps.map((s, i) => box(x0 + i * (bw + gap), y, bw, bh, s.tone) + (i < n - 1 ? line(x0 + i * (bw + gap) + bw, y + bh / 2, x0 + (i + 1) * (bw + gap) - 4, y + bh / 2) + head(x0 + (i + 1) * (bw + gap) - 1, y + bh / 2, 1, 0) : '')).join('') +
    turns.map((t, k) => `<path class="ht-l" d="M${n1(mid(t.from))} ${n1(y + bh)} v${14 + k * 6} H${n1(mid(t.to))} V${n1(y + bh + 5)}"/>${head(mid(t.to), y + bh + 1, 0, -1)}`).join('')
  );
}

function seq(b: SeqBody): string {
  const n = b.actors.length;
  const xs = b.actors.map((_, i) => (n === 1 ? W / 2 : 46 + ((W - 92) * i) / (n - 1)));
  const x = (id: string) => xs[Math.max(0, b.actors.findIndex((a) => a.id === id))];
  const msgs = b.messages.filter((m) => 'from' in m && m.from !== m.to).slice(0, 6);
  const step = 64 / (msgs.length + 1);
  return (
    xs.map((v) => line(v, 20, v, H - 4, { dashed: true })).join('') +
    b.actors.map((a, i) => box(xs[i] - 22, 4, 44, 16, a.tone)).join('') +
    msgs
      .map((m, i) => {
        if (!('from' in m)) return '';
        const [p, q] = [x(m.from), x(m.to)];
        const s = Math.sign(q - p);
        const y = 24 + step * (i + 0.8);
        return line(p, y, q - 5 * s, y, m) + head(q - s, y, s, 0, m.tone);
      })
      .join('')
  );
}

function graph(b: GraphBody): string {
  const rows = [...new Set(b.nodes.map((v) => v.row))].sort((a, z) => a - z);
  const cols = b.nodes.map((v) => v.col);
  const [c0, c1] = [Math.min(...cols), Math.max(...cols)];
  const gapY = rows.length > 1 ? Math.max(6, 14 - rows.length) : 0;
  const bh = Math.min(24, (H - 8 - gapY * (rows.length - 1)) / rows.length);
  const bw = Math.min(54, 200 / (c1 - c0 + 1) - 12);
  const pitch = Math.min(bw + 34, c1 > c0 ? (W - 24 - bw) / (c1 - c0) : 0);
  const step = rows.length > 1 ? Math.min((H - 8 - bh) / (rows.length - 1), bh + 22) : 0;
  const at = new Map(b.nodes.map((v) => [v.id, { x: W / 2 + (v.col - (c0 + c1) / 2) * pitch, y: H / 2 + (rows.indexOf(v.row) - (rows.length - 1) / 2) * step }] as const));
  return (
    b.edges
      .map((e) => {
        const p = at.get(e.from);
        const q = at.get(e.to);
        return p && q && e.from !== e.to ? line(p.x, p.y, q.x, q.y, e) : '';
      })
      .join('') + b.nodes.map((v) => ((p) => box(p.x - bw / 2, p.y - bh / 2, bw, bh, v.tone))(at.get(v.id)!)).join('')
  );
}

function range(b: RangeBody): string {
  if (b.stack) {
    const h = Math.min(16, 84 / b.stack.length);
    const y = (H - h * b.stack.length) / 2;
    return b.stack.map((v, i) => box(56, y + i * h, 44, h, v.tone, 0) + box(100, y + i * h, 84, h, undefined, 0)).join('');
  }
  if (b.strips) {
    const h = Math.min(26, 80 / b.strips.length - 6);
    const y = (H - (h + 8) * b.strips.length + 8) / 2;
    return b.strips.map((s, i) => s.cells.map((v, k) => box(24 + (192 / s.cells.length) * k, y + i * (h + 8), 192 / s.cells.length, h, v.tone, 0)).join('')).join('');
  }
  const ticks = (b.axis ?? []).map(String);
  const nums = ticks.map(Number);
  const [min, span] = [Math.min(...nums), Math.max(...nums) - Math.min(...nums) || 1];
  const cw = (W - 48) / ticks.length;
  const at = (v: string | number) => (b.linear ? 30 + ((Number(v) - min) / span) * (W - 60) : 24 + cw * (ticks.indexOf(String(v)) + 0.5));
  const half = b.linear ? 0 : cw / 2 - 1;
  const tracks = (b.tracks ?? []).slice(0, 3);
  const rows = tracks.reduce((a, t) => a + (t.bands?.length ? 1 : 0) + (t.points?.length ? 1 : 0), 0);
  const h = Math.min(22, 70 / Math.max(rows, 1));
  let y = (H - 8 - h * rows) / 2;
  let out = '';
  for (const t of tracks) {
    if (t.bands?.length) {
      out += t.bands.map((v) => ((x0, x1) => box(x0, y + 2, x1 - x0, h - 4, v.tone, 3))(v.from === undefined ? 20 : at(v.from) - half, v.to === undefined ? W - 20 : at(v.to) + half)).join('');
      y += h;
    }
    if (t.points?.length) {
      out += t.points.map((p) => dot(at(p.at), y + h / 2, p.tone ?? 'accent')).join('');
      y += h;
    }
  }
  return out + line(20, y + 5, W - 20, y + 5) + ticks.map((v) => line(at(v), y + 2, at(v), y + 8)).join('');
}

function layers(b: LayersBody): string {
  const n = b.layers.length;
  const grid = b.layers.map((l: Layer) => (l.inner?.length ? 2 : 1));
  const unit = Math.min(20, 86 / grid.reduce((a, z) => a + z, 0));
  let y = (H - unit * grid.reduce((a, z) => a + z, 0)) / 2;
  return b.layers
    .map((l, i) => {
      const pct = l.width ?? (b.shape ? 46 + (54 * i) / Math.max(n - 1, 1) : 100);
      const w = (140 * pct) / 100;
      const x = b.shape === 'stairs' ? W / 2 + 70 - w : W / 2 - w / 2;
      const h = unit * grid[i];
      const inner = l.inner?.slice(0, 5) ?? [];
      const iw = (w - 10) / Math.max(inner.length, 1);
      const s = box(x, y + 1, w, h - 2, l.tone, 3) + inner.map((v, k) => box(x + 5 + iw * k + 1, y + 1 + (h - 2) * 0.28, iw - 2, (h - 2) * 0.5, v.tone, 2)).join('');
      y += h;
      return s;
    })
    .join('');
}

function gantt(b: GanttBody): string {
  const from = b.from ?? 1;
  const cw = 184 / (b.to - from + 1);
  const h = Math.min(16, 88 / b.rows.length);
  const top = (H - h * b.rows.length) / 2;
  return b.rows
    .map((r, i) => {
      const y = top + i * h;
      return (
        line(28, y + h - 1, W - 28, y + h - 1) +
        (r.bars ?? []).map((v) => box(28 + (v.from - from) * cw + 0.5, y + 2, (v.to - v.from + 1) * cw - 1, h - 6, v.tone, 2)).join('') +
        (r.marks ?? []).map((m) => ((x, cy) => `<polygon class="ht-m" points="${n1(x)},${n1(cy - 4.5)} ${n1(x + 4.5)},${n1(cy)} ${n1(x)},${n1(cy + 4.5)} ${n1(x - 4.5)},${n1(cy)}"/>`)(28 + (m - from + 0.5) * cw, y + h / 2 - 1)).join('')
      );
    })
    .join('');
}

function bars(b: BarsBody): string {
  const max = b.max ?? Math.max(...b.items.map((v) => v.value), b.line?.value ?? 0, 1);
  const h = Math.min(16, 88 / b.items.length);
  const top = (H - h * b.items.length) / 2;
  return b.items.map((v, i) => box(48, top + i * h + 2, (v.value / max) * 144, h - 4, v.tone, 2)).join('') + line(48, top - 2, 48, H - top + 2) + (b.line ? line(48 + (b.line.value / max) * 144, top - 4, 48 + (b.line.value / max) * 144, H - top + 4, { dashed: true }) : '');
}

const DRAW = { table, flow, seq, graph, range, layers, gantt, bars } as unknown as Record<string, (b: unknown) => string>;

/** 図 1 枚の小さな絵 (小図が並ぶ図は 1 つ目) */
export const figureThumb = (fig: Figure): string => svg(DRAW[fig.kind](fig.panels?.[0] ?? fig));

/** 項目の図から、一覧に使う絵を選ぶ ("thumb": true の図。無ければ 1 枚目) */
export const topicThumb = (figures: readonly Figure[]): string | null => ((f) => (f ? figureThumb(f) : null))(figures.find((f) => f.thumb) ?? figures[0]);

/** 図のまだ無い項目の絵。分類 (lib/handbook.ts の HANDBOOK_GROUPS の id) ごと */
export const GROUP_THUMBS: Readonly<Record<string, string>> = {
  // 要求と応答
  main: svg(box(40, 26, 48, 44) + box(152, 26, 48, 44, 'accent') + line(92, 40, 143, 40) + head(148, 40, 1, 0) + line(97, 56, 148, 56, { dashed: true }) + head(92, 56, -1, 0)),
  // チェックの付いた表
  test: svg([0, 1, 2].map((i) => `${box(72, 14 + i * 25, 18, 18, i === 2 ? undefined : 'ok')}${i === 2 ? '' : `<path class="ht-l ht-l--thick" d="M76 ${23 + i * 25} l4 4 l7 -8"/>`}<rect class="ht-t" x="102" y="${20 + i * 25}" width="${[68, 54, 62][i]}" height="6" rx="3"/>`).join('')),
  // 錠
  security: svg(`<path class="ht-l ht-l--thick" d="M104 44 V32 a16 16 0 0 1 32 0 V44"/>${box(92, 44, 56, 38, 'accent', 6)}${dot(120, 60, undefined, 4)}<line class="ht-l ht-l--thick" x1="120" y1="62" x2="120" y2="71"/>`),
  // 部品をつなぐ
  spring: svg(line(84, 48, 120, 48) + line(120, 48, 156, 24) + line(120, 48, 156, 72) + box(48, 34, 44, 28) + box(104, 34, 36, 28, 'accent') + box(156, 12, 40, 26) + box(156, 58, 40, 26)),
  // 年表
  history: svg(line(32, 48, 202, 48) + head(208, 48, 1, 0) + [56, 100, 144, 182].map((x, i) => dot(x, 48, i === 3 ? 'accent' : undefined, 6) + `<rect class="ht-t" x="${x - 14}" y="${i % 2 ? 64 : 26}" width="28" height="6" rx="3"/>`).join('')),
  // 段の重なり
  architecture: svg(box(60, 10, 120, 20) + line(87, 30, 87, 38) + line(153, 30, 153, 38) + box(60, 38, 54, 20, 'accent') + box(126, 38, 54, 20, 'accent') + line(87, 58, 87, 66) + line(153, 58, 153, 66) + box(60, 66, 120, 20)),
  language: svg(line(66, 30, 48, 48) + line(48, 48, 66, 66) + line(174, 30, 192, 48) + line(192, 48, 174, 66) + box(80, 24, 50, 12) + box(94, 42, 66, 12, 'accent') + box(80, 60, 38, 12)),
  // 足の付いた部品
  computer: svg([0, 1, 2].map((i) => line(68, 32 + i * 16, 88, 32 + i * 16) + line(152, 32 + i * 16, 172, 32 + i * 16)).join('') + box(88, 18, 64, 60) + box(106, 34, 28, 28, 'accent')),
  // 上に欄のある窓
  browser: svg(box(64, 14, 112, 68, undefined, 5) + line(64, 32, 176, 32) + dot(74, 23, undefined, 3) + dot(84, 23, undefined, 3) + box(74, 42, 38, 30, 'accent') + `<rect class="ht-t" x="122" y="44" width="42" height="6" rx="3"/><rect class="ht-t" x="122" y="56" width="30" height="6" rx="3"/>`),
};
