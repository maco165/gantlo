// 「アニメーション」の様式と、図を書くための短い道具。データは src/content/animations/<id>.ts。
// 図は段 (step) ごとの部品の並び。同じ id の部品は、次の段の場所まで滑って動く (components/AnimationStage.tsx)。
export const STAGE_W = 360;
export const STAGE_H = 270;

/** 色の意味。plain: ふつう / accent: 今の主役 / ok: 1・できた / warn: 0 ではない注意・止まる / dim: 今は脇役 */
export type Tone = 'plain' | 'accent' | 'ok' | 'warn' | 'dim';
export type Point = readonly [number, number];
export type Part =
  | { k: 'box'; id: string; x: number; y: number; w: number; h: number; t?: string; s?: string; tone: Tone; mono?: boolean }
  /** align は x が指す所 (start: 左端、middle: 中央、end: 右端)。y は字の中央 */
  | { k: 'text'; id: string; x: number; y: number; t: string; tone: Tone; size: number; align: 'start' | 'middle' | 'end'; mono?: boolean }
  /** flow は点線が流れる (信号が通っている)。arrow は終わりに矢じり */
  | { k: 'line'; id: string; points: readonly Point[]; tone: Tone; flow?: boolean; arrow?: boolean; thick?: boolean }
  /** 道に沿ってくり返し動く包み。動きを減らす設定では、道の終わりに置く */
  | { k: 'move'; id: string; points: readonly Point[]; t: string; tone: Tone; sec: number };

export type Step = { title: string; text: string; parts: readonly Part[] };
export type Source = { label: string; url: string };
export type Chapter = { title: string; steps: readonly Step[]; sources: readonly Source[]; code?: { text: string; output: string; note?: string } };
export type Animation = { id: string; chapters: readonly Chapter[] };

export const box = (id: string, x: number, y: number, w: number, h: number, t = '', tone: Tone = 'plain', s?: string): Part => ({ k: 'box', id, x, y, w, h, t, s, tone });
/** 等幅の字の箱 (0 と 1・命令・番地) */
export const cell = (id: string, x: number, y: number, w: number, h: number, t: string, tone: Tone = 'plain'): Part => ({ k: 'box', id, x, y, w, h, t, tone, mono: true });
export const label = (id: string, x: number, y: number, t: string, tone: Tone = 'plain', size = 13, align: 'start' | 'middle' | 'end' = 'middle', mono = false): Part => ({ k: 'text', id, x, y, t, tone, size, align, mono });
export const line = (id: string, points: readonly Point[], tone: Tone = 'plain', o: { flow?: boolean; arrow?: boolean; thick?: boolean } = {}): Part => ({ k: 'line', id, points, tone, ...o });
export const move = (id: string, points: readonly Point[], t: string, tone: Tone = 'accent', sec = 3): Part => ({ k: 'move', id, points, t, tone, sec });
export const step = (title: string, text: string, ...parts: (Part | readonly Part[])[]): Step => ({ title, text, parts: parts.flat() as Part[] });
export const src = (labelText: string, url: string): Source => ({ label: labelText, url });

/** 画面と書き出しで同じ番号を使う。章は #c<番号>、段は #c<章>-<段> */
export const chapterId = (c: number) => `c${c + 1}`;
export const stepId = (c: number, s: number) => `c${c + 1}-${s + 1}`;
/** 全部の段を順に並べる */
export const flatSteps = (a: Pick<Animation, 'chapters'>) => a.chapters.flatMap((ch, c) => ch.steps.map((st, s) => ({ c, s, chapter: ch, step: st })));
/** 自動で流れる時に 1 段にとどまる時間 (ミリ秒)。1 分に 500 字ほどを読む速さと、図を見る 2 秒 */
export const dwell = (st: Pick<Step, 'title' | 'text'>) => 2000 + (st.title.length + st.text.length) * 120;

/** 見終えた後の道 (画面と書き出しで同じ文)。学びの順は、イメージ → 肉付け → 身につける */
export const NEXT = {
  title: 'イメージができたら、次へ',
  lead: '全体の流れが頭に残っているうちに、ハンドブックで理由と細部を足し、問題と手元の試しで自分のものにします。',
  read: 'ハンドブックで肉付けする',
  solve: '手を動かして身につける',
  others: 'ほかのアニメーション',
};
