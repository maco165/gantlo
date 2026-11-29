// 数値入力 (number) と記述+自己採点 (free) の画面。見本のレッスン (2 問) をレッスンの画面で解き、
// 応答のステータス・誤答の説明・欠けた観点と、記録 (answers) に入ることを jsdom で確かめる。
// 幅とはみ出しは描画の寸法が要るので、問題データが載ったあとに e2e (Playwright) で見る
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Lesson, LessonFile } from '../src/content/types';
import { INTRO_START_LABEL } from '../src/lib/intro';
import { emptyProgress, type Progress } from '../src/lib/progress';
import LessonScreen from '../src/screens/LessonScreen';
import sample from './fixtures/check-content-sample-number-free.json';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const lesson: Lesson = (sample as unknown as LessonFile).lessons[0];
let host: HTMLElement;
let root: Root;
let latest: Progress;

beforeEach(() => {
  window.matchMedia ??= ((query: string) =>
    ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList) as typeof window.matchMedia;
  window.scrollTo = () => {};
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

function Probe() {
  const [p, setP] = useState(emptyProgress());
  latest = p;
  return createElement(LessonScreen, { lesson, progress: p, updateProgress: (fn: (x: Progress) => Progress) => setP(fn) });
}

const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.includes(name)) as HTMLButtonElement | undefined;
const click = (el: Element | undefined) => act(async () => (el as HTMLElement).click());
const text = () => host.textContent ?? '';

async function type(selector: string, value: string) {
  const el = host.querySelector(selector) as HTMLInputElement | HTMLTextAreaElement;
  const proto = el instanceof HTMLTextAreaElement ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype;
  await act(async () => {
    Object.getOwnPropertyDescriptor(proto, 'value')!.set!.call(el, value);
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

async function start() {
  await act(async () => root.render(createElement(Probe)));
  await click(button(INTRO_START_LABEL));
}

/** 記述の問題 (2 問目) まで進める。1 問目の数値入力は正解で送る */
async function toFree() {
  await start();
  await type('input', '4');
  await click(button('POST 答えを送る'));
  await click(button('次の問題へ'));
}

describe('数値入力', () => {
  it('整数として読めない答えは採点せず 422 を出し、打ち直せる (記録に入らない)', async () => {
    await start();
    await type('input', '4個');
    await click(button('POST 答えを送る'));
    expect(text()).toContain('422 Unprocessable Content');
    expect(button('POST 答えを送る')).toBeDefined();
    expect(latest.answers['spring-l99-q1']).toBeUndefined();
  });

  it('よくある誤答は 400 と、その答えが違う理由を出し、不正解として記録する', async () => {
    await start();
    await type('input', '8');
    await click(button('POST 答えを送る'));
    expect(text()).toContain('400');
    expect(host.querySelector('[data-testid="wrong-note"]')?.textContent).toContain('3 値の境界値分析の数です');
    expect(text()).toContain('X-Expected');
    expect(latest.answers['spring-l99-q1']).toMatchObject({ right: 0, wrong: 1 });
  });

  it('全角の数字でも、同じ整数なら 200 で正解として記録する', async () => {
    await start();
    await type('input', '４');
    await click(button('POST 答えを送る'));
    expect(text()).toContain('200');
    expect(host.querySelector('[data-testid="wrong-note"]')).toBeNull();
    expect(latest.answers['spring-l99-q1']).toMatchObject({ right: 1, wrong: 0 });
  });
});

describe('記述と自己採点', () => {
  it('書くまでは模範解答を見られず、見たあとに仕様・模範解答・観点 (必須の印つき) が出る', async () => {
    await toFree();
    expect(host.querySelector('[data-testid="free-spec"]')?.textContent).toContain('5 回続けて間違える');
    const gate = button('GET 模範解答を見る')!;
    expect(gate.disabled || gate.getAttribute('aria-disabled') === 'true').toBe(true);
    await click(gate);
    expect(host.querySelector('[data-testid="free-model"]')).toBeNull();
    await type('textarea', '正しい組でログインできる');
    await click(button('GET 模範解答を見る'));
    expect(host.querySelector('[data-testid="free-model"]')?.textContent).toContain('締め出される');
    // 模範解答を見たあとは、自分の答えを書き直せない
    expect((host.querySelector('textarea') as HTMLTextAreaElement).readOnly).toBe(true);
    expect(host.querySelectorAll('input[type="checkbox"]').length).toBe(lesson.questions[1].kind === 'free' ? lesson.questions[1].checklist.length : -1);
    expect(text()).toContain('必須');
  });

  it('必須の観点が欠けると 400 と欠けた観点を出し、不正解として記録する', async () => {
    await toFree();
    await type('textarea', '正しい組でログインできる');
    await click(button('GET 模範解答を見る'));
    await click(host.querySelectorAll('input[type="checkbox"]')[0]);
    await click(button('POST 自己採点を送る'));
    expect(text()).toContain('400');
    const missing = host.querySelector('[data-testid="free-missing"]')?.textContent ?? '';
    expect(missing).toContain('5 回目の誤りで締め出される');
    expect(missing).toContain('30 分たつと締め出しが解ける');
    expect(missing).not.toContain('正しい組でログインできる');
    expect(latest.answers['spring-l99-q2']).toMatchObject({ right: 0, wrong: 1 });
  });

  it('必須の観点を全部チェックすれば 200 で正解として記録する (任意の観点は無くてよい)', async () => {
    await toFree();
    await type('textarea', '観点を書いた');
    await click(button('GET 模範解答を見る'));
    const boxes = host.querySelectorAll('input[type="checkbox"]');
    for (const i of [0, 1, 2]) await click(boxes[i]);
    await click(button('POST 自己採点を送る'));
    expect(text()).toContain('200');
    expect(host.querySelector('[data-testid="free-missing"]')).toBeNull();
    expect(latest.answers['spring-l99-q2']).toMatchObject({ right: 1, wrong: 0 });
  });

  it('長い自分の答えは、絵文字の境で割らずに頭の 300 字だけ AI に聞く文に入れ、模範解答は残る', async () => {
    await toFree();
    await type('textarea', 'あ'.repeat(299) + '😀' + 'ゑ'.repeat(500));
    await click(button('GET 模範解答を見る'));
    await click(button('POST 自己採点を送る'));
    expect(text()).toContain('400');
    const href = (host.querySelector('a[href*="claude.ai"]') as HTMLAnchorElement).href;
    const q = new URL(href).searchParams.get('q') ?? '';
    expect(q).toContain('あ'.repeat(299) + '😀');
    expect(q).not.toContain('ゑ');
    expect(q).toContain('正しい組でログインできること');
  });
});
