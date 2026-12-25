// ハンドブックの一覧の分類 (src/lib/handbook.ts の topicGroup・groupTopics) と、書き出す一覧の HTML の分類の見出し
import { act, createElement, Suspense } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { HANDBOOK } from '../src/content/handbook-all';
import { codeTitle, groupTopics, HANDBOOK_GROUPS, topicGroup } from '../src/lib/handbook';
import { handbookIndexBody } from '../src/prerender/pages';
import Handbook from '../src/screens/Handbook';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('ハンドブックの一覧の分類', () => {
  it('規格の項目と本編は本編、テスト設計の 3 コースはテスト設計、セキュリティと Spring はそれぞれ、歴史の 2 コースは歴史、アーキテクチャはアーキテクチャ', () => {
    expect(topicGroup({ standard: 'http' })).toBe('main');
    expect(topicGroup({ course: 'main' })).toBe('main');
    expect(topicGroup({ course: 'test-basics' })).toBe('test');
    expect(topicGroup({ course: 'test-techniques' })).toBe('test');
    expect(topicGroup({ course: 'test-practice' })).toBe('test');
    expect(topicGroup({ course: 'security' })).toBe('security');
    expect(topicGroup({ course: 'spring' })).toBe('spring');
    expect(topicGroup({ course: 'tech-history' })).toBe('history');
    expect(topicGroup({ course: 'mgmt-history' })).toBe('history');
    expect(topicGroup({ course: 'architecture' })).toBe('architecture');
    // group を書いた項目は、コースより group を優先する
    expect(topicGroup({ course: 'tech-history', group: 'language' })).toBe('language');
    expect(topicGroup({ course: 'tech-history', group: 'computer' })).toBe('computer');
    expect(topicGroup({ course: 'tech-history', group: 'browser' })).toBe('browser');
  });

  it('code の見出しは、図・コンソール・端末を言い分ける', () => {
    expect(['text', 'js', 'bash'].map((language) => codeTitle({ language }))).toEqual(['図・表', 'ブラウザのコンソールで試す', '試すコマンド']);
  });

  it('全項目がちょうど 1 つの分類に入り、分類は決めた順で、項目の無い分類は出さず、分類の中は目録の順', () => {
    const groups = groupTopics(HANDBOOK);
    expect(groups.flatMap((g) => g.topics.map((t) => t.id)).sort()).toEqual(HANDBOOK.map((t) => t.id).sort());
    const order = HANDBOOK_GROUPS.map((g) => g.id);
    expect(groups.map((g) => order.indexOf(g.id))).toEqual([...groups.map((g) => order.indexOf(g.id))].sort((a, b) => a - b));
    expect(groups.every((g) => g.topics.length > 0)).toBe(true);
    for (const g of groups) {
      const idx = g.topics.map((t) => HANDBOOK.indexOf(t));
      expect(idx, g.id).toEqual([...idx].sort((a, b) => a - b));
    }
  });

  it('書き出す一覧は、分類ごとに見出し (h2) を置き、その下に項目 (h3) を並べる', () => {
    const html = handbookIndexBody().join('\n');
    const groups = groupTopics(HANDBOOK);
    let at = -1;
    for (const g of groups) {
      const head = html.indexOf(`<h2>${g.title}</h2>`);
      expect(head, g.id).toBeGreaterThan(at);
      for (const t of g.topics) {
        const item = html.indexOf(`/handbook/${t.id}/">`);
        expect(item, t.id).toBeGreaterThan(head);
        // 分類の見出しと項目の間に、ほかの分類の見出しが無い
        expect(html.slice(head + 1, item), `${t.id} が ${g.id} の見出しの下にある`).not.toContain('<h2>');
      }
      at = head;
    }
    expect(html).not.toMatch(/<h2><a /);
    expect(html).toMatch(/<h3><a /);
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

  it('初めは「すべて」が押された状態で全分類が出て、h1 → 分類の h2 → 項目の h3 の段になる。分類の札を押すとその分類だけが残る', async () => {
    await act(async () => root.render(createElement(Handbook, {})));
    const groups = groupTopics(HANDBOOK);
    const filters = () => [...host.querySelectorAll<HTMLButtonElement>('.gloss-filter')];
    const pressed = () => filters().map((b) => b.getAttribute('aria-pressed'));
    const h2s = () => [...host.querySelectorAll('.hb-group__title')].map((h) => h.id);
    // 札は「すべて」と分類の数だけ。初めは「すべて」だけが押されている
    expect(filters()).toHaveLength(groups.length + 1);
    expect(pressed()).toEqual(['true', ...groups.map(() => 'false')]);
    expect(h2s()).toEqual(groups.map((g) => `hb-group-${g.id}`));
    // 見出しの段: h1 は 1 つ、分類は h2、項目のカードは h3 で全項目の数
    expect(host.querySelectorAll('h1')).toHaveLength(1);
    expect([...host.querySelectorAll('.hb-group__title')].every((h) => h.tagName === 'H2')).toBe(true);
    const cards = [...host.querySelectorAll('.hb-card__title')];
    expect(cards).toHaveLength(HANDBOOK.length);
    expect(cards.every((h) => h.tagName === 'H3')).toBe(true);
    // section の aria-labelledby は実在する見出しを指す
    for (const s of host.querySelectorAll('section.hb-group')) expect(host.querySelector(`#${s.getAttribute('aria-labelledby')}`), s.getAttribute('aria-labelledby')!).not.toBeNull();
    // 最後の分類の札を押すと、その分類の見出しと項目だけが残り、押した札だけが押された状態になる
    const last = groups[groups.length - 1];
    await act(async () => filters()[groups.length].click());
    expect(h2s()).toEqual([`hb-group-${last.id}`]);
    expect(host.querySelectorAll('.hb-card__title')).toHaveLength(last.topics.length);
    expect(pressed()).toEqual(['false', ...groups.map((g) => (g.id === last.id ? 'true' : 'false'))]);
    // 「すべて」に戻すと全分類が戻る
    await act(async () => filters()[0].click());
    expect(h2s()).toEqual(groups.map((g) => `hb-group-${g.id}`));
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
