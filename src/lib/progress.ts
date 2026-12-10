// 進捗はブラウザの localStorage の 1 つのキーに JSON で置く。サーバーには送らない。
// 関数は保存先と今の時刻を引数で受け取り、テストで差し替えられるようにする。
import { COURSES, type CourseId } from './route';

export const STORAGE_KEY = 'gantlo.v1';

export type LessonRecord = { done: boolean; best: number; at: string };
/**
 * 問題ごとの記録。復習の予定 (nextReview、手元の日付) があるものが復習の対象。
 * stage は復習で続けて正解した回数 (0〜2)。予定の計算は recordAnswer
 */
export type AnswerRecord = { right: number; wrong: number; last: string; stage?: number; nextReview?: string; inRow?: number };

/** 続けて正解した回数 (inRow) を残す上限。到達 (lib/mastery.ts) は 2 回で頭打ちなので、それより大きい数は要らない */
export const MAX_IN_ROW = 9;

/**
 * 直近で続けて正解した回数。記録に inRow があればそれを、無い古い記録は回数と復習の段階から推す:
 * 一度も間違えていなければ正解の回数、一度も正解していなければ 0、間違えたあと卒業していれば (予定が無い) 2、
 * 復習の途中なら段階 (予定の日以降に続けて正解した数)。段階 0 は直近が誤りとみなす (予定の日より前の正解は段階を動かさず、区別できない)
 */
export function inRowOf(a: AnswerRecord | undefined): number {
  if (!a) return 0;
  if (a.inRow !== undefined) return a.inRow;
  if (a.wrong === 0) return Math.min(a.right, MAX_IN_ROW);
  if (a.right === 0) return 0;
  if (a.nextReview === undefined) return 2;
  return a.stage ?? 0;
}

/** 模擬試験の 1 回の記録。at は終えた時刻 (ISO)、timeUp は時間が切れて終わったか */
/** 模擬試験の回の記録。runId は採点した回の id (同じ回を 2 回記録しないため。途中の回の保存 gantlo.exam.v2・gantlo.test-exam.v1 と同じ id) */
export type ExamRecord = { at: string; correct: number; total: number; timeUp: boolean; runId?: string };
/**
 * 試験ごとの回の記録の欄。本編の模擬試験は exams、テスト設計の模擬試験は testExams、アーキテクチャの模擬試験は archExams。
 * 欄を一番外で分けるのは、新しい欄を知らない古い版のタブが保存しても、一番外の知らない欄として残るため
 * (回の中に印を置くと、古い版の読み直しが印を落とし、テスト設計の回が本編の回に混ざる)
 */
export type ExamField = 'exams' | 'testExams' | 'archExams';

/** 復習の間隔 (日)。間違えたら翌日、復習で続けて正解するたびに 3 日後・7 日後 */
export const REVIEW_INTERVALS = [1, 3, 7] as const;

/**
 * 計画: 学ぶコースを学ぶ順に並べたものと、おおよその予定 (R-20)。期限は持たない。
 * start は予定の開始日 (端末の日付)。days はコースごとに本人が直した目安の日数で、直していないコースは持たない
 * (レッスン数から決まる既定の日数は src/lib/schedule.ts で数える。問題が増えれば既定も伸びる)。
 * どちらも無い古い記録は、schedule.ts が既定で補う
 */
export type Plan = { courses: CourseId[]; start?: string; days?: Partial<Record<CourseId, number>> };

/** 直せる目安の日数の範囲 (1 日〜1 年。整数) */
export const MIN_COURSE_DAYS = 1;
export const MAX_COURSE_DAYS = 365;
export const isCourseDays = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= MIN_COURSE_DAYS && v <= MAX_COURSE_DAYS;

/** 設定。無ければ既定の値を使う */
/**
 * ガントチャートの表示する期間 (R-21)。全体・今日から 2 週・今日から 1 か月・日付の指定 (from〜to、両端を含む)。
 * 表示の好みなので計画 (plan) ではなく設定 (profile) に置き、選んだらすぐ保存する
 */
export type GanttView = { kind: 'all' } | { kind: '2w' } | { kind: '1m' } | { kind: 'range'; from: string; to: string };
export const GANTT_VIEW_KINDS = ['all', '2w', '1m', 'range'] as const;

/** 画面の色。端末に合わせる (system)・ライト・ダーク。既定は DEFAULT_COLOR_MODE (選んでいない人の見た目は、ライトができる前と同じダーク) */
export type ColorMode = 'system' | 'light' | 'dark';
export const COLOR_MODES: readonly ColorMode[] = ['system', 'light', 'dark'];
export const DEFAULT_COLOR_MODE: ColorMode = 'dark';

/** weeklyGoalDays は週に学ぶ日の目標 (1〜7)。既定は無く、決めるまで持たない。colorMode は既定 (dark) なら持たない */
export type Profile = { dailyGoalXp?: number; ganttView?: GanttView; weeklyGoalDays?: number; colorMode?: ColorMode };

export const isWeeklyGoal = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 1 && v <= 7;

/**
 * 休みの札 (連続日数を 1 日空いても切らない札)。count は持っている数 (0〜MAX_FREEZES)、toward は次の札までに学んだ日の数 (0〜6)、
 * used は札を使った日 (新しい順に MAX_FREEZE_LOG 日まで)。無い記録 (古い記録) は学んだ日の数から数える (freezeState)
 */
export type Freeze = { count: number; toward: number; used: string[] };
export const MAX_FREEZES = 2;
/** 札 1 個に要る学んだ日の数 */
export const FREEZE_EVERY = 7;
export const MAX_FREEZE_LOG = 10;

/**
 * 指定できる期間の長さの上限 (両端を含む日数)。2 年 (うるう年を含む 731 日)。
 * 年の打ち間違い (2026 → 3026 など) や読み込んだ記録で何百年もの軸になると、目盛りと線が何万本にもなって画面が固まるため
 */
export const MAX_RANGE_DAYS = 731;

/** 指定の期間の両端を含む日数。暦の日付どうしを UTC の 0 時に置いて数える */
export function rangeDays(from: string, to: string): number {
  const utc = (d: string) => {
    const [y, m, day] = d.split('-').map(Number);
    return Date.UTC(y, m - 1, day);
  };
  return Math.round((utc(to) - utc(from)) / 86_400_000) + 1;
}

/** 指定の期間の誤り。日付が空か実在しない (empty)・終わりが始まりより前 (order)・2 年を超える (long)。正しければ null */
export function rangeProblem(from: unknown, to: unknown): 'empty' | 'order' | 'long' | null {
  if (!isValidDay(from) || !isValidDay(to)) return 'empty';
  if (from > to) return 'order';
  if (rangeDays(from, to) > MAX_RANGE_DAYS) return 'long';
  return null;
}

/** 読んだ値が表示する期間の形か。range は rangeProblem の無いものだけ (2 年を超えるものは落とし、全体に戻す) */
export function normalizeGanttView(v: unknown): GanttView | null {
  if (!isObject(v)) return null;
  if (v.kind === 'all' || v.kind === '2w' || v.kind === '1m') return { kind: v.kind };
  if (v.kind === 'range' && rangeProblem(v.from, v.to) === null) return { kind: 'range', from: v.from as string, to: v.to as string };
  return null;
}

/** 1 日の目標の XP の既定と選べる値 */
export const DEFAULT_GOAL_XP = 30;
export const GOAL_CHOICES = [10, 20, 30, 50] as const;

export type Progress = {
  v: 1;
  profile?: Profile;
  plan?: Plan;
  streak: { count: number; lastDay: string | null };
  xp: { total: number; byDay: Record<string, number> };
  lessons: Record<string, LessonRecord>;
  answers: Record<string, AnswerRecord>;
  /** 模擬試験の記録 (新しい順)。一度も受けていなければ無い */
  exams?: ExamRecord[];
  /** テスト設計の模擬試験の記録 (新しい順)。一度も受けていなければ無い */
  testExams?: ExamRecord[];
  /** アーキテクチャの模擬試験の記録 (新しい順)。一度も受けていなければ無い */
  archExams?: ExamRecord[];
  /** 休みの札。無ければ学んだ日の数から数える (freezeState) */
  freeze?: Freeze;
  /**
   * 日ごとに答えた (採点した) 問題の数 (端末の日付 → 数)。カレンダー (lib/calendar.ts) の濃さに使う。
   * この欄ができる前の日は数が無く、学んだ日 (xp.byDay) だけが分かる
   */
  answered?: Record<string, number>;
};

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem'>;

export function emptyProgress(): Progress {
  return { v: 1, streak: { count: 0, lastDay: null }, xp: { total: 0, byDay: {} }, lessons: {}, answers: {} };
}

/** 端末の時刻での日付 (YYYY-MM-DD) */
export function dayKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

export function addDays(day: string, n: number): string {
  const [y, m, d] = day.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d + n));
}

function isObject(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

const isCount = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0;

/** 実在する日付 (YYYY-MM-DD) か。2027-02-31 のようなものは偽 */
export function isValidDay(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const [y, m, d] = v.split('-').map(Number);
  return dayKey(new Date(y, m - 1, d)) === v;
}

/** 値を 1 つずつ確かめ、形の合うものだけ残す (読み込んだファイルや壊れた localStorage で画面が落ちないように) */
function cleanRecords<T>(raw: unknown, clean: (v: Record<string, unknown>) => T | null): Record<string, T> {
  const out: Record<string, T> = {};
  if (!isObject(raw)) return out;
  for (const [key, value] of Object.entries(raw)) {
    // __proto__ などの鍵に代入すると、記録の prototype を差し替えてしまう (R-015)
    if (!isObject(value) || UNSAFE_KEYS.has(key)) continue;
    const c = clean(value);
    if (c !== null) out[key] = c;
  }
  return out;
}

/** 模擬試験の記録を残す回の数 (試験の欄ごとに、新しいものから)。読み込みと記録 (src/lib/exam.ts の recordExam) の両方で使う */
export const MAX_EXAM_RECORDS = 20;

const COURSE_IDS: readonly string[] = COURSES.map((c) => c.id);

/** 進捗の一番外の、この版が知っている欄 */
const KNOWN_FIELDS = new Set(['v', 'streak', 'xp', 'lessons', 'answers', 'exams', 'testExams', 'archExams', 'profile', 'plan', 'freeze', 'answered']);
/** 写すと Object の中身に触る鍵 */
const UNSAFE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

/**
 * 模擬試験の回の記録の欄を読む。形の合う回だけ、正答数が問題の数を超えないものを、新しい順のまま MAX_EXAM_RECORDS 回まで残す。
 * 配列でないか、残る回が無ければ undefined (欄を持たない)
 */
function normalizeExamRecords(raw: unknown): ExamRecord[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const exams = raw.flatMap((e): ExamRecord[] => {
    if (!isObject(e) || typeof e.at !== 'string' || !Number.isFinite(Date.parse(e.at)) || !isCount(e.correct) || !isCount(e.total)) return [];
    const total = Math.floor(e.total);
    const correct = Math.floor(e.correct);
    if (total <= 0 || correct > total) return [];
    return [{ at: e.at, correct, total, timeUp: e.timeUp === true, ...(typeof e.runId === 'string' && e.runId.length <= 64 ? { runId: e.runId } : {}) }];
  });
  return exams.length > 0 ? exams.slice(0, MAX_EXAM_RECORDS) : undefined;
}

/** JSON から読んだものを、欠けや形の違いを埋めた進捗にする。v が 1 でなければ null */
export function normalizeProgress(raw: unknown): Progress | null {
  if (!isObject(raw) || raw.v !== 1) return null;
  const streak = isObject(raw.streak) ? raw.streak : {};
  const xp = isObject(raw.xp) ? raw.xp : {};
  const byDay: Record<string, number> = {};
  if (isObject(xp.byDay)) {
    for (const [day, v] of Object.entries(xp.byDay)) if (isValidDay(day) && isCount(v)) byDay[day] = v;
  }
  const out: Progress = {
    v: 1,
    streak: {
      count: isCount(streak.count) ? Math.floor(streak.count) : 0,
      lastDay: isValidDay(streak.lastDay) ? streak.lastDay : null,
    },
    xp: { total: isCount(xp.total) ? xp.total : 0, byDay },
    lessons: cleanRecords(raw.lessons, (v) =>
      v.done === true ? { done: true, best: isCount(v.best) ? Math.min(v.best, 1) : 0, at: typeof v.at === 'string' ? v.at : '' } : null,
    ),
    answers: cleanRecords(raw.answers, (v) => {
      const a: AnswerRecord = {
        right: isCount(v.right) ? Math.floor(v.right) : 0,
        wrong: isCount(v.wrong) ? Math.floor(v.wrong) : 0,
        last: typeof v.last === 'string' ? v.last : '',
      };
      if (isValidDay(v.nextReview)) {
        a.nextReview = v.nextReview;
        a.stage = isCount(v.stage) ? Math.min(Math.floor(v.stage), REVIEW_INTERVALS.length - 1) : 0;
      }
      if (isCount(v.inRow)) a.inRow = Math.min(Math.floor(v.inRow), MAX_IN_ROW);
      return a;
    }),
  };
  for (const field of ['exams', 'testExams', 'archExams'] as const) {
    const records = normalizeExamRecords(raw[field]);
    if (records) out[field] = records;
  }
  if (isObject(raw.profile)) {
    const goal = raw.profile.dailyGoalXp as number | undefined;
    // 決めていない目標 (欄が無い) は、既定の値で埋めない (読み込んだ先の目標を消さないように)
    out.profile = goal === undefined ? {} : { dailyGoalXp: (GOAL_CHOICES as readonly number[]).includes(goal) ? goal : DEFAULT_GOAL_XP };
    const view = normalizeGanttView(raw.profile.ganttView);
    if (view) out.profile.ganttView = view;
    if (isWeeklyGoal(raw.profile.weeklyGoalDays)) out.profile.weeklyGoalDays = raw.profile.weeklyGoalDays;
    const mode = raw.profile.colorMode as ColorMode;
    if (COLOR_MODES.includes(mode) && mode !== DEFAULT_COLOR_MODE) out.profile.colorMode = mode;
  }
  if (isObject(raw.answered)) {
    const answered: Record<string, number> = {};
    for (const [day, n] of Object.entries(raw.answered)) if (isValidDay(day) && isCount(n)) answered[day] = Math.floor(n);
    if (Object.keys(answered).length > 0) out.answered = answered;
  }
  if (isObject(raw.freeze) && isCount(raw.freeze.count) && isCount(raw.freeze.toward)) {
    const used = Array.isArray(raw.freeze.used) ? raw.freeze.used.filter(isValidDay) : [];
    out.freeze = {
      count: Math.min(Math.floor(raw.freeze.count), MAX_FREEZES),
      toward: Math.min(Math.floor(raw.freeze.toward), FREEZE_EVERY - 1),
      used: [...new Set(used)].sort().reverse().slice(0, MAX_FREEZE_LOG),
    };
  }
  if (isObject(raw.plan) && Array.isArray(raw.plan.courses)) {
    // 知らないコースと重なりを落とし、順は残す
    const courses = [...new Set(raw.plan.courses.filter((c): c is CourseId => typeof c === 'string' && COURSE_IDS.includes(c)))];
    out.plan = { courses };
    // 開始日は実在する日付だけ、目安の日数は知っているコースの範囲内の整数だけ残す。期限や期間など、ほかの欄は落とす
    if (isValidDay(raw.plan.start)) out.plan.start = raw.plan.start;
    if (isObject(raw.plan.days)) {
      const days: Partial<Record<CourseId, number>> = {};
      for (const [c, n] of Object.entries(raw.plan.days)) if (COURSE_IDS.includes(c) && isCourseDays(n)) days[c as CourseId] = n;
      if (Object.keys(days).length > 0) out.plan.days = days;
    }
  }
  // 一番外の欄の並びは、読んだ記録の並びのままにする (欄は記録が作られた順に並ぶので、読み直しても
  // localStorage の中身・書き出したファイルと同じ文字列になる)。読んだ記録に無い欄は後ろ
  // 自分の持つ鍵だけを見る (読み込むファイルの __proto__・constructor などで Object の中身を写さない)
  // 知らない欄 (これから足す欄。新しい版の JS が書いたもの) は捨てずに残す (古い版のタブが保存しても消えないように)。
  // ただし __proto__・constructor・prototype は写さない。形が違って落とした知っている欄は戻さない
  const keep = (k: string) => Object.hasOwn(out, k) || (!KNOWN_FIELDS.has(k) && !UNSAFE_KEYS.has(k));
  const order = [...Object.keys(raw).filter(keep), ...Object.keys(out).filter((k) => !Object.hasOwn(raw, k))];
  return Object.fromEntries(order.map((k) => [k, Object.hasOwn(out, k) ? out[k as keyof Progress] : raw[k]])) as Progress;
}

/** 書き出したファイルの中身を読む。読めない・形が違うときは null */
export function parseProgressText(text: string): Progress | null {
  try {
    return normalizeProgress(JSON.parse(text));
  } catch {
    return null;
  }
}

/** 読めない・形が違うときは初期値で始める (例外を外に出さない) */
export function loadProgress(storage: KeyValueStorage | undefined = safeLocalStorage()): Progress {
  if (!storage) return emptyProgress();
  let raw: string | null = null;
  try {
    raw = storage.getItem(STORAGE_KEY);
  } catch {
    return emptyProgress();
  }
  if (!raw) return emptyProgress();
  return parseProgressText(raw) ?? emptyProgress();
}

/** 保存できたら true。保存できない環境 (プライベートモード・容量の上限など) では false で、その場限りの記録になる */
export function saveProgress(p: Progress, storage: KeyValueStorage | undefined = safeLocalStorage()): boolean {
  if (!storage) return false;
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function safeLocalStorage(): Storage | undefined {
  try {
    return typeof window === 'undefined' ? undefined : window.localStorage;
  } catch {
    return undefined;
  }
}

/**
 * 問題ごとに正解と不正解の回数を数え、復習の予定を決める。
 * - 間違えたら (初めてでも、復習の途中でも) 翌日に復習する (段階 0)
 * - 予定の日以降に正解したら、段階を 1 つ進めて 3 日後・7 日後。7 日後の復習も正解したら予定を外す (卒業)
 * - 予定の日より前に正解しても (レッスンのやり直しなど)、予定は動かさない
 * - 復習の対象でない問題を正解しても、予定は付けない
 * 日付は端末の時刻の日付 (dayKey) で数える。時差のある所でも、利用者の手元の「今日」と「明日」になる
 */
export function recordAnswer(p: Progress, questionId: string, correct: boolean, now: Date, { answered = true }: { answered?: boolean } = {}): Progress {
  const today = dayKey(now);
  const prev = p.answers[questionId] ?? { right: 0, wrong: 0, last: '' };
  const next: AnswerRecord = {
    right: prev.right + (correct ? 1 : 0),
    wrong: prev.wrong + (correct ? 0 : 1),
    last: now.toISOString(),
    // 続けて正解した数。間違えた (模擬試験で答えなかった) ら 0 に戻す
    inRow: correct ? Math.min(inRowOf(p.answers[questionId]) + 1, MAX_IN_ROW) : 0,
  };
  if (!correct) {
    next.stage = 0;
    next.nextReview = addDays(today, REVIEW_INTERVALS[0]);
  } else if (prev.nextReview !== undefined && prev.nextReview <= today) {
    const stage = (prev.stage ?? 0) + 1;
    if (stage < REVIEW_INTERVALS.length) {
      next.stage = stage;
      next.nextReview = addDays(today, REVIEW_INTERVALS[stage]);
    }
  } else if (prev.nextReview !== undefined) {
    next.stage = prev.stage ?? 0;
    next.nextReview = prev.nextReview;
  }
  // 日ごとの答えた数 (カレンダー)。模擬試験で答えずに終わった問題 (answered: false) は数えない
  const counts = answered ? { answered: { ...p.answered, [today]: (p.answered?.[today] ?? 0) + 1 } } : {};
  return { ...p, ...counts, answers: { ...p.answers, [questionId]: next } };
}

/** 今日までに予定が来ている復習の問題の id (予定の早い順。同じ日は id の順) */
export function dueReviewIds(p: Progress, now: Date): string[] {
  const today = dayKey(now);
  return Object.entries(p.answers)
    .filter(([, a]) => a.nextReview !== undefined && a.nextReview <= today)
    .sort(([ia, a], [ib, b]) => (a.nextReview! < b.nextReview! ? -1 : a.nextReview! > b.nextReview! ? 1 : ia < ib ? -1 : ia > ib ? 1 : 0))
    .map(([id]) => id);
}

/** まだ来ていない復習のうち、いちばん近い予定の日と件数。isKnown で問題データにある id だけに絞れる */
export function upcomingReview(p: Progress, now: Date, isKnown: (id: string) => boolean = () => true): { day: string; count: number } | null {
  const today = dayKey(now);
  const days = Object.entries(p.answers)
    .filter(([id]) => isKnown(id))
    .map(([, a]) => a.nextReview)
    .filter((d): d is string => d !== undefined && d > today)
    .sort();
  if (days.length === 0) return null;
  return { day: days[0], count: days.filter((d) => d === days[0]).length };
}

/**
 * 学んだ日の数。学んだ日は、レッスン・復習・模擬試験を終えて連続日数を進めた日 (xp.byDay に日付がある日)。
 * 休みの札・週の目標・カレンダーで同じものを使う
 */
export const studiedDays = (p: Progress): string[] => Object.keys(p.xp.byDay).sort();

/** 休みの札の今の状態。記録に無ければ (古い記録)、学んだ日の数から数える (7 日ごとに 1 個、最大 2 個) */
export function freezeState(p: Progress): Freeze {
  if (p.freeze) return p.freeze;
  const n = studiedDays(p).length;
  return { count: Math.min(Math.floor(n / FREEZE_EVERY), MAX_FREEZES), toward: n % FREEZE_EVERY, used: [] };
}

/** 最後に学んだ日と今日の間で、学ばなかった日 (両端を含まない)。最後に学んだ日が無い・今日か未来なら [] */
export function missedDays(lastDay: string | null, today: string): string[] {
  if (!lastDay || lastDay >= today) return [];
  const out: string[] = [];
  for (let d = addDays(lastDay, 1); d < today; d = addDays(d, 1)) {
    out.push(d);
    // 長く空いたときに何万日も数えない (札は最大 2 個なので、3 日を超えれば足りないと分かる)
    if (out.length > MAX_FREEZES) break;
  }
  return out;
}

/**
 * 学んだ日の XP を足し、連続日数を進める (レッスンと復習と模擬試験で共通)。
 * 最後に学んだ日との間に学ばなかった日があれば、その日数分の休みの札を使って連続を保つ (足りなければ札は使わずに 1 に戻す)。
 * その日はじめて学んだら、札までの日を 1 つ進め、7 日たまれば札を 1 個足す (2 個あるときは足さずに数え直す)
 */
function addActivity(p: Progress, xpGained: number, now: Date): Progress {
  const today = dayKey(now);
  const last = p.streak.lastDay;
  const f = freezeState(p);
  let freeze: Freeze = f;
  let count: number;
  // 最後に学んだ日が今日より後 (時刻帯を西へ移って日付が戻った・時計が戻った) なら、同じ日とみなし、連続も札も動かさない
  if (last !== null && last >= today) count = Math.max(p.streak.count, 1);
  else if (last !== null && last < today) {
    const missed = missedDays(last, today);
    if (missed.length === 0) count = p.streak.count + 1;
    else if (missed.length <= f.count) {
      count = p.streak.count + 1;
      freeze = { ...f, count: f.count - missed.length, used: [...missed.reverse(), ...f.used].slice(0, MAX_FREEZE_LOG) };
    } else count = 1;
  } else count = 1;
  if (last === null || last < today) {
    const toward = freeze.toward + 1;
    freeze = toward >= FREEZE_EVERY ? { ...freeze, count: Math.min(freeze.count + 1, MAX_FREEZES), toward: 0 } : { ...freeze, toward };
  }
  return {
    ...p,
    streak: { count, lastDay: last !== null && last > today ? last : today },
    freeze,
    xp: { total: p.xp.total + xpGained, byDay: { ...p.xp.byDay, [today]: (p.xp.byDay[today] ?? 0) + xpGained } },
  };
}

/** レッスンを終えた: 完了と最高の正答率を残し、XP を足し、連続日数を進める */
export function completeLesson(
  p: Progress,
  lessonId: string,
  score: { correct: number; total: number },
  xpGained: number,
  now: Date,
): Progress {
  const rate = score.total > 0 ? score.correct / score.total : 0;
  const prev = p.lessons[lessonId];
  const lesson: LessonRecord = { done: true, best: Math.max(prev?.best ?? 0, rate), at: now.toISOString() };
  const after = addActivity(p, xpGained, now);
  return { ...after, lessons: { ...after.lessons, [lessonId]: lesson } };
}

/** 今日の復習を終えた: XP を足し、連続日数を進める (レッスンの完了は付けない) */
export function completeReview(p: Progress, xpGained: number, now: Date): Progress {
  return addActivity(p, xpGained, now);
}

export function todayXp(p: Progress, now: Date): number {
  return p.xp.byDay[dayKey(now)] ?? 0;
}

/**
 * 今日か昨日に学んでいれば続いている。2 日以上空いても、空いた日 (今日を除く) を休みの札で埋められれば続いている
 * (次に学んだときに札を使う。pendingFreezes)。埋められなければ 0
 */
export function currentStreak(p: Progress, now: Date): number {
  const today = dayKey(now);
  const last = p.streak.lastDay;
  // 今日より後 (時刻帯を西へ移った) も同じ日とみなす
  if (last !== null && (last >= today || last === addDays(today, -1))) return p.streak.count;
  return pendingFreezes(p, now) > 0 ? p.streak.count : 0;
}

/** 次に学んだときに使う休みの札の数 (昨日までに学ばなかった日で、札で埋められる数)。埋められないか空いていなければ 0 */
export function pendingFreezes(p: Progress, now: Date): number {
  const today = dayKey(now);
  const last = p.streak.lastDay;
  if (last === null || last >= addDays(today, -1)) return 0;
  const gap = missedDays(last, today).length;
  return gap <= freezeState(p).count ? gap : 0;
}

export function goalXp(p: Progress): number {
  return p.profile?.dailyGoalXp ?? DEFAULT_GOAL_XP;
}

export function setProfile(p: Progress, change: Partial<Profile>): Progress {
  // 変えない設定 (表示する期間など) は残す
  const next: Profile = { ...p.profile, ...change };
  // 既定の画面の色は持たない
  if (next.colorMode === undefined || next.colorMode === DEFAULT_COLOR_MODE) delete next.colorMode;
  return { ...p, profile: next };
}

/** 画面の色 (選んでいなければダーク) */
export function colorMode(p: Progress): ColorMode {
  return p.profile?.colorMode ?? DEFAULT_COLOR_MODE;
}

/** 記録を消す。設定と計画は残す */
export function resetProgress(p: Progress): Progress {
  const next = emptyProgress();
  if (p.profile) next.profile = { ...p.profile };
  if (p.plan) next.plan = copyPlan(p.plan);
  return next;
}

/** 計画の写し (コースの順・開始日・目安の日数をすべて写す) */
export function copyPlan(plan: Plan): Plan {
  const out: Plan = { courses: [...plan.courses] };
  if (plan.start !== undefined) out.start = plan.start;
  if (plan.days !== undefined) out.days = { ...plan.days };
  return out;
}

/** 書き出すファイルの名前 (gantlo-progress-YYYY-MM-DD.json) */
export function exportFileName(now: Date): string {
  return `gantlo-progress-${dayKey(now)}.json`;
}

/** 読み込むファイルの大きさの上限 (1 MB)。書き出したファイルはふつう数十 KB */
export const MAX_IMPORT_BYTES = 1024 * 1024;

/** 読み込みの結果。読めないときは、大きすぎる (413) か形が違う (422) かと、利用者に見せる理由を添える */
export type ImportResult = { ok: true; progress: Progress } | { ok: false; code: 413 | 422; reason: string };

/** 書き出したファイルが必ず持つ欄と、その形 (どれも JSON のオブジェクト) */
const IMPORT_FIELDS = ['streak', 'xp', 'lessons', 'answers'] as const;

/**
 * 読み込むファイルの中身を確かめる。localStorage の読み直し (loadProgress) より厳しく、
 * 書き出したファイルの形 (v が 1 で、streak・xp・lessons・answers がオブジェクト) でなければ読まない。
 * 形が合えば、中の値は normalizeProgress で 1 つずつ確かめて残す
 */
export function parseImport(text: string, bytes: number): ImportResult {
  if (bytes > MAX_IMPORT_BYTES) return { ok: false, code: 413, reason: `ファイルが大きすぎます (${formatBytes(bytes)})。読み込めるのは 1 MB までです。` };
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, code: 422, reason: 'JSON として読めません。ファイルが壊れているか、別の種類のファイルです。' };
  }
  if (!isObject(raw)) return { ok: false, code: 422, reason: 'gantlo の記録の形ではありません (一番外が JSON のオブジェクトでない)。' };
  if (raw.v !== 1) return { ok: false, code: 422, reason: 'gantlo の記録の形ではありません (版 v が 1 でない)。' };
  const missing = IMPORT_FIELDS.filter((f) => !isObject(raw[f]));
  if (missing.length > 0) return { ok: false, code: 422, reason: `gantlo の記録の形ではありません (${missing.join('・')} の欄が無いか、形が違う)。` };
  const progress = normalizeProgress(raw);
  return progress ? { ok: true, progress } : { ok: false, code: 422, reason: 'gantlo の記録の形ではありません。' };
}

function formatBytes(n: number): string {
  return n >= 1024 * 1024 ? `${(n / 1024 / 1024).toFixed(1)} MB` : `${Math.ceil(n / 1024)} KB`;
}

/**
 * 読み込んだ記録で今の記録を置き換える。書き出した端末で決めていない目標 (設定ごと) や計画は、
 * 今の端末のものを引き継ぐ (決めていないものを既定の値で上書きしない)。
 * 画面の色はこの端末の見た目の設定なので、読み込んでも今の端末の色を残す
 */
export function replaceWithImported(current: Progress, loaded: Progress): Progress {
  const next: Progress = { ...loaded };
  const profile = loaded.profile || current.profile ? { ...current.profile, ...loaded.profile } : undefined;
  const plan = loaded.plan ?? current.plan;
  if (profile) next.profile = { ...profile };
  if (plan) next.plan = copyPlan(plan);
  return next.profile ? setProfile(next, { colorMode: colorMode(current) }) : next;
}

/** 記録の中身のあらまし (読み込む前の確かめと、設定の画面に出す) */
export function progressSummary(p: Progress): string {
  const lessons = Object.values(p.lessons).filter((l) => l.done).length;
  const answers = Object.keys(p.answers).length;
  const reviews = Object.values(p.answers).filter((a) => a.nextReview !== undefined).length;
  return `完了したレッスン ${lessons} · 答えた問題 ${answers} (復習の予定 ${reviews}) · 合計 ${p.xp.total} XP`;
}
