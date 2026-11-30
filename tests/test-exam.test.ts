// テスト設計の模擬試験 (/gantlo/test-exam/。#84)。出題・採点・読み直すレッスン・保存のキー・記録の欄 (testExams)・書き出す HTML と、画面 (jsdom) を確かめる。
// 本編の模擬試験の検査は tests/exam.test.ts のまま (同じ関数を本編の定義で通す)。
import { StrictMode, act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { LESSONS } from '../src/content/index';
import type { Lesson, Question } from '../src/content/types';
import {
  EXAM_SPECS,
  MAIN_EXAM,
  TEST_EXAM,
  TEST_EXAM_BASICS,
  TEST_EXAM_TECHNIQUES,
  examBank,
  examBankFor,
  examRandom,
  examTotal,
  fromSavedExam,
  gradeExamFor,
  examRecords,
  isRecordedRun,
  lessonsToReread,
  loadExamRun,
  pickExam,
  recordExam,
  recordExpiredRun,
  seededRandom,
  toSavedExam,
  type ExamAnswer,
  type ExamQuestionItem,
} from '../src/lib/exam';
import { EXAM_SAVE_KEY, LEGACY_EXAM_SAVE_KEY, TEST_EXAM_SAVE_KEY, clearAllExamRuns, clearExamRun, saveExamRun, savedRunId } from '../src/lib/examSave';
import { XP_PER_CORRECT } from '../src/lib/grade';
import { PAGE_TITLES } from '../src/lib/pageMeta';
import { MAX_EXAM_RECORDS, STORAGE_KEY, emptyProgress, loadProgress, normalizeProgress, parseImport, resetProgress, type ExamRecord } from '../src/lib/progress';
import { lessonHref, parseRoute } from '../src/lib/route';
import { examShare } from '../src/lib/share';
import { examIntroStatus } from '../src/lib/status';
import { useProgress } from '../src/lib/useProgress';
import { sitePages } from '../src/prerender/pages';
import Exam from '../src/screens/Exam';

const right: ExamAnswer = { correct: true, code: 200 };
const wrong: ExamAnswer = { correct: false, code: 400 };
const memory = () => {
  const m = new Map<string, string>();
  return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k), m };
};

const bank = examBankFor(TEST_EXAM, LESSONS);

describe('テスト設計の模擬試験の定義', () => {
  it('道は /gantlo/test-exam/、題はメニュー・<title> の題と同じ。本編とは別の保存のキーと記録の欄', () => {
    expect(parseRoute('/gantlo/test-exam/')).toEqual({ name: 'page', page: 'test-exam' });
    for (const spec of EXAM_SPECS) expect(PAGE_TITLES[spec.page]).toBe(spec.title);
    expect(TEST_EXAM.saveKey).toBe('gantlo.test-exam.v1');
    expect(new Set([TEST_EXAM.saveKey, MAIN_EXAM.saveKey, LEGACY_EXAM_SAVE_KEY, STORAGE_KEY]).size).toBe(4);
    expect(TEST_EXAM.record).toBe('testExams');
    expect(MAIN_EXAM.record).toBe('exams');
    expect(examTotal(TEST_EXAM)).toBe(40);
    expect([TEST_EXAM_BASICS, TEST_EXAM_TECHNIQUES]).toEqual([24, 16]);
    expect(TEST_EXAM.minutes).toBe(60);
  });

  it('出題の元は初級・中級のコースの 4 択と数値入力だけで、初級は 24 問・中級は 16 問以上ある', () => {
    expect(bank.every((b) => b.question.kind === 'choice' || b.question.kind === 'number')).toBe(true);
    expect(new Set(bank.map((b) => b.lesson.course))).toEqual(new Set(['test-basics', 'test-techniques']));
    expect(bank.filter((b) => b.section === 'basics').length).toBeGreaterThanOrEqual(TEST_EXAM_BASICS);
    expect(bank.filter((b) => b.section === 'techniques').length).toBeGreaterThanOrEqual(TEST_EXAM_TECHNIQUES);
    expect(bank.every((b) => (b.section === 'basics') === (b.lesson.course === 'test-basics'))).toBe(true);
    // 数値入力がある (画面の数値入力を模擬試験で使う)
    expect(bank.some((b) => b.question.kind === 'number')).toBe(true);
  });

  it('記述・並べ替え・実習を含むレッスンでも、出題の元には 4 択と数値入力だけが入る (応用のコースは入らない)', () => {
    const q = (id: string, kind: Question['kind']) => ({ id, kind, prompt: 'p', explanation: 'e', sources: [] }) as unknown as Question;
    const fake = [
      { id: 'test-basics-x1', course: 'test-basics', title: 't', questions: [q('b-choice', 'choice'), q('b-free', 'free'), q('b-order', 'order'), q('b-lab', 'lab')] },
      { id: 'test-techniques-x1', course: 'test-techniques', title: 't', questions: [q('t-number', 'number'), q('t-free', 'free'), q('t-command', 'command')] },
      { id: 'test-practice-x1', course: 'test-practice', title: 't', questions: [q('p-choice', 'choice'), q('p-number', 'number')] },
    ] as unknown as Lesson[];
    expect(examBankFor(TEST_EXAM, fake).map((b) => [b.question.id, b.section])).toEqual([
      ['b-choice', 'basics'],
      ['t-number', 'techniques'],
    ]);
  });
});

describe('テスト設計の出題 (pickExam に TEST_EXAM を渡す)', () => {
  const pick = (seed: number) => pickExam(bank, seededRandom(seed), TEST_EXAM);

  it('40 問を、初級 24 問・中級 16 問で重ならずに選び、記述は出さない', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const items = pick(seed);
      expect(items).toHaveLength(40);
      expect(items.filter((it) => it.section === 'basics')).toHaveLength(24);
      expect(items.filter((it) => it.section === 'techniques')).toHaveLength(16);
      expect(new Set(items.map((it) => it.question.id)).size).toBe(40);
      expect(items.every((it) => it.question.kind === 'choice' || it.question.kind === 'number')).toBe(true);
    }
  });

  it('開くたびに選び直し、区分が並んだままにならない。同じ種なら同じ出題 (?seed=)', () => {
    expect(pick(1).map((it) => it.question.id)).not.toEqual(pick(2).map((it) => it.question.id));
    const sections = pick(3).map((it) => it.section);
    expect(sections).not.toEqual([...sections].sort());
    const ids = (r: () => number) => pickExam(bank, r, TEST_EXAM).map((x) => JSON.stringify(x.question));
    expect(ids(examRandom('?seed=7'))).toEqual(ids(examRandom('?seed=7')));
  });

  it('4 択の選択肢を混ぜても、正解は選択肢の中にある', () => {
    const items = pick(9);
    for (const it of items) if (it.question.kind === 'choice') expect(it.question.choices.map((c) => c.id)).toContain(it.question.answer);
    // 混ぜる: 少なくとも 1 問は、データの並びと違う
    const original = new Map(bank.map((b) => [b.question.id, b.question]));
    expect(items.some((it) => it.question.kind === 'choice' && JSON.stringify(it.question.choices) !== JSON.stringify((original.get(it.question.id) as typeof it.question).choices))).toBe(true);
  });
});

/** 初級 24 問・中級 16 問 (区分の順に並べる) */
function fakeItems(): ExamQuestionItem[] {
  return [...bank.filter((b) => b.section === 'basics').slice(0, 24), ...bank.filter((b) => b.section === 'techniques').slice(0, 16)];
}
/** 区分ごとの正解の数から答えを作る (区分の中で先頭から正解にする) */
function answersFor(items: ExamQuestionItem[], per: Record<string, number>): (ExamAnswer | undefined)[] {
  const used: Record<string, number> = {};
  return items.map((it) => {
    used[it.section] = (used[it.section] ?? 0) + 1;
    return used[it.section] <= (per[it.section] ?? 0) ? right : wrong;
  });
}

describe('テスト設計の採点 (gradeExamFor)', () => {
  const items = fakeItems();

  it('区分ごとの正答率を出し、合格の目安は 75% (30 / 40 は合格、29 / 40 は不合格)', () => {
    const r = gradeExamFor(TEST_EXAM, items, answersFor(items, { basics: 20, techniques: 10 }), false);
    expect(r.bySection.map((s) => [s.key, s.name, s.correct, s.total, s.rate])).toEqual([
      ['basics', '初級', 20, 24, 20 / 24],
      ['techniques', '中級', 10, 16, 10 / 16],
    ]);
    expect(r).toMatchObject({ correct: 30, total: 40, passed: true, unanswered: 0 });
    expect(gradeExamFor(TEST_EXAM, items, answersFor(items, { basics: 20, techniques: 9 }), false).passed).toBe(false);
  });

  it('いちばん低い区分を選び (同じなら先の区分)、全部が満点なら無い', () => {
    expect(gradeExamFor(TEST_EXAM, items, answersFor(items, { basics: 12, techniques: 15 }), false).weakest?.key).toBe('basics');
    expect(gradeExamFor(TEST_EXAM, items, answersFor(items, { basics: 23, techniques: 8 }), false).weakest?.key).toBe('techniques');
    expect(gradeExamFor(TEST_EXAM, items, answersFor(items, { basics: 18, techniques: 12 }), false).weakest?.key).toBe('basics');
    expect(gradeExamFor(TEST_EXAM, items, items.map(() => right), false).weakest).toBeNull();
  });

  it('時間切れで答えていない問題は不正解に数える', () => {
    const answers = items.map((_, i) => (i < 31 ? right : undefined));
    expect(gradeExamFor(TEST_EXAM, items, answers, true)).toMatchObject({ correct: 31, unanswered: 9, timeUp: true, passed: true });
  });

  it('読み直すレッスンは、その区分で間違えた・答えなかった問題のあるレッスンだけ (問題データの順)', () => {
    const answers = items.map((it, i) => (it.section === 'techniques' && i % 2 === 0 ? wrong : it.section === 'techniques' && i % 3 === 0 ? undefined : right));
    const want = new Set(items.filter((it, i) => it.section === 'techniques' && answers[i]?.correct !== true).map((it) => it.lesson.id));
    const got = lessonsToReread(items, answers, 'techniques', LESSONS);
    expect(got.length).toBeGreaterThan(0);
    expect(got.map((l) => l.id)).toEqual(LESSONS.filter((l) => want.has(l.id)).map((l) => l.id));
    expect(got.every((l) => l.course === 'test-techniques')).toBe(true);
  });
});

describe('テスト設計の途中の回の保存 (本編と混ざらない)', () => {
  const items = pickExam(bank, seededRandom(7), TEST_EXAM);
  const mainBank = examBank(LESSONS);
  const mainItems = pickExam(mainBank, seededRandom(7));

  it('gantlo.test-exam.v1 に置いて読み直せ、本編のキー (v2・前の版の v1) と進捗のキーには書かない', () => {
    const s = memory();
    saveExamRun(toSavedExam(items, [right, undefined, wrong], 1_800_000_000_000, 'run-t', { index: 3, marks: [1] }), s, { key: TEST_EXAM_SAVE_KEY });
    expect([...s.m.keys()]).toEqual([TEST_EXAM_SAVE_KEY]);
    expect(savedRunId(s, TEST_EXAM_SAVE_KEY)).toBe('run-t');
    expect(savedRunId(s)).toBeNull();
    const back = loadExamRun(bank, s, undefined, TEST_EXAM)!;
    expect(back.items.map((it) => it.question)).toEqual(items.map((it) => it.question));
    expect(back.items.map((it) => it.section)).toEqual(items.map((it) => it.section));
    expect(back).toMatchObject({ runId: 'run-t', answers: [right, undefined, wrong], index: 3, marks: [1] });
    // 本編の側から読んでも出てこない (本編のキーには無い)
    expect(loadExamRun(mainBank, s)).toBeNull();
    expect(s.m.has(TEST_EXAM_SAVE_KEY)).toBe(true);
  });

  it('本編とテスト設計の途中の回は同時に残せ、片方を読む・消すともう片方 (と前の版の鍵) は残る', () => {
    const s = memory();
    saveExamRun(toSavedExam(mainItems, [right], 9e15, 'run-main'), s);
    saveExamRun(toSavedExam(items, [wrong], 9e15, 'run-test'), s, { key: TEST_EXAM_SAVE_KEY });
    expect(loadExamRun(mainBank, s)?.runId).toBe('run-main');
    expect(loadExamRun(bank, s, undefined, TEST_EXAM)?.runId).toBe('run-test');
    // 前の版の鍵は本編のものなので、テスト設計の側は移さない・消さない
    s.setItem(LEGACY_EXAM_SAVE_KEY, '{}');
    expect(savedRunId(s, TEST_EXAM_SAVE_KEY)).toBe('run-test');
    loadExamRun(bank, s, undefined, TEST_EXAM);
    clearExamRun(s, TEST_EXAM_SAVE_KEY);
    expect([...s.m.keys()].sort()).toEqual([EXAM_SAVE_KEY, LEGACY_EXAM_SAVE_KEY].sort());
    saveExamRun(toSavedExam(items, [wrong], 9e15, 'run-test'), s, { key: TEST_EXAM_SAVE_KEY });
    clearExamRun(s);
    expect([...s.m.keys()]).toEqual([TEST_EXAM_SAVE_KEY]);
    // 記録を消すときは両方の試験の途中の回を消す
    saveExamRun(toSavedExam(mainItems, [right], 9e15, 'run-main'), s);
    clearAllExamRuns(s);
    expect(s.m.size).toBe(0);
  });

  it('走っている画面の残し直し (onlyIfSame) は、その試験のキーの回と比べる', () => {
    const s = memory();
    saveExamRun(toSavedExam(mainItems, [right], 1, 'same-id'), s);
    expect(saveExamRun(toSavedExam(items, [right], 1, 'same-id'), s, { onlyIfSame: true, key: TEST_EXAM_SAVE_KEY })).toBe(false);
    expect(s.m.has(TEST_EXAM_SAVE_KEY)).toBe(false);
  });

  it('テスト設計の回は本編の出題の元では読めず、本編の回もテスト設計の出題の元では読めない (問題が無いので最初から)', () => {
    expect(fromSavedExam(toSavedExam(items, [], 1, 'x'), mainBank)).toBeNull();
    expect(fromSavedExam(toSavedExam(mainItems, [], 1, 'x'), bank, TEST_EXAM)).toBeNull();
    // 問題の数は試験の数 (40) まで
    expect(fromSavedExam({ ...toSavedExam(items, [], 1, 'x'), items: [...toSavedExam(items, [], 1, 'x').items, { id: 'extra' }] }, bank, TEST_EXAM)).toBeNull();
  });
});

describe('テスト設計の回の記録 (progress の一番外の欄 testExams)', () => {
  const items = fakeItems();
  const now = new Date(2026, 10, 30, 9, 0);

  it('テスト設計の回は testExams に置き、本編の exams には書かない。間違えた問題は復習に入り、正解は XP になる', () => {
    expect([MAIN_EXAM.record, TEST_EXAM.record]).toEqual(['exams', 'testExams']);
    const answers = items.map((_, i) => (i === 0 ? wrong : i === 1 ? undefined : right));
    const result = gradeExamFor(TEST_EXAM, items, answers, false);
    const p = recordExam(emptyProgress(), items, answers, result, now, 'run-t', TEST_EXAM);
    expect(p.testExams).toEqual([{ at: now.toISOString(), correct: 38, total: 40, timeUp: false, runId: 'run-t' }]);
    expect(p.exams).toBeUndefined();
    expect(p.answers[items[0].question.id].nextReview).toBe('2026-12-01');
    expect(p.answers[items[1].question.id].nextReview).toBe('2026-12-01');
    expect(p.xp.total).toBe(38 * XP_PER_CORRECT);
    const main = recordExam(p, items, answers, result, now, 'run-m');
    expect(main.exams).toEqual([{ at: now.toISOString(), correct: 38, total: 40, timeUp: false, runId: 'run-m' }]);
    expect(main.testExams).toEqual(p.testExams);
    expect(examRecords(main, TEST_EXAM).map((e) => e.runId)).toEqual(['run-t']);
    expect(examRecords(main, MAIN_EXAM).map((e) => e.runId)).toEqual(['run-m']);
    // 期限切れの採点もテスト設計の欄に書く。同じ回は (どちらの欄にあっても) 2 回記録しない
    const run = fromSavedExam(toSavedExam(items, answers, 1, 'run-x'), bank, TEST_EXAM)!;
    const expired = recordExpiredRun(emptyProgress(), run, now, TEST_EXAM).progress;
    expect(expired.testExams?.[0]).toMatchObject({ timeUp: true, runId: 'run-x' });
    expect(expired.exams).toBeUndefined();
    expect(isRecordedRun(expired, 'run-x')).toBe(true);
    expect(recordExpiredRun(expired, run, now, TEST_EXAM).progress).toBe(expired);
  });

  it('読み直し・書き出し・読み込み (設定の画面) で testExams を残す。形の合わない回は落とす', () => {
    const testExams = [
      { at: '2026-11-30T00:00:00.000Z', correct: 30, total: 40, timeUp: false, runId: 't' },
      { at: '2026-11-29T00:00:00.000Z', correct: 41, total: 40, timeUp: false },
      'broken',
    ];
    const exams = [{ at: '2026-11-28T00:00:00.000Z', correct: 31, total: 40, timeUp: false }];
    const wantTest: ExamRecord[] = [{ at: '2026-11-30T00:00:00.000Z', correct: 30, total: 40, timeUp: false, runId: 't' }];
    const read = normalizeProgress({ ...emptyProgress(), exams, testExams })!;
    expect(read.testExams).toEqual(wantTest);
    expect(read.exams).toEqual(exams);
    const text = JSON.stringify({ ...emptyProgress(), exams, testExams });
    const imported = parseImport(text, text.length);
    expect(imported.ok && imported.progress.testExams).toEqual(wantTest);
    const again = JSON.stringify(imported.ok ? imported.progress : null);
    const back = parseImport(again, again.length);
    expect(back.ok && back.progress.testExams).toEqual(wantTest);
    expect(back.ok && back.progress.exams).toEqual(exams);
    expect(normalizeProgress({ ...emptyProgress(), testExams: { a: 1 } })?.testExams).toBeUndefined();
    expect(normalizeProgress({ ...emptyProgress(), testExams: [null] })?.testExams).toBeUndefined();
    // 記録を消すとテスト設計の回も消える
    expect(resetProgress(read).testExams).toBeUndefined();
  });

  it('回の記録は試験ごとに MAX_EXAM_RECORDS 回まで (テスト設計を続けて受けても本編の回を押し出さない)', () => {
    let p = recordExam(emptyProgress(), items, items.map(() => right), { correct: 40, total: 40, timeUp: false }, now, 'main-1');
    for (let i = 0; i < MAX_EXAM_RECORDS + 3; i++) p = recordExam(p, items, items.map(() => wrong), { correct: 0, total: 40, timeUp: false }, new Date(2026, 11, 1 + i), `t-${i}`, TEST_EXAM);
    expect(p.testExams).toHaveLength(MAX_EXAM_RECORDS);
    expect(p.testExams?.[0].runId).toBe(`t-${MAX_EXAM_RECORDS + 2}`);
    expect(p.exams?.map((e) => e.runId)).toEqual(['main-1']);
    const many = Array.from({ length: MAX_EXAM_RECORDS + 2 }, (_, i) => ({ at: new Date(2026, 11, 1, i).toISOString(), correct: 1, total: 40, timeUp: false }));
    expect(normalizeProgress({ ...emptyProgress(), testExams: many })?.testExams).toHaveLength(MAX_EXAM_RECORDS);
  });
});

describe('テスト設計の模擬試験の文と書き出す HTML', () => {
  it('始める前の状態・共有の文は、テスト設計の範囲とページの URL (本編の文は変えない)', () => {
    expect(examIntroStatus(40, 60, TEST_EXAM.scope).ja).toBe('テスト設計の初級と中級から 40 問、制限時間は 60 分です');
    expect(examIntroStatus(40, 60).ja).toBe('本編 4 週から 40 問、制限時間は 60 分です');
    expect(examShare(30, 40, TEST_EXAM.page, TEST_EXAM.title)).toEqual({ text: 'gantlo のテスト設計の模擬試験で 40 問中 30 問正解しました (75%)', url: 'https://maco165.github.io/gantlo/test-exam/' });
  });

  it('書き出すページは検索に載せ (本編の模擬試験と同じ)、形式と区分ごとの範囲のレッスンへのリンクを書く', () => {
    const pages = sitePages();
    const page = pages.find((p) => p.path === 'test-exam/')!;
    const main = pages.find((p) => p.path === 'exam/')!;
    expect(page).toBeDefined();
    expect(page.noindex).toBe(main.noindex);
    expect(page.title).toBe('テスト設計の模擬試験 | gantlo');
    expect(page.description).toContain('目安');
    const doc = new DOMParser().parseFromString(page.body, 'text/html');
    const text = doc.body.textContent ?? '';
    for (const s of ['40 問', '60 分', '75%', '初級から 24 問', '中級から 16 問', '合格の目安', '区分ごとの正答率', '数値入力']) expect(text, s).toContain(s);
    // パンくず: ホーム › テスト設計の模擬試験 (今のページは文字だけ)
    expect([...doc.querySelectorAll('nav a')].map((x) => x.textContent)).toEqual(['ホーム']);
    expect(doc.querySelector('nav')?.textContent).toContain('テスト設計の模擬試験');
    const links = [...doc.querySelectorAll('h3 + ul a')].map((x) => x.getAttribute('href'));
    expect(links).toEqual(LESSONS.filter((l) => l.course === 'test-basics' || l.course === 'test-techniques').map((l) => lessonHref(l.id)));
  });
});

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('テスト設計の模擬試験の画面 (jsdom)', () => {
  let host: HTMLElement;
  let root: Root;
  beforeEach(() => {
    window.matchMedia ??= ((query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList) as typeof window.matchMedia;
    localStorage.clear();
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });
  const text = (sel: string) => host.querySelector(sel)?.textContent ?? '';
  function Probe() {
    const [p, update] = useProgress();
    return createElement(StrictMode, null, createElement(Exam, { progress: p, updateProgress: update, spec: 'test' }));
  }
  const wait = async (done: () => boolean) => {
    for (let i = 0; i < 100 && !done(); i++) await act(async () => new Promise((r) => setTimeout(r, 20)));
  };

  it('始める前は題・範囲 (初級 24 問・中級 16 問)・本編の回を出さないこれまでの回', async () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...emptyProgress(), exams: [{ at: '2026-11-29T00:00:00.000Z', correct: 31, total: 40, timeUp: false }] }));
    await act(async () => root.render(createElement(Probe)));
    expect(host.querySelector('h1')?.textContent).toBe('テスト設計の模擬試験');
    const t = host.textContent ?? '';
    expect(t).toContain('初級 · ');
    expect(t).toContain('24 問');
    expect(t).toContain('16 問');
    expect(t).toContain('まだ受けていません');
    expect(t).not.toContain('31 / 40');
  });

  it('テスト設計のキーの途中の回を続きから解け、期限切れならテスト設計の回として記録する。本編のキーは触らない', async () => {
    const items = pickExam(bank, seededRandom(3), TEST_EXAM);
    const mainSaved = JSON.stringify(toSavedExam(pickExam(examBank(LESSONS), seededRandom(3)), [right], Date.now() + 60_000, 'run-main'));
    localStorage.setItem(EXAM_SAVE_KEY, mainSaved);
    saveExamRun(toSavedExam(items, [right], Date.now() + 30 * 60_000, 'run-now'), undefined, { key: TEST_EXAM_SAVE_KEY });
    await act(async () => root.render(createElement(Probe)));
    await wait(() => host.querySelector('[data-testid="exam-resume"]') !== null);
    expect(text('.status__code')).toBe('206');
    expect(host.querySelector('h1')?.textContent).toBe('テスト設計の模擬試験の続き');
    const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    await act(async () => button('続きから解く')!.click());
    expect(host.querySelector('[data-testid="exam-run"]')?.getAttribute('data-question')).toBe(items[1].question.id);
    await act(async () => root.unmount());

    // 期限切れ
    root = createRoot(host);
    saveExamRun(toSavedExam(items, [right, wrong], Date.now() - 1000, 'run-old'), undefined, { key: TEST_EXAM_SAVE_KEY });
    await act(async () => root.render(createElement(Probe)));
    await wait(() => text('.status__code') === '408');
    expect(text('.status__code')).toBe('408');
    expect(host.textContent).toContain('区分ごとの正答率');
    expect(loadProgress().testExams?.[0]).toMatchObject({ runId: 'run-old', timeUp: true, correct: 1, total: 40 });
    expect(loadProgress().exams).toBeUndefined();
    expect(localStorage.getItem(TEST_EXAM_SAVE_KEY)).toBeNull();
    expect(localStorage.getItem(EXAM_SAVE_KEY)).toBe(mainSaved);
  });

  it('数値入力の問題は模擬試験の形で出し (正誤を見せず次へ)、整数でなければ 422 で進めない', async () => {
    const items = pickExam(bank, seededRandom(3), TEST_EXAM);
    const at = items.findIndex((it) => it.question.kind === 'number');
    expect(at).toBeGreaterThanOrEqual(0);
    saveExamRun(toSavedExam(items, [], Date.now() + 30 * 60_000, 'run-n', { index: at }), undefined, { key: TEST_EXAM_SAVE_KEY });
    await act(async () => root.render(createElement(Probe)));
    await wait(() => host.querySelector('[data-testid="exam-resume"]') !== null);
    const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    await act(async () => button('続きから解く')!.click());
    expect(host.querySelector('[data-testid="exam-run"]')?.getAttribute('data-question')).toBe(items[at].question.id);
    expect(host.textContent).not.toMatch(/Claude|ChatGPT/);
    const input = host.querySelector<HTMLInputElement>('[data-testid="exam-run"] input')!;
    const setValue = async (v: string) => {
      const proto = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!;
      await act(async () => {
        proto.set!.call(input, v);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    };
    await setValue('1.5');
    await act(async () => button('POST 答えを送って次へ')!.click());
    expect(host.querySelector('[data-testid="exam-run"]')?.getAttribute('data-question')).toBe(items[at].question.id);
    expect(host.textContent).toContain('422');
    const q = items[at].question as Extract<Question, { kind: 'number' }>;
    await setValue(String(q.answer));
    await act(async () => button('POST 答えを送って次へ')!.click());
    expect(host.querySelector('[data-testid="exam-run"]')?.getAttribute('data-question')).not.toBe(items[at].question.id);
    expect(host.querySelector('[data-testid="exam-run"] section.response')).toBeNull();
    const saved = JSON.parse(localStorage.getItem(TEST_EXAM_SAVE_KEY)!);
    expect(saved.answers[at]).toEqual({ correct: true, code: 200 });
  });
});
