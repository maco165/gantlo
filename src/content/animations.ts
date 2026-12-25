// 「アニメーション」の目録。題・メニュー・リンクのためにすぐ読むので小さく保つ。中身 (animations/<id>.ts) は開いたときに読む
import type { Animation } from '../lib/animation';

/** topics は肉付けに読むハンドブックの項目、lessons は身につける問題と実習 (学びの順は docs/design.md) */
export type AnimationMeta = { id: string; title: string; summary: string; topics: readonly string[]; lessons: readonly string[] };

export const ANIMATIONS: readonly AnimationMeta[] = [
  {
    id: 'zero-to-app',
    title: '0 と 1 からソフトが動くまで',
    summary: '電気の高い・低いを 0 と 1 と読む所から始めて、スイッチ、足し算の回路、CPU、メモリー、起動、OS と登り、「2 + 3」と打つと画面に「5」が出るまでを、動く図で通して見ます。',
    topics: ['pc-circuits', 'pc-cpu', 'pc-memory', 'pc-boot', 'pc-os', 'lang-levels', 'lang-assembly', 'lang-execution', 'lang-memory', 'lang-concurrency', 'unix-to-containers'],
    lessons: ['tech-history-l10', 'tech-history-l15', 'tech-history-l18'],
  },
  {
    id: 'search-to-page',
    title: '検索してサイトが開くまで',
    summary: '手元のパソコンからルーターと DNS を通って Google のサーバーに届き、HTML をもらって画面に描き、検索して、選んだサイトが開くまでの行き来を、動く図で通して見ます。',
    topics: ['uri', 'dns', 'tcp', 'tls', 'http', 'http-cache', 'browser-rendering', 'browser-js-screen', 'browser-isolation', 'browser-storage', 'browser-history', 'arch-history-to-web'],
    lessons: ['main-w2-l1', 'main-w2-l3', 'main-w2-l4', 'main-w1-l1', 'main-w1-l5', 'main-w2-l5'],
  },
  {
    id: 'llm-answer',
    title: 'LLM が答えを書くまで',
    summary: '「日本の首都は」と打って答えが返るまでを、文を区切り、数に直し、言葉どうしを見比べ、次に来るものを確率で選ぶ、と動く図で追います。数の決め方 (学習) と、もっともらしく間違える理由、資料や道具の使い方まで通して見ます。',
    topics: ['arch-ai-history-llm', 'arch-rag-agents', 'arch-mcp', 'docs-for-ai-coding'],
    lessons: ['architecture-ai-l1', 'architecture-ai-l4', 'architecture-ai-l2', 'architecture-ai-l5', 'architecture-ai-l3'],
  },
];

/** ハンドブックの項目から、先にイメージをつかむアニメーションを引く */
export const animationsForTopic = (topic: string) => ANIMATIONS.filter((a) => a.topics.includes(topic));
export const findAnimation = (id: string) => ANIMATIONS.find((a) => a.id === id);

const FILES = import.meta.glob<Animation>('./animations/*.ts', { import: 'default' });
const cache = new Map<string, Promise<Animation>>();

/** 中身を読む。同じ id には同じ Promise を返す (React の use で待つため) */
export function loadAnimation(id: string): Promise<Animation> {
  let p = cache.get(id);
  if (!p) {
    p = FILES[`./animations/${id}.ts`]();
    cache.set(id, p);
  }
  return p;
}
