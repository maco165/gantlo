import type { Blank, ChoiceQuestion, FreeQuestion, NumberQuestion, WrongAnswer, WrongNumber } from '../content/types';

/** 前後の空白を除き、間の空白の並びを 1 つにする。大文字と小文字はそのまま (curl のオプションも JSON のキーも区別する) */
export function normalizeAnswer(input: string): string {
  return input.trim().replace(/\s+/g, ' ');
}

/** `;` で区切る。ただし引用符 ("...") の中の `;` と、\ で escape した文字では区切らない */
function splitParams(input: string): string[] {
  const parts: string[] = [];
  let cur = '';
  let quoted = false;
  for (let i = 0; i < input.length; i++) {
    const c = input[i];
    if (quoted && c === '\\' && i + 1 < input.length) {
      cur += c + input[++i];
      continue;
    }
    if (c === '"') quoted = !quoted;
    if (c === ';' && !quoted) {
      parts.push(cur);
      cur = '';
      continue;
    }
    cur += c;
  }
  parts.push(cur);
  return parts.map((s) => s.trim());
}

/** 引数の値が引用符付き ("...") なら、引用符を外し \ の escape を解く。引用符付きと無しの値は同じ (RFC 9110 5.6.6) */
function unquote(value: string): string {
  if (value.length >= 2 && value.startsWith('"') && value.endsWith('"')) return value.slice(1, -1).replace(/\\(.)/g, '$1');
  return value;
}

/**
 * メディアタイプを比べられる形にする。type/subtype と引数の名前、charset の値は大文字と小文字を区別しない (RFC 9110 8.3.1・8.3.2)。
 * 引数の値は引用符を外して比べ、ほかの引数の値 (boundary など) の大文字と小文字はそのまま残す。`;` と `=` の前後の空白は揃える
 */
export function normalizeMediaType(input: string): string {
  const [type, ...params] = splitParams(normalizeAnswer(input));
  const cleaned = params
    .filter((p) => p !== '')
    .map((p) => {
      const eq = p.indexOf('=');
      if (eq < 0) return p.toLowerCase();
      const name = p.slice(0, eq).trim().toLowerCase();
      const value = unquote(p.slice(eq + 1).trim());
      return `${name}=${name === 'charset' ? value.toLowerCase() : value}`;
    });
  return [type.toLowerCase(), ...cleaned].join('; ');
}

function normalizeFor(blank: Pick<Blank, 'match'>, input: string): string {
  switch (blank.match) {
    case 'header-name':
      return normalizeAnswer(input).toLowerCase();
    case 'media-type':
      return normalizeMediaType(input);
    default:
      return normalizeAnswer(input);
  }
}

/** 空欄 1 つを採点する。別解の配列のどれかに一致すれば正解。空は不正解 */
export function gradeBlank(blank: Blank, input: string): boolean {
  if (normalizeAnswer(input) === '') return false;
  const value = normalizeFor(blank, input);
  return blank.answers.some((a) => normalizeFor(blank, a) === value);
}

/**
 * 空欄の答えが、よくある誤答 (blank.wrong) のどれかに当たれば、その誤答を返す。比べ方は採点と同じ (match ごと)。
 * 正解の答えと空の答えには何も返さない
 */
export function findWrong(blank: Blank, input: string): WrongAnswer | undefined {
  if (normalizeAnswer(input) === '' || gradeBlank(blank, input)) return undefined;
  const value = normalizeFor(blank, input);
  return blank.wrong?.find((w) => normalizeFor(blank, w.answer) === value);
}

/** 穴埋め (command・http) を採点する。空欄ごとの正誤と、全部合ったかを返す */
export function gradeFill(q: { blanks: readonly Blank[] }, inputs: readonly string[]): { correct: boolean; blanks: boolean[] } {
  const blanks = q.blanks.map((b, i) => gradeBlank(b, inputs[i] ?? ''));
  return { correct: blanks.length > 0 && blanks.every(Boolean), blanks };
}

export function gradeChoice(q: Pick<ChoiceQuestion, 'answer'>, choiceId: string): boolean {
  return q.answer === choiceId;
}

/**
 * 数値入力の答えを整数にする。全角の数字と符号も読み (NFKC)、前後の空白は無視する。
 * 整数として読めなければ null (採点せずに打ち直してもらう)
 */
export function parseIntegerInput(input: string): number | null {
  const s = input.normalize('NFKC').trim().replace(/^−/, '-');
  if (!/^[-+]?\d{1,9}$/.test(s)) return null;
  return Number(s);
}

/** 数値入力を採点する。読めない入力は null。不正解でよくある誤答に当たれば、その誤答を添える */
export function gradeNumber(q: Pick<NumberQuestion, 'answer' | 'wrong'>, input: string): { correct: boolean; wrong?: WrongNumber } | null {
  const n = parseIntegerInput(input);
  if (n === null) return null;
  if (n === q.answer) return { correct: true };
  return { correct: false, wrong: q.wrong.find((w) => w.answer === n) };
}

/** 記述の自己採点。必須 (required) の観点を全部チェックしたら正解。欠けた必須の観点も返す */
export function gradeFree(q: Pick<FreeQuestion, 'checklist'>, checkedIds: readonly string[]): { correct: boolean; missing: string[] } {
  const missing = q.checklist.filter((c) => c.required === true && !checkedIds.includes(c.id)).map((c) => c.text);
  return { correct: missing.length === 0, missing };
}

/** 1 問正解ごとの XP と、実習を終えたときの XP */
export const XP_PER_CORRECT = 3;
export const XP_PER_LAB = 10;
