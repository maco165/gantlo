// PC の左のメニューを隠しているかどうか。進捗とは別のキーに置く (進捗の書き出し・読み込み・消去に混ぜない)。
import { useSyncExternalStore } from 'react';

export const NAV_HIDDEN_KEY = 'gantlo.nav.hidden';

const listeners = new Set<() => void>();
/** このページで選んだ値。まだ選んでいなければ undefined で、残した値を読む (保存できないブラウザでも、開いている間は効く) */
let chosen: boolean | undefined;

export function isNavHidden(): boolean {
  if (chosen !== undefined) return chosen;
  try {
    chosen = window.localStorage.getItem(NAV_HIDDEN_KEY) === '1';
  } catch {
    chosen = false;
  }
  return chosen;
}

export function setNavHidden(hidden: boolean): void {
  chosen = hidden;
  try {
    if (hidden) window.localStorage.setItem(NAV_HIDDEN_KEY, '1');
    else window.localStorage.removeItem(NAV_HIDDEN_KEY);
  } catch {
    // 残せなくても、開いている間は効く
  }
  for (const notify of listeners) notify();
}

const subscribe = (notify: () => void) => {
  listeners.add(notify);
  return () => void listeners.delete(notify);
};

export function useNavHidden(): boolean {
  return useSyncExternalStore(subscribe, isNavHidden, () => false);
}
