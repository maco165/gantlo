// アニメーション (src/content/animations・components/AnimationStage.tsx・screens/AnimationScreen.tsx)
import { act, createElement, Suspense } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AnimationStage from '../src/components/AnimationStage';
import AnimationThumb, { ANIMATION_THUMBS, THUMB_H } from '../src/components/AnimationThumb';
import { ANIMATIONS, animationsForTopic } from '../src/content/animations';
import { ANIMATION_BODIES } from '../src/content/animations-all';
import { TOPICS } from '../src/content/handbook';
import { LESSONS } from '../src/content/index';
import { flatSteps, STAGE_H, STAGE_W } from '../src/lib/animation';
import { textWidth } from '../src/lib/figureText';
import { animationHref, parseRoute } from '../src/lib/route';
import { sitePages } from '../src/prerender/pages';
import AnimationScreen from '../src/screens/AnimationScreen';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

describe('アニメーションのデータ', () => {
  it('目録のつながり先 (ハンドブックの項目・レッスン) は実在し、手を動かす所 (実習のあるレッスンか、章の「手元で試す」) がある', () => {
    for (const a of ANIMATIONS) {
      expect(a.topics.filter((id) => !TOPICS.some((t) => t.id === id)), a.id).toEqual([]);
      const ls = a.lessons.map((id) => LESSONS.find((l) => l.id === id));
      expect(ls.every((l) => l !== undefined), a.id).toBe(true);
      const tries = ANIMATION_BODIES.find((x) => x.id === a.id)!.chapters.some((c) => c.code);
      expect(tries || ls.some((l) => l!.questions.some((q) => q.kind === 'lab')), a.id).toBe(true);
      for (const id of a.topics) expect(animationsForTopic(id)).toContain(a);
    }
  });

  it('どの章にも段と https の出典があり、題は重ならず、説明は 160 字まで', () => {
    for (const a of ANIMATION_BODIES) {
      expect(new Set(a.chapters.map((c) => c.title)).size).toBe(a.chapters.length);
      for (const ch of a.chapters) {
        expect(ch.steps.length, ch.title).toBeGreaterThan(1);
        expect(new Set(ch.steps.map((s) => s.title)).size, ch.title).toBe(ch.steps.length);
        expect(ch.sources.length, ch.title).toBeGreaterThan(0);
        for (const s of ch.sources) expect(s.url).toMatch(/^https:\/\/[^\s"<>]+$/);
        for (const s of ch.sources) if (s.url.includes('rfc-editor.org')) expect(s.url).toMatch(/\/rfc\/rfc\d+#section-\d+(\.\d+)*$/);
        for (const s of ch.steps) expect(s.text.length, s.title).toBeLessThanOrEqual(160);
      }
    }
  });

  it('図の部品は id が段の中で重ならず、箱も線も図の枠に収まり、箱の字は箱に収まる', () => {
    const bad: string[] = [];
    for (const a of ANIMATION_BODIES)
      for (const { step } of flatSteps(a)) {
        const ng = (m: string) => bad.push(`${a.id}「${step.title}」${m}`);
        expect(step.parts.length, step.title).toBeGreaterThan(0);
        const ids = step.parts.map((p) => p.id);
        for (const id of new Set(ids.filter((x, i) => ids.indexOf(x) !== i))) ng(`id ${id} が重なる`);
        for (const p of step.parts) {
          if (p.k === 'box') {
            if (p.x < 0 || p.y < 0 || p.x + p.w > STAGE_W || p.y + p.h > STAGE_H) ng(`箱 ${p.id} が枠の外`);
            for (const t of [p.t, p.s]) if (t && textWidth(t, 13) > p.w) ng(`箱「${t}」の字がはみ出す (${Math.round(textWidth(t, 13))} > ${p.w})`);
            if (p.s && p.h < 38) ng(`箱「${p.t}」は 2 行に低い`);
          } else if (p.k === 'text') {
            const w = textWidth(p.t, p.size);
            const x = p.align === 'start' ? p.x : p.align === 'end' ? p.x - w : p.x - w / 2;
            if (x < 0 || x + w > STAGE_W || p.y < 7 || p.y > STAGE_H - 7) ng(`字「${p.t}」が枠の外`);
            if (p.size < 13) ng(`字「${p.t}」が小さい`);
          } else {
            if (p.points.length < 2) ng(`線 ${p.id} の点が足りない`);
            for (const [x, y] of p.points) if (x < 0 || y < 0 || x > STAGE_W || y > STAGE_H) ng(`線 ${p.id} が枠の外`);
          }
        }
        expect(renderToStaticMarkup(createElement(AnimationStage, { parts: step.parts, scope: 'c', name: 'n' }))).not.toMatch(/NaN|undefined|Infinity/);
      }
    expect(bad).toEqual([]);
  });

  it('一覧のサムネイルは 1 本ずつあり、枠に収まり、読み上げない', () => {
    expect(Object.keys(ANIMATION_THUMBS).sort()).toEqual(ANIMATIONS.map((a) => a.id).sort());
    for (const [id, parts] of Object.entries(ANIMATION_THUMBS)) {
      expect(new Set(parts.map((p) => p.id)).size, id).toBe(parts.length);
      for (const p of parts) {
        const pts = p.k === 'box' ? [[p.x, p.y], [p.x + p.w, p.y + p.h]] : p.k === 'text' ? [[p.x, p.y]] : p.points;
        for (const [x, y] of pts) expect(x >= 0 && y >= 0 && x <= STAGE_W && y <= THUMB_H, `${id} ${p.id}`).toBe(true);
        if (p.k === 'box' && p.t) expect(textWidth(p.t, 13), `${id} ${p.t}`).toBeLessThanOrEqual(p.w);
      }
    }
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: true, media: query }));
    const html = renderToStaticMarkup(createElement(AnimationThumb, { id: 'search-to-page' }));
    vi.unstubAllGlobals();
    expect(html).toContain('aria-hidden="true"');
    expect(html).not.toContain('animateMotion');
  });

  it('書き出す HTML は、JS なしでも全部の説明と、章ごとの止まった図を持つ', () => {
    const pages = sitePages();
    for (const a of ANIMATION_BODIES) {
      const doc = new DOMParser().parseFromString(pages.find((p) => p.path === `animation/${a.id}/`)!.body, 'text/html');
      const text = doc.body.textContent!;
      for (const { step } of flatSteps(a)) expect(text).toContain(step.text);
      expect(doc.querySelectorAll('svg.as-svg--still')).toHaveLength(a.chapters.length);
      expect(doc.querySelectorAll('animateMotion')).toHaveLength(0);
    }
  });

  it('経路: 一覧・1 本・形の違う道', () => {
    expect(parseRoute(animationHref())).toEqual({ name: 'animation' });
    expect(parseRoute(animationHref('zero-to-app'))).toEqual({ name: 'animation', id: 'zero-to-app' });
    expect(parseRoute('/gantlo/animation/A_b/')).toEqual({ name: 'notFound' });
  });
});

describe('アニメーションの画面', () => {
  let host: HTMLDivElement;
  let root: Root;
  beforeEach(() => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: false, media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    // jsdom は配置をしない (どの位置も 0)。段を画面の下に置き、読む所の線を越えていないことにする
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockReturnValue({ top: 10_000, bottom: 0 } as DOMRect);
    Object.defineProperty(document, 'scrollingElement', { value: document.documentElement, configurable: true });
    host = document.createElement('div');
    document.body.appendChild(host);
    root = createRoot(host);
  });
  afterEach(async () => {
    await act(async () => root.unmount());
    host.remove();
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });
  const open = async (id: string) => {
    await act(async () => root.render(createElement(Suspense, null, createElement(AnimationScreen, { id }))));
    await vi.waitFor(() => expect(host.querySelector('.anim-stage')).not.toBeNull());
  };
  const button = (name: string) => [...host.querySelectorAll('button')].find((b) => b.textContent === name)!;

  it('次へ・前へで段と図が変わり、端では押せない', async () => {
    const a = ANIMATION_BODIES[0];
    await open(a.id);
    const steps = flatSteps(a);
    const name = () => host.querySelector('.as-svg')!.getAttribute('aria-label');
    expect(name()).toBe(`図: ${steps[0].step.title}`);
    expect(button('前へ').disabled).toBe(true);
    await act(async () => button('次へ').click());
    expect(name()).toBe(`図: ${steps[1].step.title}`);
    expect(host.querySelector('.anim-count')!.textContent).toBe(`2 / ${steps.length}`);
    await act(async () => button('前へ').click());
    expect(name()).toBe(`図: ${steps[0].step.title}`);
  });

  it('開くと自動で流れ、止めると進まず、再生で続く', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    await act(async () => root.render(createElement(Suspense, null, createElement(AnimationScreen, { id: ANIMATION_BODIES[1].id }))));
    expect(host.querySelector('.anim-stage')).not.toBeNull();
    const count = () => Number(host.querySelector('.anim-count')!.textContent!.split(' ')[0]);
    // 段の上端が読む所を過ぎ、下端はまだ見えている (その段を読んでいる)
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      return { top: this.classList.contains('is-now') ? 0 : 10_000, bottom: 10_000 } as DOMRect;
    });
    // 画面の更新を挟むため、1 秒ずつ進める
    const pass = async (ms: number) => {
      for (let t = 0; t < ms; t += 1000) await act(async () => void vi.advanceTimersByTime(1000));
    };
    expect(button('止める')).toBeDefined();
    await pass(30_000);
    expect(count()).toBeGreaterThan(1);
    // 読む人が動かし続けている間は送らない
    const at = count();
    for (let i = 0; i < 10; i++) {
      await pass(3000);
      await act(async () => void window.dispatchEvent(new Event('wheel')));
    }
    expect(count()).toBe(at);
    // 開いた枠を見ている間も送らない。閉じると続く
    const box = host.querySelector<HTMLDetailsElement>('.anim-toc')!;
    vi.mocked(Element.prototype.getBoundingClientRect).mockImplementation(function (this: Element) {
      return { top: this.tagName === 'DETAILS' || this.classList.contains('is-now') ? 0 : 10_000, bottom: 10_000 } as DOMRect;
    });
    box.open = true;
    await pass(40_000);
    expect(count()).toBe(at);
    box.open = false;
    await act(async () => button('止める').click());
    await pass(60_000);
    expect(count()).toBe(at);
    await act(async () => button('再生').click());
    await pass(30_000);
    expect(count()).toBeGreaterThan(at);
  });

  it('動きを減らす設定では、押すまで流れない', async () => {
    vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('reduced-motion'), media: query, addEventListener: () => {}, removeEventListener: () => {} }));
    await open(ANIMATION_BODIES[1].id);
    expect(button('再生')).toBeDefined();
    expect(host.querySelector('animateMotion')).toBeNull();
  });
});
