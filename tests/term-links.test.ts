// ハンドブックの本文の用語集の語をリンクにする当て方 (lib/termLinks.ts) と、書き出す HTML にリンクが入ること
import { describe, expect, it } from 'vitest';
import { HANDBOOK } from '../src/content/handbook-all';
import { TERMS } from '../src/content/glossary';
import { makeTermLinker, termNames, topicTermLinker, type TermPiece } from '../src/lib/termLinks';
import { handbookTopicBody } from '../src/prerender/pages';

const T = [
  { id: 'http', term: 'HTTP', aliases: ['HTTP/2'] },
  { id: 'tcp-ip', term: 'TCP/IP', aliases: ['TCP', 'IP'] },
  { id: 'header', term: 'ヘッダー', aliases: ['ヘッダーフィールド'] },
  { id: 'port', term: 'ポート番号', aliases: ['ポート', 'port'] },
  { id: 'tls-hs', term: 'TLS ハンドシェイク', aliases: ['ハンドシェイク'] },
  { id: 'tls', term: 'TLS' },
  { id: 'resource', term: 'リソース', aliases: ['資源'] },
];
const links = (pieces: TermPiece[]) => pieces.filter((p) => typeof p !== 'string');

describe('termNames', () => {
  it('長い名前から試し、1 字の名前とふつうの言葉の別名 (資源) は使わない', () => {
    const names = termNames([...T, { id: 'x', term: 'X' }]);
    expect(names[0].name).toBe('TLS ハンドシェイク');
    expect(names.map((n) => n.name)).not.toContain('X');
    expect(names.map((n) => n.name)).not.toContain('資源');
  });
});

describe('makeTermLinker', () => {
  it('各語の最初の 1 回だけをリンクにし、ページの中で数え続ける (2 つ目の段落の同じ語はリンクにしない)', () => {
    const link = makeTermLinker(termNames(T));
    const p1 = link('HTTP は TCP の上で動きます。HTTP の要求にはヘッダーがあります。');
    expect(links(p1)).toEqual([
      { text: 'HTTP', id: 'http' },
      { text: 'TCP', id: 'tcp-ip' },
      { text: 'ヘッダー', id: 'header' },
    ]);
    expect(p1.map((p) => (typeof p === 'string' ? p : p.text)).join('')).toBe('HTTP は TCP の上で動きます。HTTP の要求にはヘッダーがあります。');
    expect(links(link('ヘッダーと HTTP/2 と TLS'))).toEqual([{ text: 'TLS', id: 'tls' }]);
  });

  it('英数字の語は語の一部に当てない (IP を HTTPS・IPv6 に、TLS を TLSv1 に)', () => {
    const link = makeTermLinker(termNames(T));
    expect(links(link('HTTPS と IPv6 と TLSv1 と xTCP'))).toEqual([]);
    // / と : も語の境目 (x/IP・IP/x・HTTP/2 の擬似ヘッダー :TLS の形)
    expect(links(link('x/IP と IP/x と :TLS'))).toEqual([]);
  });

  it('カタカナの語は複合語の一部に当てない (ヘッダーフィールドは長い別名として 1 つで当てる・ポートの前後のカタカナ)', () => {
    const link = makeTermLinker(termNames(T));
    expect(links(link('エクスポート と サポートページ'))).toEqual([]);
    expect(links(link('ポートフォワード と ヘッダーメニュー'))).toEqual([]);
    expect(links(link('ヘッダーフィールドは'))).toEqual([{ text: 'ヘッダーフィールド', id: 'header' }]);
  });

  it('漢字で始まる語は、前が漢字かカタカナなら複合語の一部として当てない', () => {
    const link = makeTermLinker(termNames([{ id: 'req', term: '要求行' }]));
    expect(links(link('前要求行 と カナ要求行'))).toEqual([]);
    expect(links(link('この要求行を'))).toEqual([{ text: '要求行', id: 'req' }]);
  });

  it('長い語を先に当て、中の短い語はリンクにしない (TLS ハンドシェイクの中の TLS)', () => {
    const link = makeTermLinker(termNames(T));
    expect(links(link('TLS ハンドシェイクのあと TLS で送る'))).toEqual([
      { text: 'TLS ハンドシェイク', id: 'tls-hs' },
      { text: 'TLS', id: 'tls' },
    ]);
  });
});

describe('書き出す HTML のハンドブック', () => {
  it('本文の用語集の語が、用語集のその語へのリンクになる (各語 1 回まで)', () => {
    const t = HANDBOOK[0];
    const html = handbookTopicBody(t).join('\n');
    const ids = [...html.matchAll(/data-term="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(3);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(TERMS.some((x) => x.id === id), id).toBe(true);
    expect(html).toMatch(/<a class="hb-term" href="\/gantlo\/glossary\/#term-[a-z0-9-]+" data-term=/);
  });
});

describe('項目の noTermLinks (同じ書き方で別の意味に使う語をリンクにしない)', () => {
  it('noTermLinks の語は本文にあってもリンクにせず、ほかの語は今までどおりリンクにする', () => {
    const link = makeTermLinker(termNames(T), ['port']);
    expect(links(link('ポートと TLS を使う'))).toEqual([{ text: 'TLS', id: 'tls' }]);
  });

  it('書き出す HTML で、noTermLinks を持つ項目は、その語へのリンクを本文に持たない (Spring のトランザクションの項目の Java の「メソッド」)', () => {
    const withSkip = HANDBOOK.filter((t) => t.noTermLinks !== undefined && t.noTermLinks.length > 0);
    expect(withSkip.map((t) => t.id)).toContain('spring-transaction-proxy');
    for (const t of withSkip) {
      const html = handbookTopicBody(t).join('\n');
      for (const id of t.noTermLinks!) {
        // 本文にその語の名前は出てくるが、リンクにはならない
        const names = termNames(TERMS).filter((n) => n.id === id).map((n) => n.name);
        expect(names.some((n) => t.sections.some((s) => s.text.some((p) => p.includes(n)))), `${t.id} の本文に ${id} の名前がある`).toBe(true);
        expect(html, `${t.id} は ${id} をリンクにしない`).not.toContain(`data-term="${id}"`);
      }
    }
  });
});

describe('topicTermLinker (項目 1 つ分の当て方。画面と書き出しが同じものを使う)', () => {
  it('項目の noTermLinks をそのまま skip に渡し、無い項目は今までどおり全部の語を当てる', () => {
    const names = termNames(T);
    expect(links(topicTermLinker(names, { noTermLinks: ['port'] })('ポートと TLS を使う'))).toEqual([{ text: 'TLS', id: 'tls' }]);
    expect(links(topicTermLinker(names, {})('ポートと TLS を使う'))).toEqual([
      { text: 'ポート', id: 'port' },
      { text: 'TLS', id: 'tls' },
    ]);
  });
});
