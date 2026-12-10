import { useEffect } from 'react';
import type { ColorMode } from './progress';
import { useMediaQuery } from './useMediaQuery';

/**
 * ブラウザの上端の色 (meta theme-color)。テーマの地 (--color-background-body。src/themes/gantlo) と同じ値。
 * index.html の先読みの script と meta にも同じ値を書く (tests/color-mode.test.ts が突き合わせる)
 */
export const THEME_COLORS = { light: '#f5f4f0', dark: '#101314' } as const;

/** meta theme-color を、今出ている画面の色に合わせる。「端末に合わせる」なら OS の設定の変化にも付いていく */
export function useThemeColor(mode: ColorMode): void {
  const osLight = useMediaQuery('(prefers-color-scheme: light)');
  const color = THEME_COLORS[mode === 'light' || (mode === 'system' && osLight) ? 'light' : 'dark'];
  useEffect(() => {
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
  }, [color]);
}
