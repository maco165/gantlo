import { Link } from '@astryxdesign/core/Link';
import { Text } from '@astryxdesign/core/Text';
import { use, useMemo, useState } from 'react';
import SectionRail from '../components/SectionRail';
import StatusLine from '../components/StatusLine';
import TermTipArea from '../components/TermTip';
import { animationsForTopic, findAnimation } from '../content/animations';
import { findLessonMeta } from '../content/catalog';
import { findTopic, loadSections, TOPICS } from '../content/handbook';
import { fieldTopics, shelvesOf } from '../content/handbook-shelves';
import { loadFigures } from '../content/handbook-figures';
import { TERMS } from '../content/glossary';
import { normalizeText } from '../lib/glossary';
import { figureHtml, sectionFigures, type Figure } from '../lib/figures';
import { courseTitle, FIELD_PARAM, FIELDS, type FieldId } from '../lib/fields';
import { codeTitle, HANDBOOK_ANIMATION, HANDBOOK_HOWTO, HANDBOOK_INDEX_LEAD, isFigure, type HandbookSection, type HandbookTopicMeta } from '../lib/handbook';
import { HANDBOOK_TITLE } from '../lib/pageMeta';
import { termNames, topicTermLinker, type TermPiece } from '../lib/termLinks';
import { animationHref, courseHref, handbookHref, lessonHref, pageHref, replaceQuery } from '../lib/route';
import { HANDBOOK_OK, NOT_FOUND } from '../lib/status';
import StatusPage from './StatusPage';

const termName = (id: string) => TERMS.find((x) => x.id === id)?.term ?? id;
const TERM_NAMES = termNames(TERMS);
const termHref = (id: string) => `${pageHref('glossary')}#term-${id}`;
/** 本文の語の吹き出しに出す短い意味 (用語集の description) */
const MEANINGS: ReadonlyMap<string, string> = new Map(TERMS.map((t) => [t.id, t.description] as const));

/** 段落 1 つ。用語集の語は、その語の説明へのリンクにする */
function Prose({ pieces }: { pieces: TermPiece[] }) {
  return (
    <p className="hb-section__text">
      {pieces.map((p, i) =>
        typeof p === 'string' ? (
          p
        ) : (
          <a key={i} className="hb-term" data-term={p.id} href={termHref(p.id)}>
            {p.text}
          </a>
        ),
      )}
    </p>
  );
}

/** ?field= で選んだ分野。無いか知らない名前なら最初の分野 */
function initialField(): FieldId {
  const id = new URLSearchParams(window.location.search).get(FIELD_PARAM);
  return (FIELDS.find((f) => f.id === id) ?? FIELDS[0]).id;
}

/** 一覧 (/gantlo/handbook/)。5 つの分野を切り替えて棚ごとに題を並べる。題から探すと、全分野から当てはまる項目を出す */
function Index() {
  const [at, setAt] = useState(initialField);
  const [q, setQ] = useState(() => new URLSearchParams(window.location.search).get('q') ?? '');
  const key = normalizeText(q);
  const field = FIELDS.find((f) => f.id === at)!;
  const groups = key
    ? FIELDS.map((f) => ({ name: f.name, topics: fieldTopics(f.id).filter((t) => normalizeText(t.title).includes(key)) })).filter((g) => g.topics.length > 0)
    : shelvesOf(at);
  const pick = (id: FieldId) => {
    setAt(id);
    setQ('');
    replaceQuery({ [FIELD_PARAM]: id, q: '' });
  };
  const search = (v: string) => {
    setQ(v);
    replaceQuery({ q: v.trim() });
  };
  const hits = groups.reduce((n, g) => n + g.topics.length, 0);
  return (
    <div className="page page--wide page--index">
      <header className="index-head">
        <h1>{HANDBOOK_TITLE}</h1>
        <p>{HANDBOOK_INDEX_LEAD}</p>
      </header>
      <div className="hb-search">
        <label htmlFor="hb-q">{TOPICS.length} 項目の題から探す</label>
        <input id="hb-q" type="search" value={q} onChange={(e) => search(e.target.value)} placeholder="DNS、トランザクション など" />
      </div>
      <div role="group" aria-label="分野" className="tabs tabs--stack">
        {FIELDS.map((f) => (
          <button key={f.id} type="button" aria-pressed={!key && f.id === at} onClick={() => pick(f.id)}>
            {f.name} <code>{fieldTopics(f.id).length}</code>
          </button>
        ))}
      </div>
      {!key && (
        <div className="hb-guide">
          <p>
            <span className="hb-guide__see">先に見る</span>
            {field.animations.length === 0 && 'この分野のアニメーションはまだありません'}
            {field.animations.map((id) => (
              <a key={id} href={animationHref(id)}>
                {findAnimation(id)?.title}
              </a>
            ))}
          </p>
          <p>
            <span className="hb-guide__solve">読んだら解く</span>
            {field.courses.map((c) => (
              <a key={c} href={courseHref(c)}>
                {courseTitle(c)}
              </a>
            ))}
          </p>
        </div>
      )}
      <p className="visually-hidden" role="status">
        {key && `${hits} 項目が当てはまります`}
      </p>
      <div className="hb-shelves">
        {groups.map((g) => (
          <section key={g.name} className="hb-shelf">
            <h2>
              {g.name} <code>{g.topics.length}</code>
            </h2>
            <ul>
              {g.topics.map((t) => (
                <li key={t.id}>
                  <a href={handbookHref(t.id)}>{t.title}</a>
                </li>
              ))}
            </ul>
          </section>
        ))}
        {groups.length === 0 && (
          <p>
            当てはまる項目がありません。<a href={pageHref('glossary')}>用語集</a>では、言葉ごとに引けます。
          </p>
        )}
      </div>
      <p className="hb-howto">{HANDBOOK_HOWTO}</p>
    </div>
  );
}

/**
 * コマンドと出力の枠。Astryx の CodeBlock は使わない (この画面で使うと、Rolldown がテーマの処理を入口の JS に引き上げ、
 * 入口が 172 KB の予算を超えるため。色付けとコピーのボタンは無くし、折り返す <pre> にする)
 */
function Code({ title, text, figure }: { title: string; text: string; figure?: string }) {
  return (
    <figure className="hb-code">
      <figcaption className="hb-code__title">{title}</figcaption>
      {/* 図と表は枠の中で横に送るので、キーボードでも送れるようにする。figure は読み上げの名前 (節の見出しを入れて、ほかの図と区別する) */}
      <pre className={figure ? 'hb-code__body hb-code__body--figure' : 'hb-code__body'} {...(figure ? { tabIndex: 0, role: 'region', 'aria-label': figure } : {})}>
        <code>{text}</code>
      </pre>
    </figure>
  );
}

/** 節 1 つ。見出し・段落・図・試すコマンドと出力の例・添え書き・出典 */
function Section({ s, index, texts, figures }: { s: HandbookSection; index: number; texts: TermPiece[][]; figures: readonly Figure[] }) {
  const id = `s${index + 1}`;
  return (
    <section className="hb-section" id={id} aria-labelledby={`${id}-h`}>
      <h2 className="hb-section__title" id={`${id}-h`}>
        {s.heading}
      </h2>
      {texts.map((pieces, i) => (
        <Prose key={s.text[i]} pieces={pieces} />
      ))}
      {/* 図の HTML は lib/figures.ts がデータの字を escape して作る (書き出しと同じもの) */}
      {sectionFigures(figures, index + 1).map(({ fig, uid }) => (
        <div key={uid} dangerouslySetInnerHTML={{ __html: figureHtml(fig, uid) }} />
      ))}
      {s.code && (isFigure(s.code) ? <Code title="図・表" text={s.code.text} figure={`${s.heading} の図・表`} /> : <Code title={`${codeTitle(s.code)} (${s.code.language})`} text={s.code.text} />)}
      {s.output && <Code title="出力の例" text={s.output} />}
      {s.note && <Text type="supporting">{s.note}</Text>}
      <p className="hb-section__sources tap-links">
        <Text type="supporting">出典: </Text>
        {s.sources.map((src, i) => (
          <span key={src.url} className="joined">
            {i > 0 && <span className="joined__sep">・</span>}
            <Link href={src.url} isExternalLink newTabLabel="(新しいタブで開きます)">
              {src.label}
            </Link>
          </span>
        ))}
      </p>
    </section>
  );
}

/** 項目の本文 (/gantlo/handbook/<id>/)。本文は開いたときに読む (読む間は App の Suspense が待つ) */
function Topic({ t }: { t: HandbookTopicMeta }) {
  // 節と図は同時に取りに行く (use で 1 つずつ待つ前に、両方を始めておく)
  const [loadingSections, loadingFigures] = [loadSections(t.id), loadFigures(t.id)];
  const sections = use(loadingSections) ?? [];
  const figures = use(loadingFigures);
  const lessons = t.lessons.map((id) => findLessonMeta(id)).filter((l) => l !== undefined);
  // 1 ページの中で、各語の最初の 1 回だけをリンクにする (節の順に当てる)
  const link = topicTermLinker(TERM_NAMES, t);
  const texts = sections.map((s) => s.text.map(link));
  // 右端のセクションガイドの段 (節と、関係するレッスンと用語)。項目ごとに 1 回だけ作る (作り直すとスクロールの見張りを付け直すため)
  const rail = useMemo(() => [...sections.map((s, i) => ({ id: `s${i + 1}`, label: s.heading })), { id: 'hb-related-section', label: '関係するレッスンと用語' }], [sections]);
  // 本文の語にカーソル・フォーカス・1 回目のタップで短い意味を出す (吹き出しは 1 ページに 1 つ)
  return (
    <TermTipArea as="div" meanings={MEANINGS} className="page hb">
      <h1 className="page__title">{t.title}</h1>
      <StatusLine status={HANDBOOK_OK} request={`GET /handbook/${t.id}`} />
      <Text type="body">{t.summary}</Text>
      {animationsForTopic(t.id).map((a) => (
        <p key={a.id} className="hb-anim tap-links">
          {HANDBOOK_ANIMATION}: <Link href={animationHref(a.id)}>{a.title}</Link>
        </p>
      ))}
      <nav className="hb-toc" aria-labelledby="hb-toc-h">
        <h2 className="hb-toc__title" id="hb-toc-h">
          この項目の節
        </h2>
        <ol>
          {sections.map((s, i) => (
            <li key={s.heading}>
              <a href={`#s${i + 1}`}>{s.heading}</a>
            </li>
          ))}
        </ol>
      </nav>
      {sections.map((s, i) => (
        <Section key={s.heading} s={s} index={i} texts={texts[i]} figures={figures} />
      ))}
      <section className="hb-section" id="hb-related-section" aria-labelledby="hb-related">
        <h2 className="hb-section__title" id="hb-related">
          関係するレッスンと用語
        </h2>
        {lessons.length > 0 && (
          <ul className="hb-links">
            {lessons.map((l) => (
              <li key={l.id}>
                <Link href={lessonHref(l.id)}>{`${courseTitle(l.course)} ${l.title}`}</Link>
              </li>
            ))}
          </ul>
        )}
        <p className="tap-links">
          <Text type="supporting">用語集: </Text>
          {t.terms.map((id, i) => (
            <span key={id} className="joined">
              {i > 0 && <span className="joined__sep">・</span>}
              <Link href={termHref(id)}>{termName(id)}</Link>
            </span>
          ))}
        </p>
      </section>
      <SectionRail items={rail} />
    </TermTipArea>
  );
}

/** ハンドブックの画面。topic が無ければ一覧、知らない項目は 404 */
export default function Handbook({ topic }: { topic?: string }) {
  if (topic === undefined) return <Index />;
  const t = findTopic(topic);
  if (!t) return <StatusPage title="ページが見つかりません" request={`GET /handbook/${topic}`} status={NOT_FOUND} />;
  return <Topic key={t.id} t={t} />;
}
