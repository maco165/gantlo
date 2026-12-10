// 画面の色 (端末に合わせる・ライト・ダーク): 記録への残り方、index.html の先読みの script、テーマのダークの値が Gothic のままであること。
// 設定の画面での切り替えは settings.test.ts、ブラウザでの見え方は scripts/e2e-contrast.mjs で見る。
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { gothicTheme } from '@astryxdesign/theme-gothic/built';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { STORAGE_KEY, colorMode, emptyProgress, loadProgress, parseImport, replaceWithImported, resetProgress, saveProgress, setProfile } from '../src/lib/progress';
import { THEME_COLORS } from '../src/lib/themeColor';
import { gantloTheme } from '../src/themes/gantlo/gantlo';
import { gantloTheme as sourceTheme } from '../src/themes/gantlo/gantloTheme';

const html = readFileSync(join(__dirname, '../index.html'), 'utf8');

describe('画面の色の記録 (profile.colorMode)', () => {
  beforeEach(() => localStorage.clear());

  it('選んでいなければダーク。記録にも残さない', () => {
    expect(colorMode(emptyProgress())).toBe('dark');
    expect(setProfile(emptyProgress(), { dailyGoalXp: 10 }).profile).toEqual({ dailyGoalXp: 10 });
  });

  it('選んだ色が残り、読み直しても、ほかの設定を変えても保つ。ダークに戻すと記録から消える', () => {
    for (const mode of ['light', 'system'] as const) {
      saveProgress(setProfile(emptyProgress(), { colorMode: mode }));
      expect(colorMode(loadProgress())).toBe(mode);
      expect(colorMode(setProfile(loadProgress(), { dailyGoalXp: 10 }))).toBe(mode);
      const back = setProfile(loadProgress(), { colorMode: 'dark' });
      expect(colorMode(back)).toBe('dark');
      expect(back.profile).not.toHaveProperty('colorMode');
    }
  });

  it('色を選んだだけでは、決めていない目標を記録に書かない。その書き出しを読み込んでも、今の端末の目標を消さない', () => {
    const onlyColor = setProfile(emptyProgress(), { colorMode: 'light' });
    expect(onlyColor.profile).toEqual({ colorMode: 'light' });
    expect(setProfile(emptyProgress(), { colorMode: 'dark' }).profile).toEqual({});
    saveProgress(onlyColor);
    expect(loadProgress().profile).toEqual({ colorMode: 'light' });
    const current = setProfile(emptyProgress(), { dailyGoalXp: 50, weeklyGoalDays: 5 });
    expect(replaceWithImported(current, loadProgress()).profile).toEqual({ dailyGoalXp: 50, weeklyGoalDays: 5 });
  });

  it('知らない値は捨てる', () => {
    for (const bad of ['pink', '', 1, null, ['light'], { mode: 'light' }]) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ ...emptyProgress(), profile: { dailyGoalXp: 20, colorMode: bad } }));
      expect(loadProgress().profile, JSON.stringify(bad)).toEqual({ dailyGoalXp: 20 });
    }
  });

  it('書き出しには選んだ色が入る。読み込んでも今の端末の色を残す。記録を消しても残る', () => {
    const light = setProfile(emptyProgress(), { colorMode: 'light', dailyGoalXp: 50 });
    const text = JSON.stringify(light);
    const r = parseImport(text, text.length);
    if (!r.ok) throw new Error(r.reason);
    expect(colorMode(r.progress)).toBe('light');
    // 今の端末はダーク (選んでいない) → 読み込んでもダークのまま。ほかの設定は読み込んだ値
    expect(replaceWithImported(emptyProgress(), r.progress).profile).toEqual({ dailyGoalXp: 50 });
    // 今の端末は「端末に合わせる」→ そのまま
    const system = setProfile(emptyProgress(), { colorMode: 'system' });
    expect(replaceWithImported(system, r.progress).profile).toEqual({ dailyGoalXp: 50, colorMode: 'system' });
    expect(colorMode(replaceWithImported(system, emptyProgress()))).toBe('system');
    expect(colorMode(resetProgress(light))).toBe('light');
  });
});

describe('index.html の先読みの script', () => {
  const script = /<script>([\s\S]*?)<\/script>/.exec(html)?.[1] ?? '';
  const meta = document.createElement('meta');
  const reset = () => {
    localStorage.clear();
    meta.name = 'theme-color';
    meta.content = THEME_COLORS.dark;
    document.documentElement.setAttribute('data-theme', 'dark');
  };
  beforeEach(() => {
    reset();
    document.head.append(meta);
  });
  afterEach(() => meta.remove());

  /** 記録 stored と OS の設定で script を動かし、html の data-theme と上端の色を返す */
  const run = (stored: string | null, osLight: boolean) => {
    reset();
    if (stored !== null) localStorage.setItem(STORAGE_KEY, stored);
    new Function('matchMedia', script)((q: string) => ({ matches: q.includes('light') === osLight }));
    return [document.documentElement.getAttribute('data-theme'), meta.content];
  };
  const saved = (mode: unknown) => JSON.stringify({ ...emptyProgress(), profile: { dailyGoalXp: 30, colorMode: mode } });

  it('選んでいない人・知らない値・壊れた記録・形の違う記録は、OS の設定に関わらずダーク', () => {
    expect(script).not.toBe('');
    for (const s of [null, saved('dark'), saved('pink'), '{', 'null', '[]', JSON.stringify({ v: 2, profile: { colorMode: 'light' } })]) {
      expect(run(s, true), String(s)).toEqual(['dark', THEME_COLORS.dark]);
    }
  });

  it('ライトを選んだ人は、OS の設定に関わらずライト', () => {
    for (const osLight of [true, false]) expect(run(saved('light'), osLight)).toEqual(['light', THEME_COLORS.light]);
  });

  it('端末に合わせる人は data-theme を外し、上端の色を OS の設定に合わせる', () => {
    expect(run(saved('system'), true)).toEqual([null, THEME_COLORS.light]);
    expect(run(saved('system'), false)).toEqual([null, THEME_COLORS.dark]);
  });

  it('index.html の既定はダークで、色の値とテーマの名前はテーマと同じ。script は head の中、上端の色の meta のあとで動く', () => {
    expect(html).toContain(`<html lang="ja" data-theme="dark" data-astryx-theme="${gantloTheme.name}">`);
    expect(html).toContain(`<meta name="theme-color" content="${THEME_COLORS.dark}" />`);
    const body = `light-dark(${THEME_COLORS.light}, ${THEME_COLORS.dark})`;
    expect(gantloTheme.tokens['--color-background-body']).toBe(body);
    expect(html).toContain(`background: ${body}`);
    expect(html.indexOf('<script>')).toBeGreaterThan(html.indexOf('name="theme-color"'));
    expect(html.indexOf('<script>')).toBeLessThan(html.indexOf('</head>'));
  });
});

describe('テーマ (src/themes/gantlo)', () => {
  /** light-dark(a, b) のダークの側 b だけを残す (a と b は 1 つの色) */
  const darkSide = (v: string) => v.replace(/light-dark\(([^(),]+), ([^(),]+)\)/g, '$2');
  const gothic = gothicTheme.tokens as Record<string, string>;
  const built = gantloTheme.tokens as Record<string, string>;

  it('ダークの token は Gothic のまま 1 つも変えない', () => {
    expect(Object.fromEntries(Object.entries(built).map(([k, v]) => [k, darkSide(v)]))).toEqual(gothic);
  });

  it('部品の決まりも Gothic のまま。違うのは危ない操作のボタンの地だけで、ダークでは同じ色', () => {
    const changed = structuredClone(gantloTheme.components) as Record<string, Record<string, Record<string, unknown>>>;
    expect(changed.button['variant:destructive'].backgroundColor).toBe('var(--color-background-red)');
    expect(gothic['--color-background-red']).toBe(gothic['--color-error']);
    changed.button['variant:destructive'].backgroundColor = 'var(--color-error)';
    expect(changed).toEqual(gothicTheme.components);
  });

  it('ライトのコードの色は、枠の地と 4.5:1 以上 (色付けは CSS の ::highlight で、e2e-contrast の要素ごとの測り方では見えないため、値で見る)', () => {
    const light = (k: string) => built[k].replace(/light-dark\(([^(),]+), ([^(),]+)\)/g, '$1');
    const lum = (hex: string) => {
      const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ground = lum(light('--color-syntax-background'));
    const names = Object.keys(built).filter((k) => /^--color-syntax-/.test(k) && !/-(background|added|removed|diff-header|added-marker|removed-marker)$/.test(k));
    expect(names.length).toBeGreaterThan(10);
    for (const k of names) expect((ground + 0.05) / (lum(light(k)) + 0.05), k).toBeGreaterThanOrEqual(4.5);
  });

  it('組み立てた出力 (gantlo.js・gantlo.css) の色は、元 (gantloTheme.ts) と同じ (組み立て直しの忘れが無い)', () => {
    const flat = (v: unknown) => (Array.isArray(v) ? `light-dark(${v[0]}, ${v[1]})` : v);
    const css = readFileSync(join(__dirname, '../src/themes/gantlo/gantlo.css'), 'utf8');
    const colors = Object.entries(sourceTheme.tokens as Record<string, unknown>).filter(([k]) => /^--(color|shadow)-/.test(k));
    expect(colors.length).toBeGreaterThan(80);
    for (const [k, v] of colors) {
      expect(built[k], k).toBe(flat(v));
      expect(css, k).toContain(`${k}: ${flat(v)};`);
    }
    expect(gantloTheme.components).toEqual(sourceTheme.components);
    // 部品の決まりも CSS に出ている (危ない操作のボタンの地)
    expect(css).toMatch(/data-variant="destructive"\] \{\s*background-color: var\(--color-background-red\);/);
  });
});
