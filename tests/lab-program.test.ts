// 実習の手順のコマンド (src/components/LabQuestionView.tsx)。1 行は手順の行に、複数行は行の外の枠にコピーのボタンを付けて出す
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import LabQuestionView from '../src/components/LabQuestionView';
import type { LabQuestion } from '../src/content/types';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const PROGRAM = "cat > a.py <<'PY'\nif True:\n    print(1)\nPY";
const question: LabQuestion = {
  id: 'x-l1-q1',
  kind: 'lab',
  prompt: '試す',
  steps: [{ text: '作る', command: PROGRAM }, { text: '動かす', command: 'python3 a.py' }],
  expected: '1 が出る',
  explanation: '説明',
  sources: ['https://docs.python.org/3/'],
};

describe('実習の手順のコマンド', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(async () => {
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
    await act(async () => root.render(createElement(LabQuestionView, { question, head: '1 / 1 問', request: 'POST /', onDone: vi.fn(), nextLabel: '次へ', onNext: vi.fn() })));
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  it('複数行だけを枠に入れ、字下げを保ち、コピーのボタンを付ける', () => {
    const blocks = host.querySelectorAll('.lab-program');
    expect(blocks).toHaveLength(1);
    expect(blocks[0].querySelector('h3')!.textContent).toBe('手順 1 のプログラム');
    expect(blocks[0].textContent).toContain('    print(1)');
    expect(blocks[0].querySelectorAll('button')).toHaveLength(1);
    expect(host.textContent).toContain('python3 a.py');
  });

  it('プログラムは、印を付ける欄の説明に入れない (読み上げで全部を読まないように)', () => {
    const boxes = [...host.querySelectorAll('input[type="checkbox"]')];
    expect(boxes).toHaveLength(2);
    const described = boxes.map((b) => (b.getAttribute('aria-describedby') ?? '').split(' ').map((id) => document.getElementById(id)?.textContent ?? '').join(''));
    expect(described[0]).toContain('手順 1 のプログラム');
    expect(described[0]).not.toContain('print(1)');
    expect(described[1]).toContain('python3 a.py');
  });
});
