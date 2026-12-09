// ハンドブックの一覧の分類 (src/lib/handbook.ts の topicGroup・groupTopics) と、書き出す一覧の HTML の分類の見出し
import { describe, expect, it } from 'vitest';
import { HANDBOOK } from '../src/content/handbook-all';
import { groupTopics, HANDBOOK_GROUPS, topicGroup } from '../src/lib/handbook';
import { handbookIndexBody } from '../src/prerender/pages';

describe('ハンドブックの一覧の分類', () => {
  it('規格の項目と本編は本編、テスト設計の 3 コースはテスト設計、セキュリティと Spring はそれぞれ、歴史の 2 コースは歴史', () => {
    expect(topicGroup({ standard: 'http' })).toBe('main');
    expect(topicGroup({ course: 'main' })).toBe('main');
    expect(topicGroup({ course: 'test-basics' })).toBe('test');
    expect(topicGroup({ course: 'test-techniques' })).toBe('test');
    expect(topicGroup({ course: 'test-practice' })).toBe('test');
    expect(topicGroup({ course: 'security' })).toBe('security');
    expect(topicGroup({ course: 'spring' })).toBe('spring');
    expect(topicGroup({ course: 'tech-history' })).toBe('history');
    expect(topicGroup({ course: 'mgmt-history' })).toBe('history');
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
