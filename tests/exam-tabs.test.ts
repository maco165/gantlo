// 模擬試験の切り替え: ほかの試験の途中の回が残っていれば「途中」と添える (時間は閉じている間も進むため)
import { act, createElement } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, it } from 'vitest';
import { TEST_EXAM_SAVE_KEY } from '../src/lib/examSave';
import { emptyProgress } from '../src/lib/progress';
import Exam from '../src/screens/Exam';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

it('ほかの試験が途中なら、その行き先にだけ「途中」と出す', async () => {
  const labels = async () => {
    const host = document.createElement('div');
    const root = createRoot(host);
    await act(async () => root.render(createElement(Exam, { progress: emptyProgress(), updateProgress: () => true })));
    const names = [...host.querySelectorAll('nav.tabs a')].map((a) => a.textContent);
    await act(async () => root.unmount());
    return names;
  };
  expect(await labels()).toEqual(['本編 4 週', 'テスト設計', 'アーキテクチャ']);
  localStorage.setItem(TEST_EXAM_SAVE_KEY, JSON.stringify({ runId: 'x' }));
  expect(await labels()).toEqual(['本編 4 週', 'テスト設計 (途中)', 'アーキテクチャ']);
  localStorage.clear();
});
