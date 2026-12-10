// ハンドブックの図のデータの検査。scripts/check-content.mjs (npm run check:content) が呼ぶ (scripts/ts-loader.mjs)。画面からは読まない。
// 欄と数と行き先を見たあと、本物の配置 (lib/figures.ts) を走らせ、字が箱に収まるか・重ならないかを幅の見積もりで見る。
import { figureHtml, layerWidth, type Figure, type FigureKind, type LayersBody } from './figures.ts';
import { linesWidth, textWidth, wrapText } from './figureText.ts';

type Obj = Record<string, any>;

export const KINDS: readonly FigureKind[] = ['table', 'flow', 'seq', 'graph', 'range', 'layers', 'gantt', 'bars'];
export const TONES = ['accent', 'ok', 'warn', 'muted'];

/** 要素の数の上限 (390 幅で読める数) */
export const MAX = { panels: 3, rows: 12, cols: 5, steps: 8, backs: 3, actors: 4, messages: 8, notes: 2, nodes: 9, edges: 20, edgeLabels: 9, graphRows: 6, graphCols: 4, axis: 16, tracks: 4, bands: 5, points: 9, stack: 6, strips: 4, cells: 8, layers: 6, inner: 5, ganttRows: 6, ganttCells: 26, legend: 10, bars: 8 } as const;

const COMMON = ['section', 'kind', 'title', 'caption', 'alt', 'thumb', 'panels'];
const FIELDS: Record<FigureKind, string[]> = {
  table: ['head', 'rows'],
  flow: ['steps', 'loop', 'back'],
  seq: ['actors', 'messages'],
  graph: ['nodes', 'edges'],
  range: ['axis', 'linear', 'tracks', 'stack', 'strips'],
  layers: ['layers', 'shape', 'arrows'],
  gantt: ['unit', 'from', 'to', 'rows', 'legend'],
  bars: ['unit', 'max', 'items', 'line'],
};

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText = (v: unknown): v is string => typeof v === 'string' && v.trim() !== '';
const isNum = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v);
const isInt = (v: unknown): v is number => Number.isInteger(v);

/** 検査の道具。1 つの図 (か小図) の困りごとを集める */
class Checker {
  readonly out: string[] = [];
  ng(m: string) {
    this.out.push(m.replace(/ {2,}/g, ' '));
  }
  only(o: Obj, allowed: string[], where: string) {
    for (const k of Object.keys(o)) if (!allowed.includes(k)) this.ng(`${where}に知らない欄 ${k} があります`);
  }
  text(v: unknown, where: string): v is string {
    if (isText(v)) return true;
    this.ng(`${where}がありません (空でない文字列)`);
    return false;
  }
  maybeText(v: unknown, where: string) {
    if (v !== undefined && !isText(v)) this.ng(`${where}は空でない文字列にします`);
  }
  flag(v: unknown, where: string) {
    if (v !== undefined && typeof v !== 'boolean') this.ng(`${where}は true か false にします`);
  }
  tone(v: unknown, where: string) {
    if (v !== undefined && !TONES.includes(v as string)) this.ng(`${where}の tone (${String(v)}) は ${TONES.join('・')} のどれかにします`);
  }
  /** lo〜hi 個のオブジェクトの配列。違えば空を返す */
  list(v: unknown, where: string, lo: number, hi: number, allowed?: string[]): Obj[] {
    if (!Array.isArray(v) || v.length < lo || v.length > hi) {
      this.ng(`${where}は ${lo}〜${hi} 個にします${Array.isArray(v) ? ` (${v.length} 個)` : ''}`);
      return [];
    }
    if (allowed && !v.every(isObj)) {
      this.ng(`${where}の中身の形が違います`);
      return [];
    }
    if (allowed) v.forEach((o, i) => this.only(o, allowed, `${where}[${i}] `));
    return v;
  }
  /** id が重ならないこと。id の一覧を返す */
  ids(items: Obj[], where: string): string[] {
    const ids = items.map((v) => v.id);
    for (const id of ids) this.text(id, `${where}の id `);
    if (new Set(ids).size !== ids.length) this.ng(`${where}の id が重なっています`);
    return ids;
  }
  /** HTML の図の字: 幅 w で max 行まで */
  fits(s: string, w: number, size: number, max: number, where: string) {
    const lines = wrapText(s, w, size);
    if (lines.length > max) this.ng(`${where}「${s.replace(/\n/g, '')}」が ${lines.length} 行になります (${max} 行まで。短くする)`);
  }
}

const cellOf = (v: unknown): string | undefined => (typeof v === 'string' ? v : isObj(v) && typeof v.text === 'string' ? v.text : undefined);

function checkTable(b: Obj, c: Checker) {
  const head = c.list(b.head, 'head ', 2, MAX.cols) as unknown as string[];
  const rows = c.list(b.rows, 'rows ', 1, MAX.rows) as unknown as unknown[][];
  if (!head.length || !rows.length) return;
  if (!head.every((h, i) => typeof h === 'string' && (i === 0 || h.trim() !== ''))) c.ng('head は文字列の配列です (空にしてよいのは左上だけ)');
  for (const [i, r] of rows.entries()) {
    if (!Array.isArray(r) || r.length !== head.length) {
      c.ng(`rows[${i}] の列の数が head (${head.length}) と違います`);
      return;
    }
    for (const [j, v] of r.entries()) {
      if (isObj(v)) {
        c.only(v, ['text', 'tone'], `rows[${i}][${j}] `);
        c.tone(v.tone, `rows[${i}][${j}] `);
      }
      // 空欄は「無い」ことを表せる。行の見出し (左の列) だけは要る
      if (j === 0 || cellOf(v) !== '') c.text(cellOf(v), `rows[${i}][${j}] の字`);
    }
  }
  if (c.out.length) return;
  // 列の幅: 望みの幅 (いちばん長い字) を、短い列から順に与える (表の自動の幅と近い)
  const all = [head, ...rows.map((r) => r.map((v) => cellOf(v)!))];
  const pad = 13;
  const want = head.map((_, j) => Math.max(...all.map((r) => linesWidth(r[j].split('\n'), 14))) + pad);
  let rest = 336;
  const got = want.slice();
  want
    .map((_, j) => j)
    .sort((a, z) => want[a] - want[z])
    .forEach((j, k) => {
      got[j] = Math.min(want[j], rest / (head.length - k));
      rest -= got[j];
    });
  all.forEach((r, i) => r.forEach((s, j) => c.fits(s, got[j] - pad, 14, i === 0 ? 3 : 6, i === 0 ? 'head ' : `rows[${i - 1}] `)));
}

function checkFlow(b: Obj, c: Checker) {
  const steps = c.list(b.steps, 'steps ', 2, MAX.steps, ['label', 'note', 'tone', 'tag', 'next', 'both']);
  const back = b.back === undefined ? [] : c.list(b.back, 'back ', 1, MAX.backs, ['from', 'to', 'label']);
  c.maybeText(b.loop, 'loop ');
  const lanes = back.length + (b.loop === undefined ? 0 : 1);
  const w = 300 - lanes * 40 - (steps.some((s) => s.tag !== undefined) ? 60 : 0);
  steps.forEach((s, i) => {
    const at = `steps[${i}] `;
    if (c.text(s.label, `${at}の label `)) c.fits(s.label, w, 15, 2, at);
    for (const k of ['note', 'tag', 'next']) c.maybeText(s[k], `${at}の ${k} `);
    if (isText(s.note)) c.fits(s.note, w, 14, 3, `${at}の note `);
    if (isText(s.next)) c.fits(s.next, w - 60, 13, 2, `${at}の next `);
    if (isText(s.tag) && textWidth(s.tag, 13) > 60) c.ng(`${at}の tag「${s.tag}」が長すぎます (日本語 4 字か年まで)`);
    if (i === steps.length - 1 && (s.next !== undefined || s.both !== undefined)) c.ng(`${at}は最後の段なので next と both は書けません (最初へ戻すなら loop)`);
    c.tone(s.tone, at);
    c.flag(s.both, `${at}の both `);
  });
  back.forEach((v, i) => {
    if (!isInt(v.from) || !isInt(v.to) || v.to < 1 || v.from > steps.length || v.from <= v.to) c.ng(`back[${i}] は、後の段 from から前の段 to へ、段の番号 (1〜${steps.length}) で書きます`);
    c.maybeText(v.label, `back[${i}] の label `);
    if (isText(v.label) && [...v.label].length > 10) c.ng(`back[${i}] の label「${v.label}」は 10 字までにします (縦書き)`);
  });
  // 戻りの字 (縦書き) は、戻り先の段の真ん中から出る段の真ん中までに収める
  if (c.out.length) return;
  const height = (s: Obj) => 19 + wrapText(s.label, w, 15).length * 22.5 + (isText(s.note) ? wrapText(s.note, w, 14).length * 21 : 0);
  const arrow = (s: Obj) => (isText(s.next) ? Math.max(28, 6 + wrapText(s.next, w - 60, 13).length * 18.2) : 28);
  const reach = (to: number, from: number) => steps.slice(to - 1, from).reduce((sum, s, k, all) => sum + (k === 0 || k === all.length - 1 ? height(s) / 2 : height(s)) + (k < all.length - 1 ? arrow(s) : 0), 0);
  const vertical = (label: unknown, to: number, from: number, where: string) => {
    if (isText(label) && linesWidth(label.split('\n'), 13) > reach(to, from)) c.ng(`${where}「${label}」が、またぐ段の高さに収まりません (字を短くする)`);
  };
  back.forEach((v, i) => vertical(v.label, v.to, v.from, `back[${i}] の label`));
  vertical(b.loop, 1, steps.length, 'loop');
  if (isText(b.loop) && [...b.loop].length > 14) c.ng(`loop「${b.loop}」は 14 字までにします (縦書き)`);
}

function checkSeq(b: Obj, c: Checker) {
  const actors = c.list(b.actors, 'actors ', 2, MAX.actors, ['id', 'label', 'tone']);
  const ids = c.ids(actors, 'actors ');
  actors.forEach((a, i) => {
    c.text(a.label, `actors[${i}] の label `);
    c.tone(a.tone, `actors[${i}] `);
  });
  const msgs = c.list(b.messages, 'messages ', 1, MAX.messages + MAX.notes, undefined);
  let notes = 0;
  msgs.forEach((m, i) => {
    const at = `messages[${i}] `;
    if (!isObj(m)) return c.ng(`${at}の形が違います`);
    c.tone(m.tone, at);
    if ('note' in m) {
      notes++;
      c.only(m, ['note', 'over', 'tone'], at);
      c.text(m.note, `${at}の note `);
      if (m.over !== undefined && (!Array.isArray(m.over) || m.over.length === 0 || !m.over.every((v: unknown) => ids.includes(v as string)))) c.ng(`${at}の over が actors にありません`);
      return;
    }
    c.only(m, ['from', 'to', 'label', 'dashed', 'tone'], at);
    c.text(m.label, `${at}の label `);
    c.flag(m.dashed, `${at}の dashed `);
    for (const k of ['from', 'to']) if (!ids.includes(m[k])) c.ng(`${at}の ${k} (${m[k]}) が actors にありません`);
  });
  if (notes > MAX.notes) c.ng(`注記 (note) は ${MAX.notes} 個までにします`);
  if (msgs.length - notes > MAX.messages) c.ng(`やり取りは ${MAX.messages} 個までにします`);
}

function checkGraph(b: Obj, c: Checker) {
  const nodes = c.list(b.nodes, 'nodes ', 2, MAX.nodes, ['id', 'label', 'note', 'row', 'col', 'tone']);
  const ids = c.ids(nodes, 'nodes ');
  nodes.forEach((n, i) => {
    const at = `nodes[${i}] `;
    c.text(n.label, `${at}の label `);
    c.maybeText(n.note, `${at}の note `);
    c.tone(n.tone, at);
    if (!isInt(n.row) || n.row < 1 || n.row > MAX.graphRows) c.ng(`${at}の row は 1〜${MAX.graphRows} の整数にします`);
    if (!isNum(n.col) || n.col < 1 || n.col > MAX.graphCols || n.col * 2 !== Math.round(n.col * 2)) c.ng(`${at}の col は 1〜${MAX.graphCols} (0.5 きざみ) にします`);
    for (const o of nodes.slice(0, i)) if (o.row === n.row && Math.abs(o.col - n.col) < 1) c.ng(`${at}の場所が ${o.id} と重なります (同じ行では col を 1 以上離す)`);
  });
  const edges = c.list(b.edges, 'edges ', 1, MAX.edges, ['from', 'to', 'label', 'tone', 'thick', 'dashed', 'arrow']);
  edges.forEach((e, i) => {
    const at = `edges[${i}] `;
    for (const k of ['from', 'to']) if (!ids.includes(e[k])) c.ng(`${at}の ${k} (${e[k]}) が nodes にありません`);
    c.maybeText(e.label, `${at}の label `);
    c.tone(e.tone, at);
    c.flag(e.thick, `${at}の thick `);
    c.flag(e.dashed, `${at}の dashed `);
    if (e.arrow !== undefined && !['none', 'both'].includes(e.arrow)) c.ng(`${at}の arrow は none か both にします`);
    if (edges.slice(0, i).some((o) => o.from === e.from && o.to === e.to)) c.ng(`${at}と同じ向きの線がもうあります`);
  });
  if (edges.filter((e) => e.label !== undefined).length > MAX.edgeLabels) c.ng(`ラベルのある線は ${MAX.edgeLabels} 本までにします`);
}

function checkRange(b: Obj, c: Checker) {
  const modes = ['axis', 'stack', 'strips'].filter((k) => b[k] !== undefined);
  if (modes.length !== 1) return c.ng('axis (目盛りと区間)・stack (縦に積む欄)・strips (横に並ぶ欄) のどれか 1 つを書きます');
  const cell = (v: Obj, at: string) => {
    c.text(v.label, `${at}の label `);
    c.maybeText(v.text, `${at}の text `);
    c.tone(v.tone, at);
  };
  if (modes[0] !== 'axis') {
    if (b.tracks !== undefined || b.linear !== undefined) c.ng('tracks と linear は axis と一緒に書きます');
    if (b.stack !== undefined) c.list(b.stack, 'stack ', 2, MAX.stack, ['label', 'text', 'tone']).forEach((v, i) => cell(v, `stack[${i}] `));
    else
      c.list(b.strips, 'strips ', 1, MAX.strips, ['label', 'cells']).forEach((s, i) => {
        c.maybeText(s.label, `strips[${i}] の label `);
        c.list(s.cells, `strips[${i}] の cells `, 2, MAX.cells, ['label', 'text', 'tone']).forEach((v, k) => cell(v, `strips[${i}].cells[${k}] `));
      });
    return;
  }
  const axis = c.list(b.axis, 'axis ', 2, MAX.axis) as unknown as unknown[];
  c.flag(b.linear, 'linear ');
  const ticks = axis.map(String);
  if (!axis.every((v) => isNum(v) || isText(v))) c.ng('axis は数か文字列の配列です');
  if (new Set(ticks).size !== ticks.length) c.ng('axis の値が重なっています');
  if (b.linear && !axis.every(isNum)) c.ng('linear のときは axis を数にします');
  else if (b.linear && (axis as number[]).some((v, i) => i > 0 && v <= (axis as number[])[i - 1])) c.ng('linear のときは axis を小さい順に書きます');
  const [lo, hi] = [Math.min(...axis.map(Number)), Math.max(...axis.map(Number))];
  const onAxis = (v: unknown, at: string) => {
    if (b.linear ? !isNum(v) || v < lo || v > hi : !ticks.includes(String(v))) c.ng(`${at} (${String(v)}) が axis にありません`);
  };
  const order = (v: unknown) => (b.linear ? Number(v) : ticks.indexOf(String(v)));
  c.list(b.tracks, 'tracks ', 1, MAX.tracks, ['label', 'bands', 'points']).forEach((t, i) => {
    const at = `tracks[${i}] `;
    c.maybeText(t.label, `${at}の label `);
    if (t.bands === undefined && t.points === undefined) c.ng(`${at}に bands か points を書きます`);
    if (t.bands !== undefined)
      c.list(t.bands, `${at}の bands `, 1, MAX.bands, ['from', 'to', 'label', 'tone']).forEach((v, k) => {
        c.text(v.label, `${at}の bands[${k}] の label `);
        c.tone(v.tone, `${at}の bands[${k}] `);
        if (v.from !== undefined) onAxis(v.from, `${at}の bands[${k}] の from `);
        if (v.to !== undefined) onAxis(v.to, `${at}の bands[${k}] の to `);
        if (v.from !== undefined && v.to !== undefined && (order(v.from) > order(v.to) || (b.linear && v.from === v.to))) c.ng(`${at}の bands[${k}] の from が to より後ろです`);
      });
    if (Array.isArray(t.bands) && t.bands.every(isObj)) {
      const spans = t.bands.map((v) => [v.from === undefined ? -Infinity : order(v.from), v.to === undefined ? Infinity : order(v.to)]).sort((a, z) => a[0] - z[0]);
      if (spans.some((v, k) => k > 0 && (b.linear ? v[0] < spans[k - 1][1] : v[0] <= spans[k - 1][1]))) c.ng(`${at}の bands が重なっています (別の tracks に分ける)`);
    }
    if (t.points !== undefined)
      c.list(t.points, `${at}の points `, 1, MAX.points, ['at', 'label', 'tone']).forEach((v, k) => {
        onAxis(v.at, `${at}の points[${k}] の at `);
        c.maybeText(v.label, `${at}の points[${k}] の label `);
        c.tone(v.tone, `${at}の points[${k}] `);
      });
  });
}

function checkLayers(b: Obj, c: Checker) {
  if (b.shape !== undefined && !['pyramid', 'stairs'].includes(b.shape)) c.ng('shape は pyramid か stairs にします');
  c.flag(b.arrows, 'arrows ');
  // 390 幅での箱の外の幅 room から、中身の幅を出す (枠と左右の余白を引く。src/styles.css の .hf-layer)
  const walk = (items: Obj[], where: string, depth: number, room: number) =>
    items.forEach((l, i) => {
      const at = `${where}[${i}] `;
      const pct = depth > 0 ? 100 : (layerWidth(b as unknown as LayersBody, i) ?? 100);
      const w = (room * pct) / 100 - (depth > 0 ? 21 : 29);
      if (w < 30) return c.ng(`${at}の箱が狭すぎます (1 行に 2 字入らない。中の箱を減らすか innerColumn で縦に並べる)`);
      if (c.text(l.label, `${at}の label `)) c.fits(l.label, w, 15, 3, at);
      c.maybeText(l.note, `${at}の note `);
      if (isText(l.note)) c.fits(l.note, w, 14, 5, `${at}の note `);
      c.tone(l.tone, at);
      if (l.width !== undefined && (depth > 0 || !isNum(l.width) || l.width < 40 || l.width > 100)) c.ng(`${at}の width は、いちばん外の層に 40〜100 (%) で書きます`);
      c.flag(l.innerColumn, `${at}の innerColumn `);
      if (l.inner === undefined) return;
      if (depth >= 2) c.ng(`${at}の inner は 2 重までにします`);
      else {
        const inner = c.list(l.inner, `${at}の inner `, 1, MAX.inner, ['label', 'note', 'tone', 'inner', 'innerColumn']);
        walk(inner, `${at}の inner`, depth + 1, l.innerColumn ? w : (w - 4 * (inner.length - 1)) / Math.max(inner.length, 1));
      }
    });
  walk(c.list(b.layers, 'layers ', 1, MAX.layers, ['label', 'note', 'tone', 'width', 'inner', 'innerColumn']), 'layers', 0, 326);
}

function checkGantt(b: Obj, c: Checker) {
  c.text(b.unit, 'unit ');
  const from = b.from ?? 1;
  if (!isInt(from) || !isInt(b.to) || b.to <= from || b.to - from + 1 > MAX.ganttCells) return c.ng(`from (省けば 1) と to は整数で、${MAX.ganttCells} マスまでにします`);
  const inside = (v: unknown) => isInt(v) && v >= from && v <= b.to;
  c.list(b.rows, 'rows ', 1, MAX.ganttRows, ['label', 'bars', 'marks']).forEach((r, i) => {
    const at = `rows[${i}] `;
    c.text(r.label, `${at}の label `);
    if (r.bars === undefined && r.marks === undefined) c.ng(`${at}に bars か marks を書きます`);
    const used = new Set<number>();
    const take = (v: number, what: string) => {
      if (used.has(v)) c.ng(`${at}の ${what} が ${v} のマスで重なります`);
      used.add(v);
    };
    if (r.bars !== undefined)
      c.list(r.bars, `${at}の bars `, 1, MAX.ganttCells, ['from', 'to', 'label', 'tone']).forEach((v, k) => {
        c.maybeText(v.label, `${at}の bars[${k}] の label `);
        c.tone(v.tone, `${at}の bars[${k}] `);
        if (!inside(v.from) || !inside(v.to) || v.from > v.to) c.ng(`${at}の bars[${k}] が ${from}〜${b.to} の外です`);
        else for (let n = v.from; n <= v.to; n++) take(n, `bars[${k}]`);
      });
    if (r.marks !== undefined)
      for (const m of c.list(r.marks, `${at}の marks `, 1, MAX.ganttCells) as unknown as unknown[]) {
        if (!inside(m)) c.ng(`${at}の marks (${String(m)}) が ${from}〜${b.to} の外です`);
        else take(m as number, 'marks');
      }
  });
  if (b.legend !== undefined)
    c.list(b.legend, 'legend ', 1, MAX.legend, ['key', 'text']).forEach((v, i) => {
      c.text(v.key, `legend[${i}] の key `);
      c.text(v.text, `legend[${i}] の text `);
    });
}

function checkBars(b: Obj, c: Checker) {
  c.maybeText(b.unit, 'unit ');
  const items = c.list(b.items, 'items ', 2, MAX.bars, ['label', 'value', 'text', 'tone']);
  items.forEach((v, i) => {
    c.text(v.label, `items[${i}] の label `);
    c.maybeText(v.text, `items[${i}] の text `);
    c.tone(v.tone, `items[${i}] `);
    if (!isNum(v.value) || v.value < 0) c.ng(`items[${i}] の value は 0 以上の数にします`);
  });
  if (b.max !== undefined && (!isNum(b.max) || [...items, b.line ?? {}].some((v) => v.value > b.max))) c.ng('max は、どの値よりも小さくしません');
  if (b.line !== undefined) {
    if (!isObj(b.line)) return c.ng('line の形が違います');
    c.only(b.line, ['value', 'label'], 'line ');
    c.text(b.line.label, 'line の label ');
    if (!isNum(b.line.value) || b.line.value < 0) c.ng('line の value は 0 以上の数にします');
  }
}

const CHECK: Record<FigureKind, (b: Obj, c: Checker) => unknown> = { table: checkTable, flow: checkFlow, seq: checkSeq, graph: checkGraph, range: checkRange, layers: checkLayers, gantt: checkGantt, bars: checkBars };

/** 図 1 枚の困りごと。sections は項目の節の数 */
export function checkFigure(f: unknown, sections: number): string[] {
  const c = new Checker();
  if (!isObj(f)) return ['図の形が違います'];
  if (!KINDS.includes(f.kind)) return [`kind (${String(f.kind)}) は ${KINDS.join('・')} のどれかにします`];
  const kind = f.kind as FigureKind;
  if (!isInt(f.section) || f.section < 1 || f.section > sections) c.ng(`section (${String(f.section)}) の節がありません (1〜${sections})`);
  for (const k of ['title', 'caption', 'alt']) c.text(f[k], `${k} `);
  if (f.alt === f.title || f.alt === f.caption) c.ng('alt は title や caption と同じにせず、図を見ずに分かる説明を書きます');
  c.flag(f.thumb, 'thumb ');
  if (f.panels === undefined) {
    c.only(f, [...COMMON, ...FIELDS[kind]], '');
    CHECK[kind](f, c);
  } else {
    c.only(f, COMMON, '小図 (panels) のある図: 種類ごとの欄は小図の中に書く: ');
    for (const [i, p] of c.list(f.panels, 'panels ', 2, MAX.panels, ['heading', ...FIELDS[kind]]).entries()) {
      const pc = new Checker();
      if (pc.text(p.heading, 'heading ')) pc.fits(p.heading, 320, 14, 2, 'heading ');
      CHECK[kind](p, pc);
      for (const m of pc.out) c.ng(`panels[${i}]: ${m}`);
    }
  }
  // 形が正しいときだけ、本物の配置を走らせて、字のはみ出しと重なりを見る
  if (c.out.length === 0) figureHtml(f as unknown as Figure, 'check', (m) => c.ng(m));
  return c.out;
}

/** 1 つの項目の図のファイルの中身を見る */
export function checkFigures(data: unknown, sections: number): string[] {
  if (!isObj(data) || !Array.isArray(data.figures) || data.figures.length === 0) return ['figures (図の配列) がありません'];
  const out = Object.keys(data)
    .filter((k) => k !== 'figures')
    .map((k) => `知らない欄 ${k} があります`);
  data.figures.forEach((f: unknown, i: number) => out.push(...checkFigure(f, sections).map((m) => `figures[${i}]: ${m}`)));
  if (data.figures.filter((f: unknown) => isObj(f) && f.thumb === true).length > 1) out.push('thumb は 1 枚だけにします');
  return out;
}
