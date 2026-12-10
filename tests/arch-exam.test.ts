// アーキテクチャの模擬試験 (/gantlo/arch-exam/。#109)。問題データの数・出題・採点・保存のキー・記録の欄 (archExams) を確かめる。
// 画面と共通の動きは tests/exam.test.ts・tests/test-exam.test.ts が見る (同じ関数に定義だけを渡す)。
import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/content/index';
import { ARCH_EXAM, EXAM_SPECS, MAIN_EXAM, TEST_EXAM, examBankFor, examTotal, gradeExamFor, isRecordedRun, pickExam, recordExam, seededRandom } from '../src/lib/exam';
import { ARCH_EXAM_SAVE_KEY } from '../src/lib/examSave';
import { emptyProgress, normalizeProgress } from '../src/lib/progress';
import { parseRoute } from '../src/lib/route';
import { sitePages } from '../src/prerender/pages';

const bank = examBankFor(ARCH_EXAM, LESSONS);
const own = LESSONS.filter((l) => l.course === 'architecture');

describe('アーキテクチャのコースと出題の元', () => {
  it('12 レッスン・80 問で、ソフトウェアとシステムに 40 問ずつ。どのレッスンもどちらかの区分に入る', () => {
    expect(own).toHaveLength(12);
    expect(own.flatMap((l) => l.questions)).toHaveLength(80);
    expect(bank).toHaveLength(80);
    expect(bank.filter((b) => b.section === 'software')).toHaveLength(40);
    expect(bank.filter((b) => b.section === 'system')).toHaveLength(40);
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
    for (const l of own) expect(page.body, l.id).toContain(`/lesson/${l.id}/`);
    expect(page.body.match(/出題の元 40 問/g)).toHaveLength(2);
  });
});

describe('アーキテクチャの出題・採点・記録', () => {
  const items = pickExam(bank, seededRandom(3), ARCH_EXAM);

  it('区分ごとに 20 問、重ならずに 40 問を選び、種が違えば出題が変わる', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      const x = pickExam(bank, seededRandom(seed), ARCH_EXAM);
      expect(x.filter((b) => b.section === 'software')).toHaveLength(20);
      expect(x.filter((b) => b.section === 'system')).toHaveLength(20);
      expect(new Set(x.map((b) => b.question.id)).size).toBe(40);
    }
    expect(pickExam(bank, seededRandom(1), ARCH_EXAM).map((b) => b.question.id)).not.toEqual(items.map((b) => b.question.id));
  });

  it('75% (30 問) で合格し、低いほうの区分を挙げる', () => {
    const grade = (software: number, system: number) => {
      const used: Record<string, number> = {};
      const plan: Record<string, number> = { software, system };
      const answers = items.map((it) => {
        used[it.section] = (used[it.section] ?? 0) + 1;
        const ok = used[it.section] <= plan[it.section];
        return { correct: ok, code: ok ? 200 : 400 };
      });
      return gradeExamFor(ARCH_EXAM, items, answers, false);
    };
    expect(grade(18, 12)).toMatchObject({ correct: 30, passed: true, weakest: { key: 'system', correct: 12, total: 20 } });
    expect(grade(17, 12)).toMatchObject({ correct: 29, passed: false });
    expect(grade(5, 20).weakest?.key).toBe('software');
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
  });
});
