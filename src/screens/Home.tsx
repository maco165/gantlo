import { Link } from '@astryxdesign/core/Link';
import LessonStartLink from '../components/LessonStartLink';
import { ANIMATIONS } from '../content/animations';
import { CATALOG, dueReviewCount, type LessonMeta } from '../content/catalog';
import { TOPICS } from '../content/handbook';
import { STAGES } from '../content/stages';
import { courseTitle, FIELD_PARAM, fieldBars } from '../lib/fields';
import { HOME_HEADING, HOME_LEAD, HOME_LEAD_NOTE, HOW_TO_USE } from '../lib/home';
import { currentLesson, mainWeek, planLessons, planOrder } from '../lib/plan';
import type { Progress } from '../lib/progress';
import { animationHref, COURSES, courseHref, handbookHref, pageHref } from '../lib/route';
import { WIDE_QUERY, useMediaQuery } from '../lib/useMediaQuery';

/** 次のレッスンのカード。学ぶ順は保存した計画の順で、計画が無ければ全コースを既定の順 (本編 → 追加のコース) で見る */
function NextLesson({ progress, lessons }: { progress: Progress; lessons: readonly LessonMeta[] }) {
  const order = planOrder(progress);
  const here = currentLesson(order, progress, lessons)?.lesson;
  if (!here) {
    const has = planLessons(order, lessons).length > 0;
    return (
      <section className="home-next home__next" aria-labelledby="home-next-title">
        <div>
          <h2 id="home-next-title">{has ? '学ぶ順のレッスンを全部済ませました。' : '学ぶ順のコースにまだレッスンがありません。'}</h2>
        </div>
        <Link href={pageHref('plan')}>計画 (Gantt) で組み直す</Link>
      </section>
    );
  }
  const week = mainWeek(here);
  const stage = STAGES.find((s) => s.id === here.stage);
  return (
    <section className="home-next home__next" aria-labelledby="home-next-title">
      <div>
        <p className="home-next__where">
          次のレッスン・{courseTitle(here.course)}
          {week ? `の第 ${week} 週` : ''}
        </p>
        <h2 id="home-next-title">{here.title}</h2>
        <p className="home-next__what">
          {here.questions.length} 問
          {stage ? `・「${stage.step}」の段` : ''}
        </p>
      </div>
      <LessonStartLink lessonId={here.id} isFirst={Object.values(progress.lessons).every((l) => !l.done)} />
    </section>
  );
}

function HowToUse({ progress, now, lessons }: { progress: Progress; now: Date; lessons: readonly LessonMeta[] }) {
  const questions = lessons.reduce((n, l) => n + l.questions.length, 0);
  const due = dueReviewCount(progress, now);
  const links = [
    { href: animationHref(), label: `アニメーション ${ANIMATIONS.length} 本` },
    { href: handbookHref(), label: `ハンドブック ${TOPICS.length} 項目` },
    { href: '#fields', label: `${COURSES.length} コース・${questions} 問` },
    { href: pageHref('review'), label: due > 0 ? `復習 (今日 ${due} 問)` : '復習' },
  ];
  return (
    <section aria-labelledby="home-how">
      <header className="home-head">
        <h2 id="home-how" className="display">
          How to use
        </h2>
        <span>このサイトの使い方</span>
      </header>
      <ol className="home-how">
        {HOW_TO_USE.map((s, i) => (
          <li key={s.name}>
            <h3>{s.name}</h3>
            <p>{s.text}</p>
            <a href={links[i].href}>{links[i].label}</a>
          </li>
        ))}
      </ol>
    </section>
  );
}

function Fields({ progress, lessons }: { progress: Progress; lessons: readonly LessonMeta[] }) {
  return (
    <section id="fields" aria-labelledby="home-fields">
      <header className="home-head">
        <h2 id="home-fields" className="display">
          Fields
        </h2>
        <span>学べる分野とコース</span>
      </header>
      <ul className="home-fields">
        {fieldBars(progress, lessons).map((f) => (
          <li key={f.id} data-field={f.id}>
            <a className="home-fields__name" href={`${handbookHref()}?${FIELD_PARAM}=${f.id}`}>
              {f.name}
            </a>
            <span className="home-fields__courses">
              {f.courses.map((c) => (
                <a key={c} href={courseHref(c)}>
                  {courseTitle(c)}
                </a>
              ))}
            </span>
            <span className="home-fields__track" aria-hidden="true">
              <span style={{ left: `${f.left}%`, width: `${f.width}%` }}>
                <span style={{ width: `${f.total > 0 ? (f.done / f.total) * 100 : 0}%` }} />
              </span>
            </span>
            <code>
              <span aria-hidden="true">
                {f.done}/{f.total}
              </span>
              <span className="visually-hidden">{`${f.total} レッスンのうち ${f.done} 済み`}</span>
            </code>
          </li>
        ))}
      </ul>
    </section>
  );
}

/**
 * ホーム。何のサイトか → 使い方の 4 段 → 次のレッスン → 5 つの分野とコース。
 * 狭い画面では、開いてすぐ始められるように、次のレッスンを使い方より先に置く
 */
export default function Home({ progress, now = new Date(), lessons = CATALOG }: { progress: Progress; now?: Date; lessons?: readonly LessonMeta[] }) {
  const isWide = useMediaQuery(WIDE_QUERY);
  const next = <NextLesson progress={progress} lessons={lessons} />;
  return (
    <div className="page page--wide home">
      <section className="home-hero">
        <h1>
          {HOME_HEADING[0]}
          <br />
          {HOME_HEADING[1]}
        </h1>
        <p>
          {isWide && HOME_LEAD}
          {HOME_LEAD_NOTE}
        </p>
      </section>
      {!isWide && next}
      <HowToUse progress={progress} now={now} lessons={lessons} />
      {isWide && next}
      <Fields progress={progress} lessons={lessons} />
    </div>
  );
}
