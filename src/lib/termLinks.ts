// 本文の中の用語集の語を見つけ、用語集のその語へのリンクにする (ハンドブックで使う)。
// 当て方はクラネイ (kcna-dojo) の src/lib/termLinks.ts と同じ。ただし英数字の語の境目に / と : を足した (TCP/IP・HTTP/2 と、HTTP/2 の擬似ヘッダー :scheme のため)。画面 (screens/Handbook.tsx) と書き出す HTML (prerender/pages.ts) が同じものを使う
import type { GlossaryTerm } from './glossary';

export type TermPiece = string | { text: string; id: string };

const ASCII = /[A-Za-z0-9]/;
/** 英数字の語は、前後が英数字・ハイフン・ドット・下線・スラッシュでないときだけ当てる (IP が HTTP や IPv6 に、GET が GETS に当たらないように) */
const WORD_CHAR = /[A-Za-z0-9_./:-]/;
/** カタカナの語は、前後がカタカナでないときだけ当てる (ポートの中のポ、ヘッダーフィールドの中のヘッダーに当てない) */
const KATAKANA = /[ァ-ヺー]/;
/** 漢字で始まる語は、直前がカタカナか漢字なら当てない (複合語の一部) */
const KANJI = /[一-鿿]/;
const KANA_OR_KANJI = /[ァ-ヺー一-鿿]/;
/** 本文ではふつうの言葉として使うことが多く、用語集の語の意味に限らない別名 */
const TOO_GENERAL = new Set(['資源']);

/**
 * 語と別名から、本文に当てる名前の一覧を作る。長い名前を先に試す (TLS ハンドシェイクを TLS より先に)。
 * 括弧の付いた名前は括弧の前だけを使い、1 字の名前は使わない
 */
export function termNames(terms: readonly Pick<GlossaryTerm, 'id' | 'term' | 'aliases'>[]): { name: string; id: string }[] {
  const out = new Map<string, string>();
  for (const t of terms) {
    for (const raw of [t.term, ...(t.aliases ?? [])]) {
      const name = raw.replace(/\s*\(.*\)\s*$/, '').trim();
      if (name.length < 2 || /[()]/.test(name) || TOO_GENERAL.has(name) || out.has(name)) continue;
      out.set(name, t.id);
    }
  }
  return [...out].map(([name, id]) => ({ name, id })).sort((a, b) => b.name.length - a.name.length);
}

/** ハンドブックの項目 1 つの本文に当てる関数。項目の noTermLinks の語はリンクにしない (画面と書き出しが同じものを使う) */
export const topicTermLinker = (names: readonly { name: string; id: string }[], topic: { noTermLinks?: readonly string[] }) => makeTermLinker(names, topic.noTermLinks ?? []);

/**
 * 1 ページの中で、それぞれの語の最初の 1 回だけをリンクにする関数を作る (同じ語のリンクが何度も並ぶと読みにくい)。
 * 本文を描く順に呼ぶ。skip の語は最初から済みにする (リンクにしない)
 */
export function makeTermLinker(names: readonly { name: string; id: string }[], skip: readonly string[] = []) {
  const seen = new Set<string>(skip);
  return (text: string): TermPiece[] => {
    const out: TermPiece[] = [];
    let rest = text;
    let plain = '';
    outer: while (rest) {
      for (const { name, id } of names) {
        if (!rest.startsWith(name)) continue;
        const last = out[out.length - 1];
        const before = plain ? plain.slice(-1) : last ? (typeof last === 'string' ? last : last.text).slice(-1) : '';
        const after = rest.charAt(name.length);
        if (ASCII.test(name.charAt(0)) && WORD_CHAR.test(before)) continue;
        if (ASCII.test(name.charAt(name.length - 1)) && WORD_CHAR.test(after)) continue;
        if ((KATAKANA.test(name.charAt(0)) || KANJI.test(name.charAt(0))) && KANA_OR_KANJI.test(before)) continue;
        if (KATAKANA.test(name.charAt(name.length - 1)) && KATAKANA.test(after)) continue;
        if (seen.has(id)) {
          // 2 回目からは文字のまま。長い名前ごと飛ばして、中の短い語に当たらないようにする
          plain += name;
        } else {
          seen.add(id);
          if (plain) out.push(plain);
          plain = '';
          out.push({ text: name, id });
        }
        rest = rest.slice(name.length);
        continue outer;
      }
      plain += rest[0];
      rest = rest.slice(1);
    }
    if (plain) out.push(plain);
    return out;
  };
}
