// アーキテクチャの模擬試験 (/gantlo/arch-exam/。#109)。問題データの数・出題・採点・保存のキー・記録の欄 (archExams) を確かめる。
// 画面と共通の動きは tests/exam.test.ts・tests/test-exam.test.ts が見る (同じ関数に定義だけを渡す)。
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/content/index';
import { TOPICS } from '../src/content/handbook';
import { ARCH_EXAM, EXAM_SPECS, MAIN_EXAM, TEST_EXAM, examBankFor, examTotal, gradeExamFor, isRecordedRun, pickExam, recordExam, seededRandom } from '../src/lib/exam';
import { ARCH_EXAM_SAVE_KEY } from '../src/lib/examSave';
import { emptyProgress, normalizeProgress } from '../src/lib/progress';
import { parseRoute } from '../src/lib/route';
import { sitePages } from '../src/prerender/pages';

const bank = examBankFor(ARCH_EXAM, LESSONS);
const own = LESSONS.filter((l) => l.course === 'architecture');

describe('アーキテクチャのコースと出題の元', () => {
  it('27 レッスン・187 問 (うち実習 5 問は出題しない) で、どのレッスンもちょうど 1 つの区分に入る', () => {
    expect(own).toHaveLength(27);
    for (const l of own) expect(ARCH_EXAM.sections.filter((x) => x.match(l)), l.id).toHaveLength(1);
    expect(own.flatMap((l) => l.questions)).toHaveLength(187);
    expect(own.flatMap((l) => l.questions).filter((q) => q.kind === 'lab')).toHaveLength(5);
    expect(bank).toHaveLength(182);
    // 区分の名前・出す数・出題の元の数・入るレッスンを、ここに固定で書いて比べる (名前やレッスンの取り違えに気づくため)
    const lessonIds = (key: string) => [...new Set(bank.filter((b) => b.section === key).map((b) => b.lesson.id.replace('architecture-', '')))].sort();
    expect(ARCH_EXAM.sections.map((x) => [x.name, x.count, bank.filter((b) => b.section === x.key).length, lessonIds(x.key)])).toEqual([
      ['システム構成と信頼性', 8, 30, ['system-l1', 'system-l2', 'system-l5', 'system-l6']],
      ['設計の方法', 10, 47, ['software-l1', 'software-l2', 'software-l3', 'software-l4', 'software-l5', 'software-l6', 'system-l4']],
      ['開発モデル', 6, 20, ['dev-l1', 'dev-l2', 'dev-l3']],
      ['データ', 8, 37, ['data-l1', 'data-l2', 'data-l3', 'data-l4', 'system-l3']],
      ['AI と MCP', 4, 28, ['ai-l1', 'ai-l2', 'ai-l3', 'ai-l4', 'ai-l5']],
      ['歴史と構造の変化', 4, 20, ['history-l1', 'history-l2', 'history-l3']],
    ]);
  });

  it('ハンドブックのアーキテクチャの項目は、どれもコースのレッスンにつながり、どのレッスンにも項目がある', () => {
    const topics = TOPICS.filter((t) => t.course === 'architecture');
    for (const t of topics) expect(t.lessons.length, t.id).toBeGreaterThan(0);
    for (const l of own) expect(topics.some((t) => t.lessons.includes(l.id)), l.id).toBe(true);
  });

  it('ほかの試験の出題の元には入らない', () => {
    for (const spec of [MAIN_EXAM, TEST_EXAM]) expect(examBankFor(spec, LESSONS).some((b) => b.lesson.course === 'architecture')).toBe(false);
  });
});

describe('アーキテクチャの模擬試験の定義', () => {
  it('道・保存のキー・記録の欄がほかの試験と重ならず、40 問・60 分', () => {
    expect(parseRoute('/gantlo/arch-exam/')).toEqual({ name: 'page', page: 'arch-exam' });
    expect(ARCH_EXAM.saveKey).toBe(ARCH_EXAM_SAVE_KEY);
    for (const k of ['id', 'page', 'saveKey', 'record', 'api', 'meApi', 'title'] as const) expect(new Set(EXAM_SPECS.map((s) => s[k])).size, k).toBe(EXAM_SPECS.length);
    expect(examTotal(ARCH_EXAM)).toBe(40);
    expect(ARCH_EXAM.minutes).toBe(60);
  });

  it('書き出す HTML に、範囲のレッスンへのリンクと出題の元の数がある', () => {
    const page = sitePages().find((p) => p.path === 'arch-exam/')!;
    for (const x of ARCH_EXAM.sections) expect(page.description, x.name).toContain(x.name);
    for (const l of own) expect(page.body, l.id).toContain(`/lesson/${l.id}/`);
    for (const n of [30, 47, 20, 37, 28]) expect(page.body).toContain(`出題の元 ${n} 問`);
  });
});

describe('アーキテクチャの出題・採点・記録', () => {
  const items = pickExam(bank, seededRandom(3), ARCH_EXAM);

  it('区分ごとの数を、重ならずに 40 問選び、種が違えば出題が変わる', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = pickExam(bank, seededRandom(seed), ARCH_EXAM);
      expect(Object.fromEntries(ARCH_EXAM.sections.map((c) => [c.key, x.filter((b) => b.section === c.key).length]))).toEqual({ structure: 8, design: 10, dev: 6, data: 8, ai: 4, history: 4 });
      expect(new Set(x.map((b) => b.question.id)).size).toBe(40);
    }
    expect(pickExam(bank, seededRandom(1), ARCH_EXAM).map((b) => b.question.id)).not.toEqual(items.map((b) => b.question.id));
  });

  it('75% (30 問) で合格し、いちばん低い区分を挙げる', () => {
    const grade = (plan: Record<string, number>) => {
      const used: Record<string, number> = {};
      const answers = items.map((it) => {
        used[it.section] = (used[it.section] ?? 0) + 1;
        const ok = used[it.section] <= plan[it.section];
        return { correct: ok, code: ok ? 200 : 400 };
      });
      return gradeExamFor(ARCH_EXAM, items, answers, false);
    };
    expect(grade({ structure: 7, design: 9, dev: 5, data: 5, ai: 1, history: 3 })).toMatchObject({ correct: 30, passed: true, weakest: { key: 'ai', correct: 1, total: 4 } });
    expect(grade({ structure: 7, design: 9, dev: 5, data: 5, ai: 0, history: 3 })).toMatchObject({ correct: 29, passed: false });
    expect(grade({ structure: 1, design: 10, dev: 6, data: 8, ai: 4, history: 4 }).weakest?.key).toBe('structure');
  });

  it('回は archExams だけに残り、読み直しても残る。同じ回は 2 回記録しない', () => {
    const now = new Date(2026, 11, 10, 9, 0);
    const answers = items.map(() => ({ correct: true, code: 200 }));
    const result = gradeExamFor(ARCH_EXAM, items, answers, false);
    const p = recordExam(emptyProgress(), items, answers, result, now, 'run-a', ARCH_EXAM);
    expect(p.archExams).toEqual([{ at: now.toISOString(), correct: 40, total: 40, timeUp: false, runId: 'run-a' }]);
    expect(p.exams).toBeUndefined();
    expect(p.testExams).toBeUndefined();
    expect(isRecordedRun(p, 'run-a')).toBe(true);
    expect(recordExam(p, items, answers, result, now, 'run-a', ARCH_EXAM)).toBe(p);
    expect(normalizeProgress(JSON.parse(JSON.stringify(p)))!.archExams).toEqual(p.archExams);
    // 形の合わない回 (正解が問題の数より多い・文字列) は落とす
    expect(normalizeProgress({ ...emptyProgress(), archExams: [...p.archExams!, { at: now.toISOString(), correct: 41, total: 40, timeUp: false }, 'broken'] })!.archExams).toEqual(p.archExams);
  });
});
