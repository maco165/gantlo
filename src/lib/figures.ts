// ハンドブックの図。データ (src/content/handbook/figures/<項目id>.json) から、図の HTML を返す純粋な関数。
// 画面 (screens/Handbook.tsx) と書き出し (prerender/pages.ts) は、どちらも figureHtml だけを使う。一覧の小さな絵は figureThumb。
// 様式は docs/content-format.md、検査は lib/figureCheck.ts (scripts/check-content.mjs が呼ぶ。型を消すだけで動く書き方にする)。
// 入口の JS を重くしないよう、ハンドブックの画面の外 (lib/handbook.ts・content/handbook.ts など) からは読まない。
import { linesWidth, textWidth, wrapText } from './figureText.ts';

export type Tone = 'accent' | 'ok' | 'warn' | 'muted';
export type Cell = string | { text: string; tone?: Tone };
export type TableBody = { head: string[]; rows: Cell[][] };
export type FlowStep = { label: string; note?: string; tone?: Tone; tag?: string; next?: string; both?: boolean };
export type FlowBody = { steps: FlowStep[]; loop?: string; back?: { from: number; to: number; label?: string }[] };
export type SeqMessage = { from: string; to: string; label: string; dashed?: boolean; tone?: Tone };
export type SeqNote = { note: string; over?: string[]; tone?: Tone };
export type SeqBody = { actors: { id: string; label: string; tone?: Tone }[]; messages: (SeqMessage | SeqNote)[] };
export type GraphNode = { id: string; label: string; note?: string; row: number; col: number; tone?: Tone };
export type GraphEdge = { from: string; to: string; label?: string; tone?: Tone; thick?: boolean; dashed?: boolean; arrow?: 'none' | 'both' };
export type GraphBody = { nodes: GraphNode[]; edges: GraphEdge[] };
export type RangeTrack = { label?: string; bands?: { from?: string | number; to?: string | number; label: string; tone?: Tone }[]; points?: { at: string | number; label?: string; tone?: Tone }[] };
export type FieldCell = { label: string; text?: string; tone?: Tone };
export type RangeBody = { axis?: (string | number)[]; linear?: boolean; tracks?: RangeTrack[]; stack?: FieldCell[]; strips?: { label?: string; cells: FieldCell[] }[] };
export type Layer = { label: string; note?: string; tone?: Tone; width?: number; inner?: Layer[]; innerColumn?: boolean };
export type LayersBody = { layers: Layer[]; shape?: 'pyramid' | 'stairs'; arrows?: boolean };
export type GanttBody = { unit: string; from?: number; to: number; rows: { label: string; bars?: { from: number; to: number; label?: string; tone?: Tone }[]; marks?: number[] }[]; legend?: { key: string; text: string }[] };
export type BarsBody = { unit?: string; max?: number; items: { label: string; value: number; text?: string; tone?: Tone }[]; line?: { value: number; label: string } };

export type BodyOf = { table: TableBody; flow: FlowBody; seq: SeqBody; graph: GraphBody; range: RangeBody; layers: LayersBody; gantt: GanttBody; bars: BarsBody };
export type FigureKind = keyof BodyOf;
export type Figure = {
  section: number;
  kind: FigureKind;
  title: string;
  caption: string;
  alt: string;
  /** 一覧の小さな絵に使う図 (書かなければ 1 枚目) */
  thumb?: boolean;
  /** 見出し付きの小図。書いたときは、種類ごとの欄を小図の中に書く */
  panels?: ({ heading: string } & Record<string, unknown>)[];
} & Record<string, unknown>;

/** SVG の viewBox の幅。画面の幅 390 で、ほぼ等倍になる */
export const WIDTH = 360;
/** 図の字の大きさ (viewBox の単位)。390 幅の端末で 12px を割らない */
export const SIZE = 13;
const LH = 17;

/** 配置のときに見つけた困りごと (字が箱に収まらない・重なる)。検査だけが受け取る */
export type Report = (message: string) => void;
const silent: Report = () => {};

export const esc = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
const r1 = (n: number): number => Math.round(n * 10) / 10;
const toneClass = (base: string, tone?: Tone): string => (tone ? `${base} ${base}--${tone}` : base);
const clamp = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
const oneLine = (s: string): string => s.replace(/\n/g, '');
/** HTML の図の字。データの \n は改行にする */
const htmlText = (s: string): string => esc(s).replace(/\n/g, '<br>');

// ---------------------------------------------------------------- SVG の部品

type Rect = { x: number; y: number; w: number; h: number };
type Pt = { x: number; y: number };
const overlaps = (a: Rect, b: Rect, slack = 0): boolean => a.x + slack < b.x + b.w && b.x + slack < a.x + a.w && a.y + slack < b.y + b.h && b.y + slack < a.y + a.h;

/** SVG を組む紙。置いた字の見積もりの場所を覚え、はみ出しと重なりを report に知らせる */
class Canvas {
  private parts: string[] = [];
  private texts: (Rect & { s: string })[] = [];
  readonly report: Report;
  constructor(report: Report) {
    this.report = report;
  }
  add(s: string) {
    this.parts.push(s);
  }
  /** 字を置く。y は 1 行目の上端。高さを返す。anchor は x の意味 */
  text(x: number, y: number, lines: readonly string[], o: { anchor?: 'start' | 'middle' | 'end'; cls?: string; ground?: boolean } = {}): number {
    const anchor = o.anchor ?? 'middle';
    const w = linesWidth(lines, SIZE);
    const left = anchor === 'start' ? x : anchor === 'end' ? x - w : x - w / 2;
    const rect = { x: left, y, w, h: lines.length * LH, s: lines.join('') };
    if (rect.x < -1 || rect.x + w > WIDTH + 1) this.report(`「${rect.s}」が図の幅からはみ出します (短くするか \\n で割る)`);
    for (const t of this.texts) if (overlaps(t, rect, 1)) this.report(`「${t.s}」と「${rect.s}」が重なります`);
    this.texts.push(rect);
    // 地を敷く字は、後ろを通る線を隠す
    if (o.ground) this.add(`<rect class="hf-ground" x="${r1(left - 3)}" y="${r1(y - 1)}" width="${r1(w + 6)}" height="${rect.h + 2}"/>`);
    const spans = lines.map((l, i) => `<tspan x="${r1(x)}" y="${r1(y + i * LH + 13)}">${esc(l)}</tspan>`).join('');
    this.add(`<text class="hf-t${o.cls ? ` ${o.cls}` : ''}" text-anchor="${anchor}" font-size="${SIZE}">${spans}</text>`);
    return rect.h;
  }
  /** 幅 w に折り返す。収まらなければ知らせる */
  wrap(s: string, w: number, max: number, what: string): string[] {
    const lines = wrapText(s, w, SIZE);
    if (linesWidth(lines, SIZE) > w + 1) this.report(`${what}「${oneLine(s)}」が幅に収まりません (\\n で割るか短くする)`);
    if (lines.length > max) this.report(`${what}「${oneLine(s)}」が ${lines.length} 行になります (${max} 行まで。短くする)`);
    return lines;
  }
  /** 字の入った箱。label は太字、note は続けて細字 */
  box(r: Rect, label: readonly string[], note: readonly string[], tone?: Tone, radius = 8) {
    this.add(`<g class="hf-box${tone ? ` hf-box--${tone}` : ''}" data-box><rect x="${r1(r.x)}" y="${r1(r.y)}" width="${r1(r.w)}" height="${r1(r.h)}" rx="${radius}"/>`);
    const top = r.y + (r.h - (label.length + note.length) * LH) / 2;
    if (label.length) this.text(r.x + r.w / 2, top, label, { cls: 'hf-t--b' });
    if (note.length) this.text(r.x + r.w / 2, top + label.length * LH, note);
    this.add('</g>');
  }
  /** 矢じり。p が先、from から来る */
  head(p: Pt, from: Pt, cls: string) {
    const d = Math.hypot(p.x - from.x, p.y - from.y) || 1;
    const ux = (p.x - from.x) / d;
    const uy = (p.y - from.y) / d;
    const at = (b: number, s: number) => `${r1(p.x - ux * b - uy * s)},${r1(p.y - uy * b + ux * s)}`;
    this.add(`<polygon class="${cls.replace(/hf-l/g, 'hf-h')}" points="${r1(p.x)},${r1(p.y)} ${at(9, 4.5)} ${at(9, -4.5)}"/>`);
  }
  svg(h: number, label: string | null, cls = 'hf-svg'): string {
    return `<svg class="${cls}" viewBox="0 0 ${WIDTH} ${Math.ceil(h)}" ${label === null ? 'aria-hidden="true"' : `role="img" aria-label="${esc(label)}"`} focusable="false">${this.parts.join('')}</svg>`;
  }
  before(s: string, index: number) {
    this.parts.splice(index, 0, s);
  }
  get length() {
    return this.parts.length;
  }
}

const lineClass = (o: { tone?: Tone; dashed?: boolean; thick?: boolean }): string => `${toneClass('hf-l', o.tone)}${o.dashed ? ' hf-l--dash' : ''}${o.thick ? ' hf-l--thick' : ''}`;

// ---------------------------------------------------------------- seq

const isNote = (m: SeqMessage | SeqNote): m is SeqNote => 'note' in m;
const MARKS = '①②③④⑤⑥⑦⑧⑨⑩';

function drawSeq(b: SeqBody, c: Canvas): number {
  const n = b.actors.length;
  const margin = n <= 2 ? 76 : n === 3 ? 60 : 46;
  const xs = b.actors.map((_, i) => (n === 1 ? WIDTH / 2 : margin + ((WIDTH - margin * 2) * i) / (n - 1)));
  const aw = (margin - 2) * 2;
  const x = (id: string) => xs[Math.max(0, b.actors.findIndex((a) => a.id === id))];
  const heads = b.actors.map((a) => c.wrap(a.label, aw - 10, 3, '登場者'));
  const hh = Math.max(...heads.map((l) => l.length)) * LH + 14;
  b.actors.forEach((a, i) => c.box({ x: xs[i] - aw / 2, y: 1, w: aw, h: hh }, heads[i], [], a.tone));
  const lifelineAt = c.length;
  let y = hh + 16;
  let no = 0;
  for (const m of b.messages) {
    if (isNote(m)) {
      const over = m.over?.length ? m.over.map(x) : xs;
      const x0 = Math.max(1, Math.min(...over) - aw / 2);
      const x1 = Math.min(WIDTH - 1, Math.max(...over) + aw / 2);
      const lines = c.wrap(m.note, x1 - x0 - 16, 3, '注記');
      const h = lines.length * LH + 10;
      c.add(`<g class="hf-note${m.tone ? ` hf-note--${m.tone}` : ''}" data-box><rect x="${r1(x0)}" y="${r1(y - 4)}" width="${r1(x1 - x0)}" height="${h}" rx="6"/>`);
      c.text((x0 + x1) / 2, y + 1, lines);
      c.add('</g>');
      y += h + 10;
      continue;
    }
    const a = x(m.from);
    const z = x(m.to);
    const cls = lineClass(m);
    const label = `${MARKS[no++] ?? ''} ${m.label}`;
    if (a === z) {
      const right = a < WIDTH * 0.6;
      const tx = right ? a + 36 : a - 36;
      const lines = c.wrap(label, (right ? WIDTH - tx : tx) - 4, 3, 'やり取り');
      const h = Math.max(lines.length * LH, 26);
      const s = right ? 1 : -1;
      c.add(`<path class="${cls}" d="M${r1(a)} ${y} h${28 * s} v${h - 4} h${-20 * s}"/>`);
      c.head({ x: a + 2 * s, y: y + h - 4 }, { x: a + 28 * s, y: y + h - 4 }, cls);
      c.text(tx, y + (h - 4 - lines.length * LH) / 2, lines, { anchor: right ? 'start' : 'end', ground: true });
      y += h + 14;
      continue;
    }
    const lines = c.wrap(label, Math.max(Math.abs(z - a) - 12, 160), 3, 'やり取り');
    const w = linesWidth(lines, SIZE);
    const cx = clamp((a + z) / 2, w / 2 + 4, WIDTH - w / 2 - 4);
    const h = lines.length * LH;
    c.text(cx, y, lines, { ground: true });
    const ly = y + h + 6;
    const s = z > a ? 1 : -1;
    c.add(`<line class="${cls}" x1="${r1(a)}" y1="${ly}" x2="${r1(z - 8 * s)}" y2="${ly}"/>`);
    c.head({ x: z - s, y: ly }, { x: a, y: ly }, cls);
    y = ly + 14;
  }
  c.before(xs.map((v) => `<line class="hf-life" x1="${r1(v)}" y1="${hh + 1}" x2="${r1(v)}" y2="${y}"/>`).join(''), lifelineAt);
  return y + 2;
}

// ---------------------------------------------------------------- graph

const center = (r: Rect): Pt => ({ x: r.x + r.w / 2, y: r.y + r.h / 2 });

/** 箱の中の点 p から to へ向かう半直線が、箱の縁と交わる点 */
function edgePoint(r: Rect, p: Pt, to: Pt): Pt {
  const dx = to.x - p.x;
  const dy = to.y - p.y;
  const tx = dx > 0 ? (r.x + r.w - p.x) / dx : dx < 0 ? (r.x - p.x) / dx : Infinity;
  const ty = dy > 0 ? (r.y + r.h - p.y) / dy : dy < 0 ? (r.y - p.y) / dy : Infinity;
  const t = Math.min(tx, ty);
  return Number.isFinite(t) ? { x: p.x + dx * t, y: p.y + dy * t } : p;
}

/** 曲がった線 (2 次ベジエ。k が無ければまっすぐ) の上の点 */
const along = (p: Pt, q: Pt, k: Pt | null, t: number): Pt =>
  k ? { x: (1 - t) ** 2 * p.x + 2 * t * (1 - t) * k.x + t * t * q.x, y: (1 - t) ** 2 * p.y + 2 * t * (1 - t) * k.y + t * t * q.y } : { x: p.x + (q.x - p.x) * t, y: p.y + (q.y - p.y) * t };
const STEPS = Array.from({ length: 25 }, (_, i) => i / 24);
const hits = (r: Rect, p: Pt, q: Pt, k: Pt | null, pad: number): boolean =>
  STEPS.some((t) => {
    const a = along(p, q, k, t);
    return a.x > r.x - pad && a.x < r.x + r.w + pad && a.y > r.y - pad && a.y < r.y + r.h + pad;
  });

function layoutGraph(b: GraphBody, c: Canvas): { rects: Map<string, Rect>; labels: Map<string, { label: string[]; note: string[] }>; height: number } {
  const cols = Math.max(...b.nodes.map((n) => n.col));
  const rowNos = [...new Set(b.nodes.map((n) => n.row))].sort((a, z) => a - z);
  const at = new Map(b.nodes.map((n) => [n.id, n] as const));
  // 同じ行の線にラベルがあれば、箱の間を広く空ける
  const across = b.edges.filter((e) => e.from !== e.to && at.get(e.from)?.row === at.get(e.to)?.row);
  const gapNeed = Math.max(cols > 3 ? 14 : 22, ...across.map((e) => (e.label ? Math.min(linesWidth(wrapText(e.label, 84, SIZE), SIZE), 84) + 14 : 26)));
  const maxBox = cols <= 1 ? 250 : Math.min(170, (WIDTH - 4 - (cols - 1) * gapNeed) / cols);
  const natural = Math.max(...b.nodes.flatMap((n) => [n.label, n.note ?? ''].flatMap((s) => s.split('\n').map((l) => textWidth(l, SIZE))))) + 20;
  const bw = clamp(natural, Math.min(72, maxBox), maxBox);
  const pitch = cols <= 1 ? 0 : Math.min((WIDTH - 4 - bw) / (cols - 1), bw + 130);
  const left = (WIDTH - bw - pitch * (cols - 1)) / 2;
  const labels = new Map(b.nodes.map((n) => [n.id, { label: c.wrap(n.label, bw - 12, 3, '箱'), note: n.note ? c.wrap(n.note, bw - 10, 4, '箱の添え書き') : [] }] as const));
  const tall = Math.max(0, ...b.edges.filter((e) => e.label && at.get(e.from)?.row !== at.get(e.to)?.row).map((e) => wrapText(e.label!, 130, SIZE).length));
  const gap = tall ? 26 + tall * LH : 36;
  const rects = new Map<string, Rect>();
  // 1 行目の上に、横の線のラベルと、自分へ戻る線の丸みの分を空ける
  let y = b.edges.some((e) => e.from === e.to && at.get(e.from)?.row === rowNos[0]) ? 8 : 2;
  if (b.edges.some((e) => e.from !== e.to && at.get(e.from)?.row === rowNos[0] && at.get(e.to)?.row === rowNos[0] && e.label)) y = 12;
  for (const row of rowNos) {
    const inRow = b.nodes.filter((n) => n.row === row);
    const h = Math.max(...inRow.map((n) => (labels.get(n.id)!.label.length + labels.get(n.id)!.note.length) * LH + 16));
    for (const n of inRow) rects.set(n.id, { x: left + (n.col - 1) * pitch, y, w: bw, h });
    y += h + gap;
  }
  return { rects, labels, height: y - gap + 2 };
}

type Route = { e: GraphEdge; p: Pt; q: Pt; k: Pt | null; loop?: string };

/** 線の道。まっすぐがほかの箱に当たるなら曲げ、行き来の 2 本は横にずらす */
function routeEdge(e: GraphEdge, b: GraphBody, rects: Map<string, Rect>, c: Canvas): Route {
  const A = rects.get(e.from)!;
  const B = rects.get(e.to)!;
  const a = center(A);
  const z = center(B);
  const others = b.nodes.filter((n) => n.id !== e.from && n.id !== e.to).map((n) => rects.get(n.id)!);
  const d = Math.hypot(z.x - a.x, z.y - a.y) || 1;
  const nx = -(z.y - a.y) / d;
  const ny = (z.x - a.x) / d;
  const pair = b.edges.some((o) => o !== e && o.from === e.to && o.to === e.from);
  const s = pair ? 9 : 0;
  const shift = (p: Pt): Pt => ({ x: p.x + nx * s, y: p.y + ny * s });
  const p = edgePoint(A, shift(a), shift(z));
  const q = edgePoint(B, shift(z), shift(a));
  if (!others.some((r) => hits(r, p, q, null, 3))) return { e, p, q, k: null };
  for (const bend of [40, -40, 70, -70, 100, -100, 140, -140, 190, -190, 240, -240]) {
    const k = { x: (a.x + z.x) / 2 + nx * bend, y: (a.y + z.y) / 2 + ny * bend };
    const p2 = edgePoint(A, a, k);
    const q2 = edgePoint(B, z, k);
    if (STEPS.some((t) => ((v) => v.x < 2 || v.x > WIDTH - 2 || v.y < 2)(along(p2, q2, k, t)))) continue;
    if (!others.some((r) => hits(r, p2, q2, k, 3))) return { e, p: p2, q: q2, k };
  }
  c.report(`線 ${e.from} → ${e.to} がほかの箱を横切ります (row/col を変える)`);
  return { e, p, q, k: null };
}

function drawGraph(b: GraphBody, c: Canvas): number {
  const { rects, labels, height } = layoutGraph(b, c);
  const boxes = [...rects.values()];
  const routes: Route[] = [];
  const placed: Rect[] = [];
  let bottom = height;
  const label = (cands: Pt[], lines: string[], e: GraphEdge) => {
    const w = linesWidth(lines, SIZE) + 6;
    const h = lines.length * LH + 2;
    let best: { r: Rect; cost: number } | null = null;
    cands.forEach((at, i) => {
      const r = { x: at.x - w / 2, y: at.y - h / 2, w, h };
      if (r.x < 0 || r.x + w > WIDTH || r.y < 0 || boxes.some((v) => overlaps(v, r)) || placed.some((v) => overlaps(v, r))) return;
      const cost = i + routes.filter((o) => o.e !== e && hits(r, o.p, o.q, o.k, 0)).length * 12;
      if (!best || cost < best.cost) best = { r, cost };
    });
    const found = best as { r: Rect; cost: number } | null;
    if (!found) c.report(`線 ${e.from} → ${e.to} のラベル「${oneLine(e.label!)}」を置く所がありません (短くするか row/col を変える)`);
    const r = found?.r ?? { x: cands[0].x - w / 2, y: cands[0].y - h / 2, w, h };
    placed.push(r);
    bottom = Math.max(bottom, r.y + h + 2);
    return r;
  };
  const drawLabel = (r: Rect, lines: string[]) => {
    c.text(r.x + r.w / 2, r.y + 1, lines, { ground: true });
  };
  for (const e of b.edges) if (e.from !== e.to) routes.push(routeEdge(e, b, rects, c));
  // 下へ曲がる線も、図の高さに入れる
  for (const { p, q, k } of routes) bottom = Math.max(bottom, ...STEPS.map((t) => along(p, q, k, t).y + 3));
  const pending: [Rect, string[]][] = [];
  for (const { e, p, q, k } of routes) {
    const cls = lineClass(e);
    c.add(`<path class="${cls}" d="M${r1(p.x)} ${r1(p.y)} ${k ? `Q${r1(k.x)} ${r1(k.y)} ` : 'L'}${r1(q.x)} ${r1(q.y)}"/>`);
    if (e.arrow !== 'none') c.head(q, k ?? p, cls);
    if (e.arrow === 'both') c.head(p, k ?? q, cls);
    if (!e.label) continue;
    const dx = Math.abs(q.x - p.x);
    const dy = Math.abs(q.y - p.y);
    const flat = dy < 12;
    const lines = c.wrap(e.label, flat ? Math.max(dx - 10, 60) : 130, 3, '線のラベル');
    const w = linesWidth(lines, SIZE) + 6;
    const h = lines.length * LH + 2;
    const pair = b.edges.some((o) => o.from === e.to && o.to === e.from);
    const d = Math.hypot(q.x - p.x, q.y - p.y) || 1;
    const nx = -(q.y - p.y) / d;
    const ny = (q.x - p.x) / d;
    const side = Math.abs(nx) * (w / 2) + Math.abs(ny) * (h / 2) + 4;
    // 縦の線は横に、横の線は上に、斜めは線の上に置くと読みやすい。行き来の 2 本は外側に置く
    const order = pair ? [side, 0, -side] : flat ? [-Math.sign(ny) * side, Math.sign(ny) * side, 0] : dx < 12 ? [Math.sign(nx || 1) * side, -Math.sign(nx || 1) * side, 0] : [0, side, -side];
    const cands = order.flatMap((o) => [0.5, 0.42, 0.58, 0.34, 0.66, 0.25, 0.75].map((t) => ((v) => ({ x: v.x + nx * o, y: v.y + ny * o }))(along(p, q, k, t))));
    pending.push([label(cands, lines, e), lines]);
  }
  for (const e of b.edges.filter((v) => v.from === v.to)) {
    const r = rects.get(e.from)!;
    const right = r.x + r.w + 30 <= WIDTH && !boxes.some((v) => v !== r && overlaps(v, { x: r.x + r.w, y: r.y, w: 30, h: r.h }));
    const s = right ? 1 : -1;
    const x0 = right ? r.x + r.w : r.x;
    const y0 = r.y + r.h / 2;
    const cls = lineClass(e);
    bottom = Math.max(bottom, y0 + 22);
    if (x0 + 26 * s < 0 || boxes.some((v) => v !== r && overlaps(v, { x: right ? x0 : x0 - 30, y: r.y, w: 30, h: r.h }))) c.report(`線 ${e.from} → ${e.from} (自分へ戻る線) を描く所がありません (col を変える)`);
    c.add(`<path class="${cls}" d="M${r1(x0)} ${r1(y0 - 11)} C${r1(x0 + 32 * s)} ${r1(y0 - 24)} ${r1(x0 + 32 * s)} ${r1(y0 + 24)} ${r1(x0)} ${r1(y0 + 11)}"/>`);
    c.head({ x: x0, y: y0 + 11 }, { x: x0 + 20 * s, y: y0 + 19 }, cls);
    if (!e.label) continue;
    const room = right ? WIDTH - x0 - 32 : x0 - 32;
    const lines = c.wrap(e.label, Math.max(room, 70), 3, '線のラベル');
    const w = linesWidth(lines, SIZE) + 6;
    const h = lines.length * LH + 2;
    const side = x0 + (28 + w / 2) * s;
    pending.push([label([{ x: side, y: y0 }, { x: clamp(x0 + 10 * s, w / 2, WIDTH - w / 2), y: r.y + r.h + h / 2 + 4 }, { x: clamp(x0 + 10 * s, w / 2, WIDTH - w / 2), y: r.y - h / 2 - 4 }], lines, e), lines]);
  }
  for (const [r, lines] of pending) drawLabel(r, lines);
  for (const n of b.nodes) c.box(rects.get(n.id)!, labels.get(n.id)!.label, labels.get(n.id)!.note, n.tone);
  return bottom;
}

// ---------------------------------------------------------------- range

/** 目盛りの位置。等幅は 1 つの値が 1 マス、linear は数の大きさのとおり */
function axisScale(b: RangeBody): { at: (v: string | number) => number; lo: (v: string | number) => number; hi: (v: string | number) => number } {
  const ticks = (b.axis ?? []).map(String);
  if (b.linear) {
    const nums = ticks.map(Number);
    const min = Math.min(...nums);
    const span = Math.max(...nums) - min || 1;
    const at = (v: string | number) => 18 + ((Number(v) - min) / span) * (WIDTH - 36);
    return { at, lo: at, hi: at };
  }
  const cw = (WIDTH - 8) / ticks.length;
  const at = (v: string | number) => 4 + cw * (ticks.indexOf(String(v)) + 0.5);
  return { at, lo: (v) => at(v) - cw / 2 + 1, hi: (v) => at(v) + cw / 2 - 1 };
}

function drawAxis(b: RangeBody, c: Canvas): number {
  const { at, lo, hi } = axisScale(b);
  const guideAt = c.length;
  const guides: string[] = [];
  let y = 0;
  const marks: { x: number; y: number }[] = [];
  for (const t of b.tracks ?? []) {
    if (t.label) y += c.text(2, y, c.wrap(t.label, WIDTH - 4, 2, '段の名前'), { anchor: 'start', cls: 'hf-t--b', ground: true }) + 6;
    if (t.bands?.length) {
      const rows = t.bands.map((v) => {
        const x0 = v.from === undefined ? 1 : lo(v.from);
        const x1 = v.to === undefined ? WIDTH - 1 : hi(v.to);
        return { v, x0, x1, lines: c.wrap(v.label, x1 - x0 - 8, 3, '区間') };
      });
      const h = Math.max(...rows.map((r) => r.lines.length)) * LH + 12;
      for (const { v, x0, x1, lines } of rows) {
        // 端の決まっていない側は、とがらせる
        const l = v.from === undefined;
        const r = v.to === undefined;
        const pts = [l ? `${x0},${y + h / 2} ${x0 + 8},${y}` : `${r1(x0)},${y}`, r ? `${x1 - 8},${y} ${x1},${y + h / 2} ${x1 - 8},${y + h}` : `${r1(x1)},${y} ${r1(x1)},${y + h}`, l ? `${x0 + 8},${y + h}` : `${r1(x0)},${y + h}`];
        c.add(`<g class="hf-box${v.tone ? ` hf-box--${v.tone}` : ''}" data-box><polygon points="${pts.join(' ')}"/>`);
        c.text((x0 + x1) / 2, y + (h - lines.length * LH) / 2, lines, { cls: 'hf-t--b' });
        c.add('</g>');
      }
      y += h + 8;
    }
    if (t.points?.length) {
      const py = y + 9;
      const levels: number[][][] = [];
      let low = 0;
      const items = [...t.points].sort((a, z) => at(a.at) - at(z.at));
      items.forEach((p, i) => {
        if (i > 0 && at(p.at) - at(items[i - 1].at) < 16) c.report(`点 ${items[i - 1].at} と ${p.at} が近すぎて重なります (点を減らすか、linear をやめる)`);
      });
      for (const p of items) {
        const x = at(p.at);
        marks.push({ x, y: py });
        c.add(`<circle class="${toneClass('hf-dot', p.tone ?? 'accent')}" cx="${r1(x)}" cy="${py}" r="7"/>`);
        if (!p.label) continue;
        const lines = c.wrap(p.label, 110, 3, '点');
        const w = linesWidth(lines, SIZE);
        const cx = clamp(x, w / 2 + 2, WIDTH - w / 2 - 2);
        let lv = 0;
        while (levels[lv]?.some(([a, z]) => cx - w / 2 < z + 6 && cx + w / 2 > a - 6)) lv++;
        (levels[lv] ??= []).push([cx - w / 2, cx + w / 2]);
        const ty = py + 11 + lv * (LH + 3);
        if (lv > 0) guides.push(`<line class="hf-guide" x1="${r1(x)}" y1="${py}" x2="${r1(x)}" y2="${ty}"/>`);
        c.text(cx, ty, lines, { ground: true });
        low = Math.max(low, ty + lines.length * LH);
      }
      y = Math.max(py + 14, low + 8);
    }
    y += 8;
  }
  // 目盛り。値の幅が足りないときは、段を分けて置く
  const ay = y + 2;
  for (const m of marks) guides.push(`<line class="hf-guide" x1="${r1(m.x)}" y1="${m.y}" x2="${r1(m.x)}" y2="${ay}"/>`);
  c.add(`<line class="hf-l" x1="2" y1="${ay}" x2="${WIDTH - 2}" y2="${ay}"/>`);
  const ends: number[] = [];
  let low = ay;
  for (const tick of (b.axis ?? []).map(String)) {
    const x = at(tick);
    c.add(`<line class="hf-l" x1="${r1(x)}" y1="${ay - 4}" x2="${r1(x)}" y2="${ay + 4}"/>`);
    const w = textWidth(tick, SIZE);
    const cx = clamp(x, w / 2 + 1, WIDTH - w / 2 - 1);
    let lv = 0;
    while (ends[lv] !== undefined && ends[lv] + 4 > cx - w / 2) lv++;
    ends[lv] = cx + w / 2;
    const ty = ay + 7 + lv * LH;
    c.text(cx, ty, [tick]);
    low = Math.max(low, ty + LH);
  }
  c.before(guides.join(''), guideAt);
  return low + 4;
}

function drawStack(cells: FieldCell[], c: Canvas): number {
  const lw = clamp(Math.max(...cells.map((v) => linesWidth(v.label.split('\n'), SIZE))) + 18, 70, 136);
  let y = 1;
  for (const v of cells) {
    const only = v.text === undefined;
    const label = c.wrap(v.label, (only ? WIDTH : lw) - 14, 3, '欄');
    const text = only ? [] : c.wrap(v.text!, WIDTH - lw - 18, 4, '欄の説明');
    const h = Math.max(label.length, text.length) * LH + 16;
    c.box({ x: 1, y, w: only ? WIDTH - 2 : lw, h }, label, [], v.tone, 0);
    if (!only) {
      c.add(`<g class="hf-box hf-box--plain" data-box><rect x="${r1(lw + 1)}" y="${y}" width="${r1(WIDTH - lw - 2)}" height="${h}"/>`);
      c.text(lw + 11, y + (h - text.length * LH) / 2, text, { anchor: 'start' });
      c.add('</g>');
    }
    y += h;
  }
  return y + 1;
}

/** 欄の幅。どの帯も同じ数なら等幅、そうでなければ字の長さに合わせて分ける */
function stripWidths(strips: { cells: FieldCell[] }[], i: number): number[] {
  const cells = strips[i].cells;
  const total = WIDTH - 2;
  if (strips.length > 1 && strips.every((s) => s.cells.length === cells.length)) return cells.map(() => total / cells.length);
  const want = cells.map((v) => Math.max(linesWidth(v.label.split('\n'), SIZE), linesWidth((v.text ?? '').split('\n'), SIZE)) + 14);
  const sum = want.reduce((a, z) => a + z, 0);
  if (sum <= total) return want.map((w) => w + (total - sum) / want.length);
  // 足りないときは、短い欄から順に望みの幅を与え、残りを長い欄で分ける
  const out = want.slice();
  let rest = total;
  const order = want.map((_, k) => k).sort((a, z) => want[a] - want[z]);
  order.forEach((k, j) => {
    out[k] = Math.min(want[k], rest / (order.length - j));
    rest -= out[k];
  });
  return out;
}

function drawStrips(strips: { label?: string; cells: FieldCell[] }[], c: Canvas): number {
  let y = 1;
  strips.forEach((s, i) => {
    if (s.label) y += c.text(2, y, c.wrap(s.label, WIDTH - 4, 2, '帯の名前'), { anchor: 'start', cls: 'hf-t--b' }) + 5;
    const ws = stripWidths(strips, i);
    const cells = s.cells.map((v, k) => ({ v, label: c.wrap(v.label, ws[k] - 6, 4, '欄'), text: v.text ? c.wrap(v.text, ws[k] - 6, 4, '欄の説明') : [] }));
    const h = Math.max(...cells.map((v) => v.label.length + v.text.length)) * LH + 16;
    let x = 1;
    cells.forEach(({ v, label, text }, k) => {
      c.box({ x, y, w: ws[k], h }, label, text, v.tone, 0);
      x += ws[k];
    });
    y += h + 12;
  });
  return y - 10;
}

const drawRange = (b: RangeBody, c: Canvas): number => (b.stack ? drawStack(b.stack, c) : b.strips ? drawStrips(b.strips, c) : drawAxis(b, c));

// ---------------------------------------------------------------- gantt

function drawGantt(b: GanttBody, c: Canvas): number {
  const from = b.from ?? 1;
  const n = b.to - from + 1;
  const cw = (WIDTH - 8) / n;
  const x = (v: number) => 4 + (v - from) * cw;
  const every = cw >= 22 ? (n > 10 ? 2 : 1) : 5;
  c.text(WIDTH - 2, 0, [`1 マス = 1 ${b.unit}`], { anchor: 'end' });
  let y = LH + 4;
  for (let i = 0; i < n; i++) if (i % every === 0) c.text(x(from + i) + cw / 2, y, [String(from + i)]);
  y += LH + 2;
  const top = y;
  const gridAt = c.length;
  for (const r of b.rows) {
    y += 8;
    y += c.text(4, y, c.wrap(r.label, WIDTH - 8, 2, '行の名前'), { anchor: 'start', cls: 'hf-t--b' }) + 3;
    c.add(`<rect class="hf-rail" x="4" y="${y}" width="${WIDTH - 8}" height="26"/>`);
    for (const v of r.bars ?? []) {
      const w = (v.to - v.from + 1) * cw;
      const lines = v.label ? c.wrap(v.label, w - 1, 1, '棒の中の字') : [];
      c.box({ x: x(v.from) + 1, y: y + 1, w: w - 2, h: 24 }, lines, [], v.tone, 3);
    }
    for (const m of r.marks ?? []) {
      const cx = r1(x(m) + cw / 2);
      const cy = y + 13;
      const d = Math.min(9, cw / 2);
      c.add(`<polygon class="hf-mark" points="${cx},${cy - 9} ${r1(cx + d)},${cy} ${cx},${cy + 9} ${r1(cx - d)},${cy}"/>`);
    }
    y += 30;
  }
  const grid: string[] = [];
  for (let i = 0; i <= n; i++) if (i % every === 0 || i === n) grid.push(`<line class="hf-grid" x1="${r1(x(from + i))}" y1="${top}" x2="${r1(x(from + i))}" y2="${y}"/>`);
  c.before(grid.join(''), gridAt);
  return y + 2;
}

const legendHtml = (items: { key: string; text: string }[]): string => `<ul class="hf-legend">${items.map((v) => `<li><b>${esc(v.key)}</b> ${esc(v.text)}</li>`).join('')}</ul>`;

// ---------------------------------------------------------------- bars

const numberText = (n: number): string => String(n).replace(/\B(?<!\.\d*)(?=(\d{3})+(?!\d))/g, ',');

function drawBars(b: BarsBody, c: Canvas): number {
  const labels = b.items.map((v) => c.wrap(v.label, 110, 3, '棒の名前'));
  const texts = b.items.map((v) => v.text ?? `${numberText(v.value)}${b.unit ?? ''}`);
  const lw = Math.max(...labels.map((l) => linesWidth(l, SIZE)));
  const vw = Math.max(...texts.map((t) => textWidth(t, SIZE)));
  const x0 = lw + 10;
  const room = WIDTH - x0 - vw - 10;
  if (room < 80) c.report('棒の名前か値が長く、棒を描く幅が足りません (短くする)');
  const max = b.max ?? Math.max(...b.items.map((v) => v.value), b.line?.value ?? 0);
  const scale = (v: number) => (max > 0 ? (v / max) * room : 0);
  let y = 2;
  if (b.line) {
    const lx = x0 + scale(b.line.value);
    const lines = c.wrap(b.line.label, WIDTH - 8, 2, '線の名前');
    const w = linesWidth(lines, SIZE);
    y += c.text(clamp(lx, w / 2 + 2, WIDTH - w / 2 - 2), y, lines) + 4;
  }
  const top = y;
  b.items.forEach((v, i) => {
    const h = Math.max(labels[i].length * LH, 24);
    c.text(lw + 2, y + (h - labels[i].length * LH) / 2, labels[i], { anchor: 'end' });
    c.add(`<rect class="${toneClass('hf-bar', v.tone)}" x="${r1(x0)}" y="${y + h / 2 - 11}" width="${r1(Math.max(scale(v.value), 1))}" height="22" rx="3"/>`);
    c.text(x0 + scale(v.value) + 7, y + (h - LH) / 2, [texts[i]], { anchor: 'start', cls: 'hf-t--b', ground: true });
    y += h + 10;
  });
  c.add(`<line class="hf-l" x1="${r1(x0)}" y1="${top - 2}" x2="${r1(x0)}" y2="${y - 6}"/>`);
  if (b.line) c.before(`<line class="hf-l hf-l--dash" x1="${r1(x0 + scale(b.line.value))}" y1="${top - 4}" x2="${r1(x0 + scale(b.line.value))}" y2="${y - 6}"/>`, 0);
  return y - 4;
}

// ---------------------------------------------------------------- table・flow・layers (HTML)

const cellText = (v: Cell): string => (typeof v === 'string' ? v : v.text);
const cellTone = (v: Cell): Tone | undefined => (typeof v === 'string' ? undefined : v.tone);

/** 表。alt は、読み上げだけに出す表の説明 (caption) にする */
function tableHtml(b: TableBody, alt: string | null): string {
  // 列を等しく分けた幅に入る短い字は折り返さない (どの列もこの幅までなら、表は図の幅に収まる)
  const room = 336 / b.head.length - 14;
  const cell = (v: Cell, i: number) => {
    const short = linesWidth(cellText(v).split('\n'), 14.5) <= room;
    const names = [...(short ? ['hf-cell--short'] : []), ...(cellTone(v) ? [`hf-cell--${cellTone(v)}`] : [])];
    const cls = names.length ? ` class="${names.join(' ')}"` : '';
    return i === 0 ? `<th scope="row"${cls}>${htmlText(cellText(v))}</th>` : `<td${cls}>${htmlText(cellText(v))}</td>`;
  };
  const corner = (h: string) => (h === '' ? '<td></td>' : `<th scope="col">${htmlText(h)}</th>`);
  return `<table class="hf-table hf-table--${b.head.length}">${alt === null ? '' : `<caption class="visually-hidden">${esc(alt)}</caption>`}<thead><tr>${b.head.map(corner).join('')}</tr></thead><tbody>${b.rows.map((r) => `<tr>${r.map(cell).join('')}</tr>`).join('')}</tbody></table>`;
}

const ARROW_DOWN = '<svg class="hf-ico" viewBox="0 0 12 22" aria-hidden="true" focusable="false"><path d="M6 1v18M1.5 14.5 6 20l4.5-5.5"/></svg>';
const ARROW_BOTH = '<svg class="hf-ico" viewBox="0 0 12 22" aria-hidden="true" focusable="false"><path d="M6 2v18M1.5 7.5 6 2l4.5 5.5M1.5 14.5 6 20l4.5-5.5"/></svg>';

function flowHtml(b: FlowBody): string {
  const n = b.steps.length;
  const tags = b.steps.some((s) => s.tag !== undefined);
  const main = tags ? 2 : 1;
  const row = (i: number) => i * 2 - 1;
  const backs = [...(b.back ?? []), ...(b.loop !== undefined ? [{ from: n, to: 1, label: b.loop }] : [])];
  // 短い戻りを内側の通り道に置き、重なるものは外側へ
  const lanes: { from: number; to: number }[][] = [];
  const placed = [...backs]
    .sort((a, z) => a.from - a.to - (z.from - z.to))
    .map((v) => {
      let lane = 0;
      while (lanes[lane]?.some((o) => o.to <= v.from && v.to <= o.from)) lane++;
      (lanes[lane] ??= []).push(v);
      return { v, lane };
    });
  const cols = `${tags ? 'auto ' : ''}minmax(0, 1fr)${' 2.5rem'.repeat(lanes.length)}`;
  const out: string[] = [];
  b.steps.forEach((s, k) => {
    const i = k + 1;
    if (s.tag !== undefined) out.push(`<span class="hf-tag" style="grid-area:${row(i)}/1">${esc(s.tag)}</span>`);
    out.push(`<div class="${toneClass('hf-step', s.tone)}" style="grid-area:${row(i)}/${main}"><b>${htmlText(s.label)}</b>${s.note ? `<span>${htmlText(s.note)}</span>` : ''}</div>`);
    if (i < n) out.push(`<div class="hf-arrow" style="grid-area:${row(i) + 1}/${main}">${s.both ? ARROW_BOTH : ARROW_DOWN}${s.next ? `<span>${htmlText(s.next)}</span>` : ''}</div>`);
  });
  for (const { v, lane } of placed) {
    const col = `${main + 1}/${main + 2 + lane}`;
    out.push(`<span class="hf-back hf-back--to" style="grid-row:${row(v.to)};grid-column:${col}"></span>`);
    out.push(`<span class="hf-back hf-back--from" style="grid-row:${row(v.from)};grid-column:${col}"></span>`);
    out.push(`<span class="hf-back hf-back--mid" style="grid-row:${row(v.to) + 1}/${row(v.from)};grid-column:${col}">${v.label ? `<span>${htmlText(v.label)}</span>` : ''}</span>`);
  }
  return `<div class="hf-flow" style="grid-template-columns:${cols}">${out.join('')}</div>`;
}

function layerHtml(l: Layer, width: number | null, align: string): string {
  const inner = l.inner?.length ? `<div class="hf-inner${l.innerColumn ? ' hf-inner--col' : ''}">${l.inner.map((v) => layerHtml(v, null, '')).join('')}</div>` : '';
  const style = width === null ? '' : ` style="width:${width}%${align}"`;
  return `<div class="${toneClass('hf-layer', l.tone)}"${style}><b>${htmlText(l.label)}</b>${l.note ? `<span>${htmlText(l.note)}</span>` : ''}${inner}</div>`;
}

/** 層の幅 (%)。ピラミッドと階段は、下へ行くほど広い */
export const layerWidth = (b: LayersBody, i: number): number | null =>
  b.layers[i].width ?? (b.shape && b.layers.length > 1 ? Math.round((b.shape === 'pyramid' ? 46 : 52) + ((b.shape === 'pyramid' ? 54 : 48) * i) / (b.layers.length - 1)) : null);

function layersHtml(b: LayersBody): string {
  const align = b.shape === 'stairs' ? ';margin-left:auto' : ';margin-inline:auto';
  return `<div class="hf-layers">${b.layers.map((l, i) => layerHtml(l, layerWidth(b, i), align)).join(b.arrows ? `<div class="hf-arrow">${ARROW_DOWN}</div>` : '')}</div>`;
}

// ---------------------------------------------------------------- 図 1 枚

const DRAW = { seq: drawSeq, graph: drawGraph, range: drawRange, gantt: drawGantt, bars: drawBars } as unknown as Record<string, (b: unknown, c: Canvas) => number>;

/** 種類ごとの中身 1 つ。alt が null なら、包む側が読み上げの名前を持つ */
function bodyHtml(kind: FigureKind, body: unknown, alt: string | null, report: Report): string {
  if (kind === 'table') return tableHtml(body as TableBody, alt);
  if (kind === 'flow' || kind === 'layers') {
    const html = kind === 'flow' ? flowHtml(body as FlowBody) : layersHtml(body as LayersBody);
    return alt === null ? html : `<div role="img" aria-label="${esc(alt)}">${html}</div>`;
  }
  const c = new Canvas(report);
  const h = DRAW[kind](body, c);
  const legend = kind === 'gantt' ? (body as GanttBody).legend : undefined;
  return c.svg(h, alt) + (legend?.length ? legendHtml(legend) : '');
}

/** 図の HTML。uid はページの中で重ならない id のもと */
export function figureHtml(fig: Figure, uid: string, report: Report = silent): string {
  const { panels } = fig;
  let inner: string;
  if (!panels) inner = bodyHtml(fig.kind, fig, fig.alt, report);
  else if (fig.kind === 'table') inner = panels.map((p, i) => `<p class="hf-panel">${esc(p.heading)}</p>${bodyHtml('table', p, i === 0 ? fig.alt : null, report)}`).join('');
  // 小図が並ぶときは、全部をまとめて 1 つの絵として読み上げる
  else inner = `<div role="img" aria-label="${esc(fig.alt)}">${panels.map((p) => `<p class="hf-panel">${esc(p.heading)}</p>${bodyHtml(fig.kind, p, null, report)}`).join('')}</div>`;
  const id = `${uid}-t`;
  return `<figure class="hb-fig hb-fig--${fig.kind}" aria-labelledby="${esc(id)}"><figcaption class="hb-fig__title" id="${esc(id)}">${esc(fig.title)}</figcaption><div class="hb-fig__body">${inner}</div><p class="hb-fig__caption">${esc(fig.caption)}</p></figure>`;
}

/** 節の図 (画面と書き出しが同じ順・同じ uid で使う) */
export const sectionFigures = (figures: readonly Figure[], section: number): { fig: Figure; uid: string }[] => figures.filter((f) => f.section === section).map((fig, i) => ({ fig, uid: `fig-s${section}-${i + 1}` }));
