import { useEffect, useState } from 'react';

// 経路は # の無い URL (/gantlo/plan/ など) で、History API で切り替える。
// 検索エンジンは # の後ろを別のページとして扱わないため。
export type PageName = 'plan' | 'review' | 'exam' | 'test-exam' | 'arch-exam' | 'progress' | 'glossary' | 'settings' | 'about' | 'try';
export type CourseId = 'main' | 'spring' | 'tech-history' | 'mgmt-history' | 'security' | 'test-basics' | 'test-techniques' | 'test-practice' | 'architecture';
export type Route =
  | { name: 'home' }
  | { name: 'page'; page: PageName }
  | { name: 'course'; course: CourseId }
  /** レッスンの id があるかは画面の側で見る (無ければ 404)。経路は問題データを読まない */
  | { name: 'lesson'; lessonId: string }
  /** ハンドブック。topic が無ければ一覧。項目の id があるかは画面の側で見る (無ければ 404) */
  | { name: 'handbook'; topic?: string }
  /** アニメーション (動く図で通して見る)。id が無ければ一覧。id があるかは画面の側で見る */
  | { name: 'animation'; id?: string }
  | { name: 'notFound' };

/** サイトの置き場所 (vite の base。/gantlo/) */
export const BASE = import.meta.env.BASE_URL;

const PAGES: readonly PageName[] = ['plan', 'review', 'exam', 'test-exam', 'arch-exam', 'progress', 'glossary', 'settings', 'about', 'try'];
export const COURSES: readonly { id: CourseId; title: string }[] = [
  { id: 'main', title: '本編 4 週' },
  { id: 'spring', title: 'Spring Boot の流れ' },
  { id: 'tech-history', title: '技術の歴史' },
  { id: 'mgmt-history', title: '管理の歴史' },
  { id: 'security', title: 'セキュリティ' },
  { id: 'test-basics', title: 'テスト設計 初級' },
  { id: 'test-techniques', title: 'テスト設計 中級' },
  { id: 'test-practice', title: 'テスト設計 応用' },
  { id: 'architecture', title: 'アーキテクチャ' },
];

/** URL の道 (pathname) から画面を決める。知らない道は 404 にする (ホームの中身を別の URL で重ねて出さない) */
export function parseRoute(pathname: string): Route {
  // 末尾の index.html を落とし、末尾の / を揃えてから比べる (/gantlo・/gantlo/・/gantlo/index.html を同じに扱う)
  const trimmed = pathname.replace(/\/index\.html$/, '/');
  const p = trimmed.endsWith('/') ? trimmed : `${trimmed}/`;
  const rest = p.startsWith(BASE) ? p.slice(BASE.length) : p.replace(/^\//, '');
  const parts = rest.split('/').filter(Boolean);
  if (parts.length === 0) return { name: 'home' };
  if (parts.length === 1 && (PAGES as readonly string[]).includes(parts[0])) return { name: 'page', page: parts[0] as PageName };
  if (parts.length === 2 && parts[0] === 'course') {
    const course = COURSES.find((c) => c.id === parts[1]);
    if (course) return { name: 'course', course: course.id };
  }
  if (parts[0] === 'handbook' && parts.length === 1) return { name: 'handbook' };
  if (parts[0] === 'handbook' && parts.length === 2 && /^[a-z0-9-]+$/.test(parts[1])) return { name: 'handbook', topic: parts[1] };
  if (parts[0] === 'animation' && parts.length === 1) return { name: 'animation' };
  if (parts[0] === 'animation' && parts.length === 2 && /^[a-z0-9-]+$/.test(parts[1])) return { name: 'animation', id: parts[1] };
  if (parts.length === 2 && parts[0] === 'lesson') {
    // 壊れた %xx (例: %E0) は decodeURIComponent が投げるので、知らない道として扱う
    try {
      return { name: 'lesson', lessonId: decodeURIComponent(parts[1]) };
    } catch {
      return { name: 'notFound' };
    }
  }
  return { name: 'notFound' };
}

export const homeHref = BASE;
export const pageHref = (page: PageName) => `${BASE}${page}/`;
export const courseHref = (course: CourseId) => `${BASE}course/${course}/`;
export const lessonHref = (lessonId: string) => `${BASE}lesson/${encodeURIComponent(lessonId)}/`;
export const handbookHref = (topic?: string) => (topic ? `${BASE}handbook/${topic}/` : `${BASE}handbook/`);
export const animationHref = (id?: string) => (id ? `${BASE}animation/${id}/` : `${BASE}animation/`);

/**
 * 同じサイトの中のリンクなら、そのリンクを返す (ページを読み直さずに画面だけ切り替える)。
 * 修飾キー付き・左以外のボタン・新しいタブ・保存・別のサイト・置き場所の外のリンクは奪わず null を返す。
 * 今と同じ道で # だけが違うリンク (本文へ飛ぶリンクなど) も奪わない。ブラウザの # の移動に任せ、画面を移ったことにしない
 */
export function isInternalClick(e: MouseEvent): HTMLAnchorElement | null {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return null;
  const a = (e.target as Element | null)?.closest?.('a');
  if (!a || a.target === '_blank' || a.hasAttribute('download')) return null;
  const url = new URL(a.href, window.location.href);
  if (url.origin !== window.location.origin || !url.pathname.startsWith(BASE)) return null;
  if (url.hash !== '' && url.pathname === window.location.pathname) return null;
  return a;
}

/** 画面を移ったら先頭へ戻す。AppShell (height は fill) では window ではなく main の箱がスクロールする */
export function scrollToTop() {
  const main = document.getElementById('astryx-app-shell-main');
  if (main) main.scrollTo(0, 0);
  else window.scrollTo(0, 0);
}

/**
 * 移った先の画面の # の位置へスクロールする。画面は開いたときに JS を読むので、要素が出るまで 1 フレームずつ待つ (3 秒まで)
 */
export function scrollToHash(hash: string, deadline = Date.now() + 3000) {
  let id: string;
  try {
    id = decodeURIComponent(hash.slice(1));
  } catch {
    return scrollToTop();
  }
  const el = document.getElementById(id);
  if (el) settleScroll(el);
  else if (Date.now() < deadline) requestAnimationFrame(() => scrollToHash(hash, deadline));
  else scrollToTop();
}

/**
 * 要素の位置へ送り、上の箱の高さが確定して位置がずれたら送り直す (画面の JS・本文・書体があとから届くと、
 * 上の箱の高さが変わって一度では届かないことがある)。位置が 2 フレーム続けて動かなくなるか、0.6 秒で止める。
 * 読む人がスクロールしたら (wheel・touch・キー) すぐやめる
 */
function settleScroll(el: HTMLElement, until = Date.now() + 600) {
  let last = Number.NaN;
  let still = 0;
  let stopped = false;
  const stop = () => {
    stopped = true;
  };
  const opts = { once: true, passive: true } as const;
  window.addEventListener('wheel', stop, opts);
  window.addEventListener('touchstart', stop, opts);
  window.addEventListener('keydown', stop, opts);
  const step = () => {
    if (stopped || !el.isConnected) return;
    el.scrollIntoView?.();
    const top = el.getBoundingClientRect().top;
    still = Math.abs(top - last) < 1 ? still + 1 : 0;
    last = top;
    if (still < 2 && Date.now() < until) requestAnimationFrame(step);
  };
  step();
}

/** 最後に見た道と ? の後ろ。戻る・進むが # だけの移動かを見分けるのに使う */
let lastUrl = '';
const currentUrl = () => window.location.pathname + window.location.search;

/** 画面の中で選んだものを ? の後ろに残す (履歴は足さない)。項目を開いて戻ったときと、読み直したときに同じ形で出すため。空の値は外す */
export function replaceQuery(values: Record<string, string>): void {
  const query = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(values)) v ? query.set(k, v) : query.delete(k);
  const s = query.toString();
  try {
    window.history.replaceState(window.history.state, '', window.location.pathname + (s && `?${s}`) + window.location.hash);
  } catch {
    // Safari は短い間に何度も書き換えると断る。選んだものは画面には出ているので、そのまま続ける
  }
  lastUrl = currentUrl();
}

/**
 * 今の画面と、2 つの合図を返す。
 * - nav: 画面を移る操作の回数。同じ画面のリンクを押したときも、戻るでも増える。
 *   ただし # だけが違うリンクと、# だけが変わる戻る・進むでは増やさない (道が同じなので画面は移っていない)。
 *   画面をやり直す合図 (レッスンの key) に使う
 * - close: 移動の操作の回数。nav が増えるときと、# だけが変わる戻る・進むでも増える。スマホのメニューを閉じる合図に使う
 */
export function useRoute(): { route: Route; nav: number; close: number } {
  const [state, setState] = useState(() => ({ route: parseRoute(window.location.pathname), nav: 0, close: 0 }));
  useEffect(() => {
    // # の移動でも popstate が来るので、道と ? の後ろが変わったかを最後に見たものと比べる
    lastUrl = currentUrl();
    // # 付きの URL を直に開いたとき (共有や読み直し)。画面の本文はあとから読むので、ブラウザの # の移動に任せず、出るまで待って送る
    if (window.location.hash) scrollToHash(window.location.hash);
    const go = (pathname: string) => {
      lastUrl = currentUrl();
      setState((s) => ({ route: parseRoute(pathname), nav: s.nav + 1, close: s.close + 1 }));
    };
    const onPop = () => {
      // 道も ? の後ろも同じ戻る・進むは # だけの移動 (同じものを pushState することはない)。画面はそのままで、メニューだけ閉じる
      if (currentUrl() === lastUrl) {
        setState((s) => ({ ...s, close: s.close + 1 }));
        return;
      }
      go(window.location.pathname);
      // 戻る・進むで別のページの # へ移ったときも、その位置へ送る
      if (window.location.hash) scrollToHash(window.location.hash);
    };
    const onClick = (e: MouseEvent) => {
      const a = isInternalClick(e);
      if (!a) return;
      e.preventDefault();
      const url = new URL(a.href, window.location.href);
      // 道と ? の後ろ (試す画面の ?preset= など) と # (別のページの語の位置へ飛ぶリンク。例: ハンドブック → 用語集の #term-http) を残す
      if (url.pathname + url.search !== window.location.pathname + window.location.search) window.history.pushState(null, '', url.pathname + url.search + url.hash);
      go(url.pathname);
      if (url.hash) scrollToHash(url.hash);
      else scrollToTop();
    };
    window.addEventListener('popstate', onPop);
    document.addEventListener('click', onClick);
    return () => {
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('click', onClick);
    };
  }, []);
  return state;
}
