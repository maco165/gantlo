// ハンドブックの図のデータ (handbook/figures/<項目id>.json) を読む。画面 (screens/Handbook.tsx) だけが読み、項目を開いたときに取りに行く。
// 入口の JS を重くしないよう、content/handbook.ts とは分ける。書き出しは content/handbook-all.ts
import type { Figure } from '../lib/figures';

const FILES = import.meta.glob<{ figures: Figure[] }>('./handbook/figures/*.json', { import: 'default' });
/** 一覧の小さな絵 (SVG の文字列)。組み立てのときに図のデータから作る (vite.config.ts の ?thumb) */
const THUMBS = import.meta.glob<string>('./handbook/figures/*.json', { query: '?thumb', import: 'default', eager: true });

const cache = new Map<string, Promise<Figure[]>>();

/** 項目の図を読む。同じ項目には同じ Promise を返す (React の use で待つため)。図のまだ無い項目は空 */
export function loadFigures(id: string): Promise<Figure[]> {
  let p = cache.get(id);
  if (!p) {
    const load = FILES[`./handbook/figures/${id}.json`];
    p = load ? load().then((f) => f.figures) : Promise.resolve([]);
    cache.set(id, p);
  }
  return p;
}

/** 項目の小さな絵。図のまだ無い項目は undefined */
export const thumbOf = (id: string): string | undefined => THUMBS[`./handbook/figures/${id}.json`];
