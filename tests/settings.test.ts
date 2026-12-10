// 設定の画面を jsdom で描き、カードの構成 (学習の目標・カレンダー・画面の色・記録)、週の目標の「なし」で目標が外れること、
// カレンダーの入力欄が「予定を作る」で開くこと、結果が操作したカードの中に出ること、
// 読み込みで 1 MB を超えるファイルは中身を読まずに断ることを確かめる。
// 寸法・ダウンロード・確かめの dialog の見た目は e2e (scripts/e2e-review-settings.mjs・e2e-habits.mjs) で見る。
import { act, createElement, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { MAX_IMPORT_BYTES, emptyProgress, type Progress } from '../src/lib/progress';
import Settings from '../src/screens/Settings';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

beforeAll(() => {
  // jsdom には matchMedia が無い。狭い画面として描く
  if (!window.matchMedia) {
    window.matchMedia = ((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: () => {},
      removeEventListener: () => {},
      addListener: () => {},
      removeListener: () => {},
      dispatchEvent: () => false,
    })) as typeof window.matchMedia;
  }
});

let host: HTMLElement;
let root: Root;
beforeEach(() => {
  localStorage.clear();
  host = document.createElement('div');
  document.body.appendChild(host);
  root = createRoot(host);
});
afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
});

/** 描いた画面の今の記録 (SettingsProbe が描くたびに入れる) */
let current: Progress = emptyProgress();

function SettingsProbe({ initial = emptyProgress() }: { initial?: Progress }) {
  const [p, setP] = useState<Progress>(initial);
  current = p;
  return createElement(Settings, { progress: p, updateProgress: (fn: (q: Progress) => Progress) => setP(fn) });
}

/** size だけを決め、中身を読むと記録して投げる File */
function trapFile(size: number, content: string) {
  const reads: string[] = [];
  const file = new File([content], 'gantlo-progress.json', { type: 'application/json' });
  Object.defineProperty(file, 'size', { value: size });
  Object.defineProperty(file, 'text', {
    value: () => {
      reads.push('text');
      if (size > MAX_IMPORT_BYTES) throw new Error('1 MB を超えるファイルの中身を読んだ');
      return Promise.resolve(content);
    },
  });
  return { file, reads };
}

async function choose(file: File) {
  const input = host.querySelector<HTMLInputElement>('input[type="file"]');
  expect(input).not.toBeNull();
  Object.defineProperty(input!, 'files', { value: [file], configurable: true });
  await act(async () => {
    input!.dispatchEvent(new Event('change', { bubbles: true }));
  });
  // 中身を読むのは非同期なので、落ち着くまで待つ
  await act(async () => {
    await new Promise((r) => setTimeout(r, 0));
  });
}

const outcome = () => host.querySelector('.settings__outcome');
/** カード (学習の目標 goal・カレンダー ics・画面の色 color・記録 records) の section */
const card = (id: 'goal' | 'ics' | 'color' | 'records') => host.querySelector(`section[aria-labelledby="settings-${id}"]`)!;
const button = (label: string) => [...host.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
const click = async (el: Element | null | undefined) => {
  expect(el).toBeTruthy();
  await act(async () => (el as HTMLElement).click());
};

/** 結果は 1 つだけで、そのカードの中にあり、ほかのカードには無い */
function expectOutcomeIn(id: 'goal' | 'ics' | 'color' | 'records', code: number) {
  expect(host.querySelectorAll('.settings__outcome')).toHaveLength(1);
  expect(card(id).querySelector('.settings__outcome')?.getAttribute('data-status')).toBe(String(code));
  for (const other of (['goal', 'ics', 'color', 'records'] as const).filter((x) => x !== id)) expect(card(other).querySelector('.settings__outcome')).toBeNull();
}

describe('設定の画面: 構成', () => {
  it('サイト名の小見出しと h1「設定」のあとに、学習の目標・カレンダーに学ぶ予定を入れる・画面の色・記録の順でカードが並ぶ', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    expect(host.querySelector('h1')?.textContent).toBe('設定');
    expect(host.querySelector('h1')?.previousElementSibling?.textContent).toBe('gantlo');
    expect([...host.querySelectorAll('section > h2')].map((h) => h.textContent?.trim())).toEqual(['学習の目標', 'カレンダーに学ぶ予定を入れる', '画面の色', '記録']);
    for (const id of ['goal', 'ics', 'color', 'records'] as const) expect(card(id).closest('.astryx-card')).not.toBeNull();
  });
});

describe('設定の画面: 学習の目標', () => {
  it('週の目標は「なし・1〜7」の 1 つの切り替えで、「なし」を選ぶと目標が外れ、結果は学習の目標のカードに出る', async () => {
    const initial = { ...emptyProgress(), profile: { dailyGoalXp: 30, weeklyGoalDays: 3 } };
    await act(async () => root.render(createElement(SettingsProbe, { initial })));
    const radios = [...card('goal').querySelectorAll('[role="radiogroup"][aria-label="週に学ぶ日の数 (日)"] [role="radio"]')];
    expect(radios.map((r) => r.textContent?.trim())).toEqual(['なし', '1', '2', '3', '4', '5', '6', '7']);
    expect(button('週の目標を外す')).toBeUndefined();
    await click(radios[0]);
    expect(current.profile?.weeklyGoalDays).toBeUndefined();
    expectOutcomeIn('goal', 200);
    expect(outcome()?.textContent).toContain('週の目標を外しました');
    await click(radios[5]);
    expect(current.profile?.weeklyGoalDays).toBe(5);
    expect(outcome()?.textContent).toContain('週の目標を 5 日にしました');
  });

  it('1 日の目標を変えると、結果は学習の目標のカードに出る', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    await click([...card('goal').querySelectorAll('[role="radio"]')].find((r) => r.textContent?.trim() === '10 XP'));
    expect(current.profile?.dailyGoalXp).toBe(10);
    expectOutcomeIn('goal', 200);
  });
});

describe('設定の画面: 画面の色', () => {
  it('「端末に合わせる・ライト・ダーク」から選べ、はじめはダーク。選ぶと記録に残り、結果は画面の色のカードに出る', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    const radios = () => [...card('color').querySelectorAll('[role="radiogroup"][aria-label="画面の色"] [role="radio"]')];
    const checked = () => radios().filter((r) => r.getAttribute('aria-checked') === 'true').map((r) => r.textContent?.trim());
    expect(radios().map((r) => r.textContent?.trim())).toEqual(['端末に合わせる', 'ライト', 'ダーク']);
    expect(checked()).toEqual(['ダーク']);
    await click(radios()[1]);
    expect(checked()).toEqual(['ライト']);
    expect(current.profile?.colorMode).toBe('light');
    expectOutcomeIn('color', 200);
    expect(outcome()?.textContent).toContain('画面の色を「ライト」にしました');
    await click(radios()[0]);
    expect(current.profile?.colorMode).toBe('system');
    await click(radios()[2]);
    expect(checked()).toEqual(['ダーク']);
    expect(current.profile).not.toHaveProperty('colorMode');
  });
});

describe('設定の画面: カレンダー', () => {
  it('はじめは説明と「予定を作る」だけで、押すと時刻と曜日の入力欄と書き出すボタンが開く', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    expect(card('ics').querySelector('#settings-ics-time')).toBeNull();
    expect(button('GET 予定を書き出す (.ics)')).toBeUndefined();
    await click(button('予定を作る'));
    expect(card('ics').querySelector('#settings-ics-time')).not.toBeNull();
    expect(card('ics').querySelectorAll('input[type="checkbox"]')).toHaveLength(7);
    expect(card('ics').contains(button('GET 予定を書き出す (.ics)')!)).toBe(true);
    expect(button('予定を作る')).toBeUndefined();
    // 押したボタンが消えるので、focus は時刻の入力欄へ移る (body に落ちない)
    expect(document.activeElement?.id).toBe('settings-ics-time');
    // 曜日を変えても、時刻の入力欄へ戻らない (開いたときの 1 回だけ)
    const day = card('ics').querySelector<HTMLInputElement>('input[type="checkbox"]')!;
    day.focus();
    await click(day);
    expect(document.activeElement).toBe(day);
  });

  it('曜日を全部外して書き出すと 422 で、結果はカレンダーのカードに出る', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    await click(button('予定を作る'));
    for (const box of card('ics').querySelectorAll('input[type="checkbox"]')) await click(box);
    await click(button('GET 予定を書き出す (.ics)'));
    expectOutcomeIn('ics', 422);
  });
});

describe('設定の画面: 読み込み', () => {
  it('1 MB を超えるファイルは中身を読まず (text() を呼ばず)、413 と理由を出して置き換えを出さない', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    const { file, reads } = trapFile(MAX_IMPORT_BYTES + 1, JSON.stringify(emptyProgress()));
    await choose(file);
    expect(reads).toEqual([]);
    expectOutcomeIn('records', 413);
    expect(outcome()?.textContent).toContain('1 MB');
    expect(host.querySelector('.settings__confirm')).toBeNull();
  });

  it('壊れたファイルは 422 で、理由と結果は記録のカードに出る', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    await choose(trapFile(20, '{"v":1,"lessons":').file);
    expectOutcomeIn('records', 422);
    expect(outcome()?.textContent).toContain('JSON として読めません');
  });

  it('1 MB までのファイルは中身を読み、形が合えば置き換えの確かめを出す', async () => {
    await act(async () => root.render(createElement(SettingsProbe)));
    const { file, reads } = trapFile(MAX_IMPORT_BYTES, JSON.stringify(emptyProgress()));
    await choose(file);
    expect(reads).toEqual(['text']);
    expect(outcome()).toBeNull();
    // 確かめは記録のカードの中の Banner で、ボタンは「やめる」と「PUT 置き換える」
    const confirm = card('records').querySelector('.settings__confirm');
    expect(confirm).not.toBeNull();
    expect([...confirm!.querySelectorAll('button')].map((b) => b.textContent?.trim())).toEqual(['やめる', 'PUT 置き換える']);
    await click(button('PUT 置き換える'));
    expectOutcomeIn('records', 200);
  });
});

describe('設定の画面: 記録を消す', () => {
  it('消すと、本編 (gantlo.exam.v2・前の版の v1) とテスト設計 (gantlo.test-exam.v1) とアーキテクチャ (gantlo.arch-exam.v1) の模擬試験の途中の回も消え、ほかのキーは残す', async () => {
    const keys = ['gantlo.exam.v2', 'gantlo.exam.v1', 'gantlo.test-exam.v1', 'gantlo.arch-exam.v1'];
    for (const k of keys) localStorage.setItem(k, JSON.stringify({ v: 2, runId: k, items: [], answers: [], deadline: 0 }));
    localStorage.setItem('other.key', 'x');
    // jsdom の dialog は showModal を持たない (確かめの dialog が開くのに使う)
    HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) {
      this.setAttribute('open', '');
    };
    HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) {
      this.removeAttribute('open');
    };
    await act(async () => root.render(createElement(SettingsProbe)));
    const button = (label: string) => [...document.querySelectorAll('button')].find((b) => b.textContent?.trim() === label);
    await act(async () => button('DELETE 記録を消す')!.click());
    for (let i = 0; i < 50 && !button('消す'); i++) await act(async () => new Promise((r) => setTimeout(r, 10)));
    await act(async () => button('消す')!.click());
    expect(keys.map((k) => localStorage.getItem(k))).toEqual([null, null, null, null]);
    expect(localStorage.getItem('other.key')).toBe('x');
    expectOutcomeIn('records', 204);
  });
});
