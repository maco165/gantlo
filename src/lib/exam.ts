// 模擬試験。区分 (本編は週、テスト設計は初級・中級) ごとに決めた数の問題を選び、解いている間は正誤を見せず、最後にまとめて採点する。
// 試験ごとの違い (区分・出す種類・保存のキー・文) は ExamSpec に持たせ、本編 (MAIN_EXAM) とテスト設計 (TEST_EXAM) を同じ関数と画面で動かす。
// 本編の呼び方 (examBank・pickExam・gradeExam の byWeek など) は、spec を省いたときの既定として残す。
// 画面 (src/screens/Exam.tsx) から切り離して、選び方・採点・記録をテストする (tests/exam.test.ts・tests/test-exam.test.ts)。
// 問題データ (content/index.ts) はここでは読まず、呼ぶ側が渡す (模擬試験の画面は、始めるか途中の回を読み直すときにだけ問題データを読む)。
import type { Lesson, Question, QuestionKind } from '../content/types';
import { XP_PER_CORRECT } from './grade';
import { shuffleItems } from './order';
import { ARCH_EXAM_SAVE_KEY, EXAM_SAVE_KEY, TEST_EXAM_SAVE_KEY, migrateExamSave, type ExamStorage, type SavedExam, type SavedExamItem } from './examSave';
import { MAX_EXAM_RECORDS, completeReview, recordAnswer, safeLocalStorage, type ExamField, type ExamRecord, type Progress } from './progress';
import type { PageName } from './route';
import { shuffleChoices, shuffled } from './shuffle';

/** 週ごとに出す数。4 週で 40 問 */
export const EXAM_PER_WEEK = 10;
export const EXAM_MINUTES = 60;
/**
 * 合格の目安 (正答率)。75% ちょうどは合格。このサイトが決めた目安で、出典となる一次情報 (資格試験などの公式の基準) は無い。
 * 画面と書き出す HTML では「目安」と書き、PASS_MARK_NOTE を添える
 */
export const PASS_MARK = 0.75;
/** 合格の線の断り書き (画面と書き出す HTML で同じ文を使う) */
export const PASS_MARK_NOTE = '合格の線はこのサイトが決めた目安で、資格試験などの公式の基準ではありません。';

/** 本編の週と、その週で学ぶもの (src/lib/courses.ts の本編の説明と同じ分け方) */
export const EXAM_WEEKS = [
  { week: 1, title: 'HTTP・URI・JSON・MIME・UTF-8' },
  { week: 2, title: 'DNS・TCP/IP・TLS' },
  { week: 3, title: 'REST と OpenAPI' },
  { week: 4, title: 'OAuth 2.0 と JWT' },
] as const;
export type ExamWeek = (typeof EXAM_WEEKS)[number]['week'];

export const EXAM_TOTAL = EXAM_WEEKS.length * EXAM_PER_WEEK;

/** 本編のレッスンの id (main-w<週>-l<番号>) から週を読む。本編でなければ null */
export function weekOf(lesson: Pick<Lesson, 'id' | 'course'>): ExamWeek | null {
  if (lesson.course !== 'main') return null;
  const m = /^main-w(\d+)-/.exec(lesson.id);
  const w = m ? Number(m[1]) : NaN;
  return EXAM_WEEKS.some((x) => x.week === w) ? (w as ExamWeek) : null;
}

/** 試験の区分 (本編は週、テスト設計は初級・中級)。key は出題の元の印、name は画面の呼び名 (第 1 週・初級)、title は学ぶもの */
export type ExamSection = {
  key: string;
  name: string;
  title: string;
  /** この区分から出す数 */
  count: number;
  /** 結果の本文 (JSON) で区分を表す欄 (本編は { week: 1 }、テスト設計は { section: 'basics' }) */
  json: Record<string, string | number>;
  /** このレッスンの問題をこの区分から出すか */
  match: (lesson: Pick<Lesson, 'id' | 'course'>) => boolean;
};

/** 試験の定義。画面 (Exam.tsx)・書き出す HTML (prerender/pages.ts)・計算 (このファイル) が同じものを見る */
export type ExamSpec = {
  id: 'main' | 'test' | 'arch';
  /** 画面の見出し・帯の名前 (src/lib/pageMeta.ts の PAGE_TITLES[page] と同じ。tests/test-exam.test.ts が見る) */
  title: string;
  page: PageName;
  /** 解いている途中の回を残す localStorage のキー (試験ごとに別) */
  saveKey: string;
  /**
   * 回の記録を置く進捗の一番外の欄 (本編は exams、テスト設計は testExams、アーキテクチャは archExams)。回の中に印を置かず欄を分けるのは、
   * 新しい欄を知らない古い版のタブが保存しても、一番外の知らない欄として残るため (lib/progress.ts の normalizeProgress)
   */
  record: ExamField;
  minutes: number;
  sections: readonly ExamSection[];
  /** 出す問題の種類。無ければ実習を除く全部 */
  kinds?: readonly QuestionKind[];
  /** 区分の呼び方 (「週ごとの正答率」「全部の週が満点」) */
  unit: string;
  /** 始める前の状態の文の範囲 (「本編 4 週から 40 問」) */
  scope: string;
  /** 始める前の案内の頭の文 (何から何問を選ぶか) */
  lead: string;
  /** 始める前の案内の、出さない種類の文 */
  kindsNote: string;
  /** 書き出す HTML の、問題の数の補い (どこから何問) と種類の文 */
  pageScope: string;
  pageKinds: string;
  /** 応答の枠の要求の道 (GET /exam・POST /me/exams) */
  api: string;
  meApi: string;
  /** 結果の本文 (JSON) で区分ごとの正答を入れる欄 */
  jsonKey: string;
};

/** 本編の模擬試験 (/gantlo/exam/)。本編 4 週から週ごとに 10 問 */
export const MAIN_EXAM: ExamSpec = {
  id: 'main',
  title: '模擬試験',
  page: 'exam',
  saveKey: EXAM_SAVE_KEY,
  record: 'exams',
  minutes: EXAM_MINUTES,
  sections: EXAM_WEEKS.map(({ week, title }) => ({ key: String(week), name: `第 ${week} 週`, title, count: EXAM_PER_WEEK, json: { week }, match: (l) => weekOf(l) === week })),
  unit: '週',
  scope: '本編 4 週',
  lead: `本編 4 週の総まとめです。各週から ${EXAM_PER_WEEK} 問ずつ、合わせて ${EXAM_TOTAL} 問を開くたびに選び直します。`,
  kindsNote: '実習は出しません。',
  pageScope: `本編の ${EXAM_WEEKS.length} 週から各週 ${EXAM_PER_WEEK} 問ずつ、重ならずに選ぶ`,
  pageKinds: '問題の種類は穴埋め・4 択・並べ替え。採点しない実習は出さない。選択肢と項目の並びは毎回混ぜる',
  api: '/exam',
  meApi: '/me/exams',
  jsonKey: 'byWeek',
};

/** テスト設計の模擬試験で、初級・中級から出す数 */
export const TEST_EXAM_BASICS = 24;
export const TEST_EXAM_TECHNIQUES = 16;

/** テスト設計の模擬試験 (/gantlo/test-exam/)。初級 24 問・中級 16 問を、4 択と数値入力だけで (記述は出さない) */
export const TEST_EXAM: ExamSpec = {
  id: 'test',
  title: 'テスト設計の模擬試験',
  page: 'test-exam',
  saveKey: TEST_EXAM_SAVE_KEY,
  record: 'testExams',
  minutes: EXAM_MINUTES,
  sections: [
    { key: 'basics', name: '初級', title: 'テストの用語と考え方 (FL 1〜6 章)', count: TEST_EXAM_BASICS, json: { section: 'basics' }, match: (l) => l.course === 'test-basics' },
    { key: 'techniques', name: '中級', title: '同値分割・境界値・デシジョンテーブル・状態遷移・ペアワイズ', count: TEST_EXAM_TECHNIQUES, json: { section: 'techniques' }, match: (l) => l.course === 'test-techniques' },
  ],
  kinds: ['choice', 'number'],
  unit: '区分',
  scope: 'テスト設計の初級と中級',
  lead: `テスト設計の初級と中級の総まとめです。初級から ${TEST_EXAM_BASICS} 問・中級から ${TEST_EXAM_TECHNIQUES} 問、合わせて ${TEST_EXAM_BASICS + TEST_EXAM_TECHNIQUES} 問を開くたびに選び直します。`,
  kindsNote: '4 択と数値入力だけを出し、記述と応用のコースは出しません。',
  pageScope: `テスト設計の初級から ${TEST_EXAM_BASICS} 問・中級から ${TEST_EXAM_TECHNIQUES} 問、重ならずに選ぶ`,
  pageKinds: '問題の種類は 4 択と数値入力 (整数を 1 つ答える)。記述は出さない。選択肢の並びは毎回混ぜる',
  api: '/test-exam',
  meApi: '/me/test-exams',
  jsonKey: 'bySection',
};

/** アーキテクチャの模擬試験の区分と、レッスンの id (architecture- の後ろ) の頭。どのレッスンもちょうど 1 つの区分に入る */
const ARCH_SECTIONS = [
  { key: 'structure', name: 'システム構成と信頼性', title: '拡張・キャッシュ・壊れにくさ・可用性', count: 8, heads: ['system-l1', 'system-l2', 'system-l5', 'system-l6'] },
  { key: 'design', name: '設計の方法', title: '層・依存の向き・ドメイン駆動設計・マイクロサービス・メッセージ', count: 10, heads: ['software-', 'system-l4'] },
  { key: 'dev', name: '開発モデル', title: 'ウォーターフォール・アジャイル・DevOps・品質', count: 6, heads: ['dev-'] },
  { key: 'data', name: 'データ', title: 'データ構造・索引・トランザクション・分散・データレイク', count: 8, heads: ['system-l3', 'data-'] },
  { key: 'ai', name: 'AI と MCP', title: 'LLM・RAG・エージェント・MCP', count: 4, heads: ['ai-'] },
  { key: 'history', name: '歴史と構造の変化', title: '計算機・Web・クラウドで、構造がどう変わったか', count: 4, heads: ['history-'] },
];
const ARCH_SECTIONS_TEXT = ARCH_SECTIONS.map((s) => `${s.name} ${s.count} 問`).join('・');

/** アーキテクチャの模擬試験 (/gantlo/arch-exam/)。6 区分から 40 問。区分はレッスンの id の頭で決める */
export const ARCH_EXAM: ExamSpec = {
  id: 'arch',
  title: 'アーキテクチャの模擬試験',
  page: 'arch-exam',
  saveKey: ARCH_EXAM_SAVE_KEY,
  record: 'archExams',
  minutes: EXAM_MINUTES,
  sections: ARCH_SECTIONS.map(({ heads, ...s }) => ({
    ...s,
    json: { section: s.key },
    match: (l) => l.course === 'architecture' && heads.some((h) => l.id.startsWith(`architecture-${h}`)),
  })),
  unit: '区分',
  scope: 'アーキテクチャのコース',
  lead: `アーキテクチャのコースの総まとめです。${ARCH_SECTIONS.length} つの区分から、合わせて ${ARCH_SECTIONS.reduce((n, s) => n + s.count, 0)} 問を開くたびに選び直します。`,
  kindsNote: '4 択・並べ替え・数値入力を出します。',
  pageScope: `${ARCH_SECTIONS_TEXT}を、重ならずに選ぶ`,
  pageKinds: '問題の種類は 4 択・並べ替え・数値入力 (整数を 1 つ答える)。選択肢と項目の並びは毎回混ぜる',
  api: '/arch-exam',
  meApi: '/me/arch-exams',
  jsonKey: 'bySection',
};

export const EXAM_SPECS: readonly ExamSpec[] = [MAIN_EXAM, TEST_EXAM, ARCH_EXAM];

/** 試験の問題の数 (区分ごとの数の和) */
export const examTotal = (spec: ExamSpec): number => spec.sections.reduce((n, s) => n + s.count, 0);

/** その試験の回の記録 (新しい順) */
export const examRecords = (p: Progress, spec: ExamSpec = MAIN_EXAM): ExamRecord[] => p[spec.record] ?? [];

/** 出題の元の 1 問。section は区分の key */
export type ExamQuestionItem = { question: Question; lesson: Lesson; section: string };
/** 本編の出題の元の 1 問 (週も持つ) */
export type ExamItem = ExamQuestionItem & { week: ExamWeek };

/** 試験の出題の元: 区分に入るレッスンの、出す種類の問題 (実習は採点しないので出さない) */
export function examBankFor(spec: ExamSpec, lessons: readonly Lesson[]): ExamQuestionItem[] {
  const out: ExamQuestionItem[] = [];
  const asks = (q: Question) => (spec.kinds ? spec.kinds.includes(q.kind) : q.kind !== 'lab');
  for (const lesson of lessons) {
    const section = spec.sections.find((s) => s.match(lesson));
    if (!section) continue;
    for (const question of lesson.questions) if (asks(question)) out.push({ question, lesson, section: section.key });
  }
  return out;
}

/** 本編の出題の元: 本編の採点する問題 (実習は採点しないので出さない) */
export function examBank(lessons: readonly Lesson[]): ExamItem[] {
  return examBankFor(MAIN_EXAM, lessons).map((b) => ({ ...b, week: Number(b.section) as ExamWeek }));
}

/**
 * 区分ごとに決めた数を重ならずに選び、全体の並びと、4 択の選択肢・並べ替えの項目を混ぜる。
 * ある区分の問題が足りなければ、その区分はあるだけ出す (問題データの検査は tests/exam.test.ts・tests/test-exam.test.ts が持つ)
 */
export function pickExam<T extends ExamQuestionItem>(bank: readonly T[], random: () => number = Math.random, spec: ExamSpec = MAIN_EXAM): T[] {
  const picked = spec.sections.flatMap((s) => shuffled(bank.filter((b) => b.section === s.key), random).slice(0, s.count));
  return shuffled(picked, random).map((b) => ({
    ...b,
    question: b.question.kind === 'order' ? shuffleItems(b.question, random) : shuffleChoices(b.question, random),
  }));
}

/** 1 問の答え。答える前に時間が切れた問題は undefined (不正解として数える) */
export type ExamAnswer = { correct: boolean; code: number };

/** 区分ごとの正答 */
export type SectionScore = { key: string; name: string; title: string; correct: number; total: number; rate: number };
/** 本編の週ごとの正答 */
export type WeekScore = SectionScore & { week: ExamWeek };

/** 試験の採点の結果 (区分ごと) */
export type ExamSpecResult = {
  correct: number;
  total: number;
  rate: number;
  passed: boolean;
  /** 時間が切れて終わったか */
  timeUp: boolean;
  /** 答えずに終わった数 */
  unanswered: number;
  bySection: SectionScore[];
  /** 正答率がいちばん低い区分 (同じなら先の区分)。全部の区分が満点なら null */
  weakest: SectionScore | null;
};

/** 本編の採点の結果。区分ごとの正答を週でも引ける (byWeek・weakest.week) */
export type ExamResult = Omit<ExamSpecResult, 'weakest'> & { byWeek: WeekScore[]; weakest: WeekScore | null };

const rateOf = (correct: number, total: number) => (total > 0 ? correct / total : 0);

/** 試験をまとめて採点する。答えていない問題は不正解 */
export function gradeExamFor(spec: ExamSpec, items: readonly ExamQuestionItem[], answers: readonly (ExamAnswer | undefined)[], timeUp: boolean): ExamSpecResult {
  const correct = items.filter((_, i) => answers[i]?.correct === true).length;
  const total = items.length;
  const unanswered = items.filter((_, i) => answers[i] === undefined).length;
  const bySection = spec.sections
    .map(({ key, name, title }) => {
      const idx = items.map((it, i) => (it.section === key ? i : -1)).filter((i) => i >= 0);
      const c = idx.filter((i) => answers[i]?.correct === true).length;
      return { key, name, title, correct: c, total: idx.length, rate: rateOf(c, idx.length) };
    })
    .filter((w) => w.total > 0);
  const weakest = bySection.reduce<SectionScore | null>((low, w) => (w.rate < 1 && (low === null || w.rate < low.rate) ? w : low), null);
  const rate = rateOf(correct, total);
  return { correct, total, rate, passed: total > 0 && rate >= PASS_MARK, timeUp, unanswered, bySection, weakest };
}

/** 本編の模擬試験をまとめて採点する。答えていない問題は不正解 */
export function gradeExam(items: readonly ExamQuestionItem[], answers: readonly (ExamAnswer | undefined)[], timeUp: boolean): ExamResult {
  const r = gradeExamFor(MAIN_EXAM, items, answers, timeUp);
  const toWeek = (s: SectionScore): WeekScore => ({ ...s, week: Number(s.key) as ExamWeek });
  return { ...r, byWeek: r.bySection.map(toWeek), weakest: r.weakest && toWeek(r.weakest) };
}

/** 読み直すレッスン: いちばん低い区分 (本編は週の数でも渡せる) で、間違えた (答えなかった) 問題のあるレッスン (問題データの順) */
export function lessonsToReread(items: readonly ExamQuestionItem[], answers: readonly (ExamAnswer | undefined)[], section: string | ExamWeek, lessons: readonly Lesson[]): Lesson[] {
  const key = String(section);
  const ids = new Set(items.filter((it, i) => it.section === key && answers[i]?.correct !== true).map((it) => it.lesson.id));
  return lessons.filter((l) => ids.has(l.id));
}

/** その回 (runId) をもう記録したか */
export const isRecordedRun = (p: Progress, runId: string | undefined): boolean =>
  runId !== undefined && EXAM_SPECS.some((spec) => examRecords(p, spec).some((e) => e.runId === runId));

/**
 * 結果を記録に残す。問題ごとの答えは復習の予定に入れ (間違えた・答えなかった問題は翌日)、正解 1 問ごとに XP を足して連続日数を進め、
 * 回の記録をその試験の欄 (spec.record) の新しい順の先頭に足す (MAX_EXAM_RECORDS 回まで)。runId を渡すと記録に残し、同じ回をもう記録していれば何もしない
 * (2 つのタブや effect の 2 回の呼び出しで、同じ回を 2 回記録しない)
 */
export function recordExam(
  p: Progress,
  items: readonly ExamQuestionItem[],
  answers: readonly (ExamAnswer | undefined)[],
  result: Pick<ExamSpecResult, 'correct' | 'total' | 'timeUp'>,
  now: Date,
  runId?: string,
  spec: ExamSpec = MAIN_EXAM,
): Progress {
  if (isRecordedRun(p, runId)) return p;
  let next = p;
  items.forEach((it, i) => {
    // 答えずに終わった問題は不正解として復習に入れるが、その日に答えた数 (カレンダー) には数えない
    next = recordAnswer(next, it.question.id, answers[i]?.correct === true, now, { answered: answers[i] !== undefined });
  });
  next = completeReview(next, result.correct * XP_PER_CORRECT, now);
  const rec: ExamRecord = {
    at: now.toISOString(),
    correct: result.correct,
    total: result.total,
    timeUp: result.timeUp,
    ...(runId !== undefined ? { runId } : {}),
  };
  return { ...next, [spec.record]: [rec, ...examRecords(p, spec)].slice(0, MAX_EXAM_RECORDS) };
}

/** 答えた問題の数 (位置ごとの答えのうち、答えのある数) */
export const answeredCount = (answers: readonly (ExamAnswer | undefined)[]): number => answers.filter((a) => a !== undefined).length;

/** 問題番号の一覧の 1 つの状態 (未回答・回答済み) と、見直しの印 */
export type ExamSlot = { index: number; answered: boolean; marked: boolean };
export function examSlots(total: number, answers: readonly (ExamAnswer | undefined)[], marks: readonly number[]): ExamSlot[] {
  return Array.from({ length: total }, (_, i) => ({ index: i, answered: answers[i] !== undefined, marked: marks.includes(i) }));
}

/** 印を付け外しする (付いていれば外し、無ければ付ける) */
export const toggleMark = (marks: readonly number[], i: number): number[] => (marks.includes(i) ? marks.filter((m) => m !== i) : [...marks, i].sort((a, b) => a - b));

/** 答えたあとに出す問題: 次の位置。最後の問題のあとは null (採点の前の確かめへ) */
export const nextIndex = (index: number, total: number): number | null => (index + 1 < total ? index + 1 : null);

/** 残りの時間 (ミリ秒) を「mm:ss」にする。0 より小さければ 00:00 */
export function formatClock(ms: number): string {
  const s = Math.max(0, Math.ceil(ms / 1000));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

/** 回の記録が合格か (今の合格の線 PASS_MARK で数える。記録は合否を持たない) */
export const isPassed = (r: Pick<ExamRecord, 'correct' | 'total'>) => r.total > 0 && r.correct / r.total >= PASS_MARK;

/** 正しい答えの文 (結果の一覧に出す)。穴埋めは模範解答、4 択は選択肢の文、並べ替えは正しい順 */
export function expectedText(q: Question): string {
  if (q.kind === 'command' || q.kind === 'http') return q.blanks.map((b) => b.answers[0]).join(' / ');
  if (q.kind === 'choice') return q.choices.find((c) => c.id === q.answer)?.text ?? '';
  if (q.kind === 'order') return q.answer.map((id) => q.items.find((it) => it.id === id)?.text ?? id).join(' → ');
  if (q.kind === 'number') return `${q.answer}${q.unit ?? ''}`;
  if (q.kind === 'free') return q.modelAnswer;
  return q.expected;
}

/** 種から決まる乱数 (mulberry32)。同じ種なら同じ並びを返す */
export function seededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * 模擬試験の出題に使う乱数。URL に ?seed=<整数> があればその種で決まる乱数 (検査で出題を固定するため)、無ければ Math.random。
 * 本番の画面からは種を付けるリンクを出さない
 */
export function examRandom(search: string): () => number {
  const raw = new URLSearchParams(search).get('seed');
  return raw !== null && /^\d{1,10}$/.test(raw) ? seededRandom(Number(raw)) : Math.random;
}

/**
 * 途中の回 (出題・答え・期限・今の位置・見直しの印) を残す形にする。答えは問題の位置ごとに並べ、答えていない位置は null。
 * 最後の答えより後ろの null は残さない
 */
export function toSavedExam(
  items: readonly ExamQuestionItem[],
  answers: readonly (ExamAnswer | undefined)[],
  deadline: number,
  runId: string,
  { index, marks = [] }: { index?: number; marks?: readonly number[] } = {},
): SavedExam {
  let last = -1;
  for (let i = 0; i < Math.min(answers.length, items.length); i++) if (answers[i] !== undefined) last = i;
  const out: SavedExam = {
    v: 2,
    runId,
    items: items.map(({ question: q }) => (q.kind === 'choice' ? { id: q.id, order: q.choices.map((c) => c.id) } : q.kind === 'order' ? { id: q.id, order: q.items.map((it) => it.id) } : { id: q.id })),
    answers: Array.from({ length: last + 1 }, (_, i) => {
      const a = answers[i];
      return a ? { correct: a.correct, code: a.code } : null;
    }),
    deadline,
    marks: [...new Set(marks)].filter((m) => Number.isInteger(m) && m >= 0 && m < items.length).sort((a, b) => a - b),
  };
  if (index !== undefined) out.index = index;
  return out;
}

const isPermutation = (ids: unknown, of: readonly string[]) =>
  Array.isArray(ids) && ids.length === of.length && ids.every((id) => typeof id === 'string') && new Set(ids).size === of.length && of.every((id) => ids.includes(id));

/**
 * 残した途中の回を、出題の元 (examBank) と突き合わせて読み直す。形が違う・問題データから消えた問題がある・
 * 同じ問題が 2 回ある・選択肢や項目の並びが今の問題と合わない・答えが問題の数より多い、のどれかなら null (最初から)。
 * answers は位置ごと (答えていない位置は undefined)。index は今の位置 (古い保存は答えた数。最後の問題を超えない)、marks は見直しの印
 */
export type RestoredExam<T extends ExamQuestionItem = ExamItem> = { runId: string; items: T[]; answers: (ExamAnswer | undefined)[]; deadline: number; index: number; marks: number[] };

/** spec は試験 (問題の数の上限に使う。既定は本編) */
export function fromSavedExam<T extends ExamQuestionItem>(raw: unknown, bank: readonly T[], spec: ExamSpec = MAIN_EXAM): RestoredExam<T> | null {
  if (typeof raw !== 'object' || raw === null) return null;
  const r = raw as Partial<Record<keyof SavedExam, unknown>>;
  // v は 1 (前の版の形。鍵 gantlo.exam.v1 から移したもの) か 2
  if ((r.v !== 1 && r.v !== 2) || typeof r.runId !== 'string' || r.runId === '' || r.runId.length > 64 || !Array.isArray(r.items) || !Array.isArray(r.answers) || typeof r.deadline !== 'number' || !Number.isFinite(r.deadline)) return null;
  // 答えは問題の数まで (全部に答えて採点の前の確かめにいる回もある)
  if (r.items.length === 0 || r.items.length > examTotal(spec) || r.answers.length > r.items.length) return null;
  const byId = new Map(bank.map((b) => [b.question.id, b]));
  const items: T[] = [];
  const seen = new Set<string>();
  for (const it of r.items as unknown[]) {
    const id = (it as SavedExamItem | null)?.id;
    if (typeof id !== 'string' || seen.has(id)) return null;
    seen.add(id);
    const b = byId.get(id);
    if (!b) return null;
    const q = b.question;
    const order = (it as SavedExamItem).order;
    if (q.kind === 'choice') {
      if (!isPermutation(order, q.choices.map((c) => c.id))) return null;
      items.push({ ...b, question: { ...q, choices: order!.map((cid) => q.choices.find((c) => c.id === cid)!) } });
    } else if (q.kind === 'order') {
      if (!isPermutation(order, q.items.map((x) => x.id))) return null;
      items.push({ ...b, question: { ...q, items: order!.map((oid) => q.items.find((x) => x.id === oid)!) } });
    } else items.push(b);
  }
  const answers: (ExamAnswer | undefined)[] = [];
  for (const a of r.answers as unknown[]) {
    if (a === null) {
      answers.push(undefined);
      continue;
    }
    const x = a as Partial<ExamAnswer> | null;
    if (typeof x?.correct !== 'boolean' || typeof x.code !== 'number' || !Number.isInteger(x.code)) return null;
    answers.push({ correct: x.correct, code: x.code });
  }
  const n = items.length;
  const index = Number.isInteger(r.index) && (r.index as number) >= 0 && (r.index as number) < n ? (r.index as number) : Math.min(answers.length, n - 1);
  const marks = Array.isArray(r.marks) ? [...new Set(r.marks.filter((m): m is number => Number.isInteger(m) && m >= 0 && m < n))].sort((a, b) => a - b) : [];
  return { runId: r.runId, items, answers, deadline: r.deadline, index, marks };
}

/**
 * 途中の回を読む。無い・読めない・形が違うときは null (壊れた中身は消して、次から最初の画面にする)。
 * progress を渡すと、もう記録した回 (別のタブで採点した回など) の保存も捨てる。spec の保存のキーだけを読む (本編のキーのときだけ前の版の鍵から移す)
 */
export function loadExamRun<T extends ExamQuestionItem>(bank: readonly T[], storage: ExamStorage | undefined = safeLocalStorage(), progress?: Progress, spec: ExamSpec = MAIN_EXAM): RestoredExam<T> | null {
  if (!storage) return null;
  const key = spec.saveKey;
  try {
    if (key === EXAM_SAVE_KEY) migrateExamSave(storage);
    const text = storage.getItem(key);
    if (!text) return null;
    const run = fromSavedExam(JSON.parse(text), bank, spec);
    if (!run || (progress && isRecordedRun(progress, run.runId))) {
      storage.removeItem(key);
      return null;
    }
    return run;
  } catch {
    // JSON として読めない中身も消す
    try {
      storage.removeItem(key);
    } catch {
      // 消せない環境では次も読めずに最初の画面になる
    }
    return null;
  }
}

/**
 * 期限を過ぎた途中の回を、時間切れとして採点して記録する。同じ回をもう記録していれば記録は変えない (何回呼んでも 1 件)。
 * 画面 (Exam.tsx) は開いたとき・続きの案内の間に期限が来たとき・案内から新しく始めるときに呼ぶ
 */
export function recordExpiredRun(p: Progress, run: RestoredExam<ExamQuestionItem>, now: Date, spec: ExamSpec = MAIN_EXAM): { progress: Progress; result: ExamSpecResult } {
  const result = gradeExamFor(spec, run.items, run.answers, true);
  return { progress: recordExam(p, run.items, run.answers, result, now, run.runId, spec), result };
}
