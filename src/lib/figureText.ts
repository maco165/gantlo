// 図の字の幅の見積もりと折り返し (lib/figures.ts と、その検査 lib/figureCheck.ts が使う)。
// 書き出し (node) では字の幅を測れないので、字の種類ごとの幅 (字の大きさを 1 とする) の目安で決める。

/** 1 字の幅の目安。日本語は 1、英数字は書体 (Fustat) の幅より少し広め */
export function charWidth(c: string): number {
  const n = c.codePointAt(0)!;
  if (n >= 0x2190) return 1;
  if (/[iljtfrI.,:;|!'()[\]{}]/.test(c)) return 0.36;
  if (c === ' ') return 0.28;
  if (/[mwMW@%]/.test(c)) return 0.92;
  if (/[A-Z&#+=<>~±×]/.test(c)) return 0.68;
  return 0.58;
}

/** 1 行の幅 (字の大きさ size の px) */
export const textWidth = (s: string, size: number): number => [...s].reduce((w, c) => w + charWidth(c), 0) * size;

const NO_HEAD = /^[、。，．・：；！？)\]}」』】ーぁぃぅぇぉっゃゅょァィゥェォッャュョ%,.:;!?…→]/;
const NO_TAIL = /[(「『【[{]$/;

/** 折り返してよい単位に分ける (英数字の続きとカタカナの続きは 1 つ、ほかの日本語は 1 字ずつ。行頭に置けない字は前に、行末に置けない字は後ろに付ける) */
function tokens(s: string, width: number, size: number): string[] {
  // 幅に入らないカタカナの続きは、1 字ずつに分ける
  const raw = (s.match(/[!-'*-~]+|\s+|[ァ-ヴー]+|[\s\S]/gu) ?? []).flatMap((t) => (/^[ァ-ヴー]/.test(t) && textWidth(t, size) > width ? [...t] : [t]));
  const out: string[] = [];
  for (const t of raw) {
    const prev = out[out.length - 1];
    if (prev !== undefined && !/^\s+$/.test(t) && !/^\s+$/.test(prev) && (NO_HEAD.test(t) || NO_TAIL.test(prev))) out[out.length - 1] = prev + t;
    else out.push(t);
  }
  return out;
}

function fill(s: string, width: number, size: number): string[] {
  const lines: string[] = [];
  let line = '';
  for (const t of tokens(s, width, size)) {
    if (line !== '' && textWidth((line + t).trimEnd(), size) > width) {
      lines.push(line.trimEnd());
      line = /^\s+$/.test(t) ? '' : t;
    } else line += t;
  }
  if (line.trim() !== '' || lines.length === 0) lines.push(line.trimEnd());
  return lines;
}

/** 幅 width に収まるように折り返す。\n は必ず改行する。行の長さをそろえ、最後の行に 1 字だけ残さない */
export function wrapText(s: string, width: number, size: number): string[] {
  return s.split('\n').flatMap((part) => {
    const n = fill(part, width, size).length;
    if (n === 1) return [part];
    let w = width;
    while (w > size * 2 && fill(part, w - size / 2, size).length === n) w -= size / 2;
    return fill(part, w, size);
  });
}

/** いちばん長い行の幅 */
export const linesWidth = (lines: readonly string[], size: number): number => Math.max(0, ...lines.map((l) => textWidth(l, size)));
