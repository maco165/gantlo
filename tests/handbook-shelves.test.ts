// ハンドブックの一覧の棚 (content/handbook/shelves.ts) と、書き出す一覧の HTML・一覧の画面
import { act, createElement, Suspense } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HANDBOOK } from '../src/content/handbook-all';
import { SHELVES } from '../src/content/handbook/shelves';
import { fieldTopics, shelvesOf } from '../src/content/handbook-shelves';
import { FIELDS } from '../src/lib/fields';
import { codeTitle } from '../src/lib/handbook';
import { handbookIndexBody } from '../src/prerender/pages';
import Handbook from '../src/screens/Handbook';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ハンドブックの一覧の棚', () => {
  it('code の見出しは、図・コンソール・端末を言い分ける', () => {
    expect(['text', 'js', 'bash'].map((language) => codeTitle({ language }))).toEqual(['図・表', 'ブラウザのコンソールで試す', '試すコマンド']);
  });

  it('全項目がちょうど 1 つの棚に入り、棚に目録に無い id が無い', () => {
    const ids = FIELDS.flatMap((f) => SHELVES[f.id].flatMap((x) => x.topics));
    expect([...ids].sort()).toEqual(HANDBOOK.map((t) => t.id).sort());
  });

  it('書き出す一覧は、分野 (h2)・棚 (h3)・項目 (h4) の順に、画面と同じ並びで全項目を並べる', () => {
    const doc = new DOMParser().parseFromString(handbookIndexBody().join(''), 'text/html');
    const heads = [...doc.querySelectorAll('h2, h3, h4')].map((h) => `${h.tagName} ${h.textContent}`);
    expect(heads).toEqual(FIELDS.flatMap((f) => [`H2 ${f.name}`, ...shelvesOf(f.id).flatMap((x) => [`H3 ${x.name}`, ...x.topics.map((t) => `H4 ${t.title}`)])]));
  });
});

describe('ハンドブックの一覧の画面 (札と見出しの段)', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    // jsdom は matchMedia を持たない。項目の画面は幅で右のセクションガイドを出し分けるので、狭い画面として答える
    window.matchMedia ??= ((query: string) =>
      ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }) as unknown as MediaQueryList) as typeof window.matchMedia;
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
  });

  const tabs = () => [...host.querySelectorAll<HTMLButtonElement>('.tabs button')];
  const pressed = () => tabs().map((b) => b.getAttribute('aria-pressed'));
  const hrefs = () => [...host.querySelectorAll('.hb-shelf li a')].map((a) => a.getAttribute('href'));
  const want = (i: number) => fieldTopics(FIELDS[i].id).map((t) => `/gantlo/handbook/${t.id}/`);

  it('初めは最初の分野が出る。札を押すとその分野に替わり、URL に残る (読み直しても同じ分野)', async () => {
    window.history.replaceState(null, '', '/gantlo/handbook/');
    await act(async () => root.render(createElement(Handbook, {})));
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect(pressed()).toEqual(['true', 'false', 'false', 'false', 'false']);
    expect(hrefs()).toEqual(want(0));
    await act(async () => tabs()[3].click());
    expect(pressed()).toEqual(['false', 'false', 'false', 'true', 'false']);
    expect(hrefs()).toEqual(want(3));
    expect(window.location.search).toBe('?field=design');
    await act(async () => root.render(createElement(Handbook, { key: 'again' })));
    expect(hrefs()).toEqual(want(3));
  });

  it('知らない ?field= は最初の分野にする', async () => {
    window.history.replaceState(null, '', '/gantlo/handbook/?field=nope');
    await act(async () => root.render(createElement(Handbook, {})));
    expect(hrefs()).toEqual(want(0));
  });

  it('題から探すと、選んだ分野に関係なく、大文字と小文字を区別せずに全分野から出す', async () => {
    window.history.replaceState(null, '', '/gantlo/handbook/?field=process');
    await act(async () => root.render(createElement(Handbook, {})));
    const input = host.querySelector('input')!;
    const type = (v: string) =>
      act(async () => {
        Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.set!.call(input, v);
        input.dispatchEvent(new Event('input', { bubbles: true }));
      });
    await type(' dns ');
    expect(hrefs()).toEqual(['/gantlo/handbook/dns/']);
    expect(pressed()).not.toContain('true');
    // 全角でも当たり、探した語は URL に残る (項目から戻っても同じ)
    await type('ＤＮＳ');
    expect(hrefs()).toEqual(['/gantlo/handbook/dns/']);
    expect(new URLSearchParams(window.location.search).get('q')).toBe('ＤＮＳ');
    await type('トランザクション');
    expect(hrefs()).toEqual(['/gantlo/handbook/spring-transaction-proxy/', '/gantlo/handbook/arch-index-transaction/']);
    await type('そんな題は無い');
    expect(host.textContent).toContain('当てはまる項目がありません');
    await type('');
    expect(hrefs()).toEqual(want(4));
  });

  it('language が text の例だけを「図・表」の枠 (キーボードで送れて、節の見出しで呼び分ける) にし、コマンドの枠と分ける', async () => {
    const t = HANDBOOK.find((x) => x.sections.some((y) => y.code?.language === 'text') && x.sections.some((y) => y.code && y.code.language !== 'text'))!;
    // jsdom は scrollingElement を持たない。セクションガイドが読んだ位置を測るのに使う
    Object.defineProperty(document, 'scrollingElement', { value: document.documentElement, configurable: true });
    await act(async () => root.render(createElement(Suspense, null, createElement(Handbook, { topic: t.id }))));
    await vi.waitFor(() => expect(host.querySelectorAll('.hb-section').length).toBeGreaterThan(0));
    const want = t.sections.filter((y) => y.code?.language === 'text').map((y) => `${y.heading} の図・表`);
    const figures = [...host.querySelectorAll('.hb-code__body--figure')];
    expect(figures.map((f) => f.getAttribute('aria-label'))).toEqual(want);
    expect(new Set(want).size).toBe(want.length);
    expect(figures.every((f) => f.getAttribute('tabindex') === '0' && f.getAttribute('role') === 'region')).toBe(true);
    const titles = [...host.querySelectorAll('.hb-code__title')].map((x) => x.textContent!);
    expect(titles.filter((x) => x === '図・表')).toHaveLength(want.length);
    expect(titles.filter((x) => x.startsWith('試すコマンド'))).toHaveLength(t.sections.filter((y) => y.code && y.code.language !== 'text').length);
  });
});
