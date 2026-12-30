import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { use, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import AnimationStage from '../components/AnimationStage';
import StatusLine from '../components/StatusLine';
import { chaptersOf } from '../content/animation-chapters';
import { ANIMATIONS, findAnimation, loadAnimation, type AnimationMeta } from '../content/animations';
import { findLessonMeta } from '../content/catalog';
import { findTopic } from '../content/handbook';
import { chapterId, dwell, flatSteps, NEXT, stepId, type Chapter } from '../lib/animation';
import { fieldOfAnimation } from '../lib/fields';
import { ANIMATION_HOWTO, ANIMATION_LEAD, ANIMATION_TITLE } from '../lib/pageMeta';
import { animationHref, handbookHref, lessonHref, replaceQuery } from '../lib/route';
import { ANIMATION_OK, NOT_FOUND } from '../lib/status';
import { useMediaQuery } from '../lib/useMediaQuery';
import StatusPage from './StatusPage';

/** 開いてから、1 段目へ送るまでの時間 (題と要約に目を通す間) */
const INTRO_MS = 5000;

/** 解くレッスンの一覧の場所 (一覧の画面の「関係するレッスン」から来る) */
const SOLVE_ID = 'anim-solve';

/** スクロールする箱。AppShell では main の箱 (route.ts の scrollToTop と同じ) */
const scroller = (): HTMLElement => document.getElementById('astryx-app-shell-main') ?? (document.scrollingElement as HTMLElement);

/** 読む人が、流れとは別のことをしているか: ほかのタブを見ている・字を選んでいる・開いた枠 (章の一覧・手元で試す) が見えている */
function busy(): boolean {
  if (document.hidden || window.getSelection()?.isCollapsed === false) return true;
  return [...document.querySelectorAll('.anim details[open]')].some((d) => {
    const r = d.getBoundingClientRect();
    return r.bottom > 0 && r.top < window.innerHeight;
  });
}

function Index() {
  const [at, setAt] = useState(() => (findAnimation(new URLSearchParams(window.location.search).get('pick') ?? '') ?? ANIMATIONS[0]).id);
  const pick = (id: string) => {
    setAt(id);
    replaceQuery({ pick: id });
  };
  const a = findAnimation(at)!;
  const chapters = chaptersOf(at);
  const href = animationHref(at);
  return (
    <div className="page page--wide page--index">
      <header className="index-head">
        <h1>{ANIMATION_TITLE}</h1>
        <p>{ANIMATION_LEAD}</p>
      </header>
      <div role="group" aria-label="アニメーションを選ぶ" className="film-picks">
        {ANIMATIONS.map((x) => (
          <button key={x.id} type="button" className="film-pick" aria-pressed={x.id === at} onClick={() => pick(x.id)}>
            <span className="film-pick__field">
              {fieldOfAnimation(x.id)?.name}・{chaptersOf(x.id).length} 章
            </span>
            <span className="film-pick__title">{x.title}</span>
          </button>
        ))}
      </div>
      <section aria-labelledby="film-title">
        <header className="film-head">
          <div>
            <h2 id="film-title">{a.title}</h2>
            <p>{ANIMATION_HOWTO}</p>
          </div>
          <a className="btn btn--primary" href={href}>
            はじめから見る
          </a>
        </header>
        <ol className="film-chapters">
          {chapters.map((t, i) => (
            <li key={t}>
              <a href={`${href}#${chapterId(i)}`}>
                <code>{i + 1}</code>
                <span>{t}</span>
                <span className="film-chapters__track" aria-hidden="true">
                  <span style={{ left: `${(i / chapters.length) * 100}%`, width: `${100 / chapters.length}%` }} />
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>
      <section className="film-after">
        <h2>
          見たあとに読む <code>{a.topics.length}</code>
        </h2>
        <p>
          {a.topics.map((id) => (
            <a key={id} href={handbookHref(id)}>
              {findTopic(id)?.title ?? id}
            </a>
          ))}
        </p>
        <h2>そのあと解く</h2>
        <p>
          <a href={`${href}#${SOLVE_ID}`}>関係するレッスン {a.lessons.length} つ</a>
        </p>
      </section>
    </div>
  );
}

function ChapterEnd({ ch }: { ch: Chapter }) {
  return (
    <div className="anim-end">
      {ch.code && (
        <details className="anim-try">
          <summary>手元で試す</summary>
          <pre className="hb-code__body">
            <code>{ch.code.text}</code>
          </pre>
          <p>出力の例</p>
          <pre className="hb-code__body">
            <code>{ch.code.output}</code>
          </pre>
          {ch.code.note && <p>{ch.code.note}</p>}
        </details>
      )}
      <p className="tap-links">
        <Text type="supporting">出典: </Text>
        {ch.sources.map((s, i) => (
          <span key={s.url} className="joined">
            {i > 0 && <span className="joined__sep">・</span>}
            <Link href={s.url} isExternalLink newTabLabel="(新しいタブで開きます)">
              {s.label}
            </Link>
          </span>
        ))}
      </p>
    </div>
  );
}

function Player({ meta }: { meta: AnimationMeta }) {
  const a = use(loadAnimation(meta.id));
  const steps = useMemo(() => flatSteps(a), [a]);
  const [at, setAt] = useState(0);
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  // 開いたら流れ始める。動きを減らす設定では、押すまで流さない
  const [playing, setPlaying] = useState(!still);
  /** 読む人が動かした回数。増えたら、その段の時間を数え直す */
  const [moved, setMoved] = useState(0);
  const stage = useRef<HTMLDivElement>(null);
  /** ボタンか自動再生で送っている途中の行き先。着くまでは、通り過ぎる段で図を替えない (前の段へ一瞬戻るため) */
  const goal = useRef<{ i: number; until: number } | null>(null);
  const cur = steps[at];

  /** 今の段を決める線。図が横にあれば画面の中ほど、上にあれば (スマホ) 図の下の、残りの 3 割 */
  const lineY = useCallback(() => {
    const el = stage.current;
    const beside = window.matchMedia?.('(min-width: 1024px)').matches;
    if (beside || !el) return window.innerHeight * 0.45;
    // まだ上に留まっていない (ページの頭) 時も、留まった後の図の下端で測る
    const bottom = (parseFloat(getComputedStyle(el).top) || 0) + el.offsetHeight;
    return bottom + (window.innerHeight - bottom) * 0.3;
  }, []);
  const elOf = useCallback((i: number) => document.getElementById(stepId(steps[i].c, steps[i].s)), [steps]);

  const go = useCallback(
    (i: number) => {
      const el = elOf(i);
      if (!el) return;
      goal.current = { i, until: Date.now() + 1500 };
      setAt(i);
      scroller().scrollBy?.({ top: el.getBoundingClientRect().top - lineY() + 32, behavior: still ? 'auto' : 'smooth' });
    },
    [elOf, lineY, still],
  );

  // 読んでいる所の段を図に出す
  useEffect(() => {
    const el = scroller();
    let frame = 0;
    const update = () => {
      frame = 0;
      const y = lineY();
      let now = 0;
      steps.forEach((_, i) => {
        if ((elOf(i)?.getBoundingClientRect().top ?? Infinity) <= y) now = i;
      });
      if (goal.current) {
        if (now !== goal.current.i && Date.now() < goal.current.until) return;
        goal.current = null;
      }
      setAt(now);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    const target: HTMLElement | Window = el === document.scrollingElement ? window : el;
    target.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      target.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
      cancelAnimationFrame(frame);
    };
  }, [steps, elOf, lineY]);

  // 自動再生。読む人が動かしたら待ち、その場所から続ける
  useEffect(() => {
    if (!playing) return;
    const top = () => (elOf(at)?.getBoundingClientRect().top ?? 0) - lineY();
    // まだ 1 段目が読む所に来ていない (ページの頭) なら、先にそこへ送る
    const intro = at === 0 && top() > 0;
    if (at >= steps.length - 1) {
      setPlaying(false);
      return;
    }
    const timer = setTimeout(
      () => {
        const el = elOf(at);
        // 章の終わりの出典などを読んでいる間と、ほかのことをしている間は送らない
        if (busy() || (el && el.getBoundingClientRect().bottom < lineY())) setMoved((n) => n + 1);
        else if (intro) {
          go(0);
          setMoved((n) => n + 1);
        } else go(at + 1);
      },
      intro ? INTRO_MS : dwell(steps[at].step),
    );
    return () => clearTimeout(timer);
  }, [playing, at, moved, steps, go, elOf, lineY]);
  // 読む人が触ったら、送っている途中でもやめて、その段の時間を数え直す
  useEffect(() => {
    const touched = (e: Event) => {
      if (e.type !== 'pointerdown') goal.current = null;
      setMoved((n) => n + 1);
    };
    const events = ['wheel', 'touchmove', 'keydown', 'pointerdown'] as const;
    for (const e of events) window.addEventListener(e, touched, { passive: true });
    return () => {
      for (const e of events) window.removeEventListener(e, touched);
    };
  }, []);

  const others = ANIMATIONS.filter((x) => x.id !== meta.id);
  return (
    <div className="page anim">
      <h1 className="page__title">{meta.title}</h1>
      <StatusLine status={ANIMATION_OK} request={`GET /animation/${meta.id}`} />
      <Text type="body">{meta.summary}</Text>
      <details className="anim-toc">
        <summary>章の一覧 ({a.chapters.length} 章)</summary>
        <ol>
          {a.chapters.map((ch, c) => (
            <li key={ch.title}>
              <a href={`#${chapterId(c)}`}>{ch.title}</a>
            </li>
          ))}
        </ol>
      </details>
      <div className="anim-body">
        <div className="anim-stage" ref={stage}>
          <p className="anim-stage__chapter">
            {cur.c + 1}. {cur.chapter.title}
          </p>
          <AnimationStage parts={cur.step.parts} scope={chapterId(cur.c)} name={`図: ${cur.step.title}`} still={still} />
          <div className="anim-bar" aria-hidden="true">
            <span style={{ width: `${((at + 1) / steps.length) * 100}%` }} />
          </div>
          <div className="anim-controls">
            <button type="button" className="gloss-filter" onClick={() => go(at - 1)} disabled={at === 0}>
              前へ
            </button>
            <button type="button" className="gloss-filter" onClick={() => setPlaying((v) => !v)} disabled={at === steps.length - 1}>
              {playing ? '止める' : '再生'}
            </button>
            <button type="button" className="gloss-filter" onClick={() => go(at + 1)} disabled={at === steps.length - 1}>
              次へ
            </button>
            <span className="anim-count">
              {at + 1} / {steps.length}
            </span>
          </div>
        </div>
        <div className="anim-steps">
          {a.chapters.map((ch, c) => (
            <section key={ch.title} className="anim-chapter" id={chapterId(c)} aria-labelledby={`${chapterId(c)}-h`}>
              <h2 className="anim-chapter__title" id={`${chapterId(c)}-h`}>
                {c + 1}. {ch.title}
              </h2>
              {ch.steps.map((st, s) => (
                <div key={st.title} id={stepId(c, s)} className={cur.c === c && cur.s === s ? 'anim-step is-now' : 'anim-step'}>
                  <h3 className="anim-step__title">{st.title}</h3>
                  <p>{st.text}</p>
                </div>
              ))}
              <ChapterEnd ch={ch} />
            </section>
          ))}
        </div>
      </div>
      <section className="anim-next" aria-labelledby="anim-next">
        <h2 className="anim-chapter__title" id="anim-next">
          {NEXT.title}
        </h2>
        <p>{NEXT.lead}</p>
        <h3 className="anim-step__title">{NEXT.read}</h3>
        <ul className="hb-links">
          {meta.topics.map((id) => (
            <li key={id}>
              <Link href={handbookHref(id)}>{findTopic(id)?.title ?? id}</Link>
            </li>
          ))}
        </ul>
        <h3 className="anim-step__title" id={SOLVE_ID}>
          {NEXT.solve}
        </h3>
        <ul className="hb-links">
          {meta.lessons.map((id) => (
            <li key={id}>
              <Link href={lessonHref(id)}>{findLessonMeta(id)?.title ?? id}</Link>
            </li>
          ))}
        </ul>
        <h3 className="anim-step__title">{NEXT.others}</h3>
        <ul className="hb-links">
          {others.map((o) => (
            <li key={o.id}>
              <Link href={animationHref(o.id)}>{o.title}</Link>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}

/** アニメーションの画面。id が無ければ一覧、知らない id は 404 */
export default function AnimationScreen({ id }: { id?: string }) {
  if (id === undefined) return <Index />;
  const meta = findAnimation(id);
  if (!meta) return <StatusPage title="ページが見つかりません" request={`GET /animation/${id}`} status={NOT_FOUND} />;
  return <Player key={id} meta={meta} />;
}
