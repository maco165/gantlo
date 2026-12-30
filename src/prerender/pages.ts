// 書き出すページの一覧 (道・題・説明・本文)。画面と同じデータ (経路・コース・レッスン・題の正本) から作る。
// scripts/prerender.mjs が npm run build のあとに読み、dist/<道>/index.html を書く。tests/meta.test.ts も同じものを見る。
// 画面の JS には入らない (src/main.tsx からは読まない)。
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import AnimationStage from '../components/AnimationStage';
import { animationsForTopic, type AnimationMeta } from '../content/animations';
import { ANIMATION_BODIES } from '../content/animations-all';
import { SORTED } from '../content/glossary';
import { figuresOf, HANDBOOK } from '../content/handbook-all';
import { figureHtml, sectionFigures } from '../lib/figures';
import { codeTitle, HANDBOOK_ANIMATION, HANDBOOK_HOWTO, HANDBOOK_INDEX_LEAD, HANDBOOK_LEAD, topicSources, topicsForLesson, topicsForTerm, type HandbookTopic } from '../lib/handbook';
import { SHELVES } from '../content/handbook/shelves';
import { LESSONS, findLesson } from '../content/index';
import type { Lesson } from '../content/types';
import type { GlossaryTerm } from '../lib/glossary';
import { chapterId, NEXT, stepId, type Animation } from '../lib/animation';
import { ANIMATION_LEAD, ANIMATION_TITLE, documentTitle, HANDBOOK_TITLE, lessonDocumentTitle, PAGE_TITLES } from '../lib/pageMeta';
import { termNames, topicTermLinker } from '../lib/termLinks';
import { animationHref, BASE, COURSES, courseHref, handbookHref, homeHref, lessonHref, pageHref, parseRoute, type CourseId, type PageName } from '../lib/route';
import { COURSE_EMPTY, COURSE_GUIDES, COURSE_LEADS, LESSON_LIST_HEADING } from '../lib/courses';
import { ABOUT_ISSUE, ABOUT_LEAD, ABOUT_NOTES, ABOUT_SOURCE, LICENSE_NAME } from '../lib/about';
import { NEW_ISSUE_URL, ORIGIN, REPO_URL, SITE_NAME, SITE_TAGLINE } from '../lib/site';
import { FIELDS } from '../lib/fields';
import { HOME_HEADING, HOME_LEAD, HOME_LEAD_NOTE, HOW_TO_USE } from '../lib/home';
import { breadcrumbs, type Crumb } from '../lib/breadcrumbs';
import { ARCH_EXAM, MAIN_EXAM, PASS_MARK, PASS_MARK_NOTE, TEST_EXAM, examBankFor, examTotal, weekOf, type ExamSpec } from '../lib/exam';
import { kindLabel } from '../lib/questionKind';
import { ENDPOINTS, HOSTS, STATUS_CODES } from '../lib/tryApi';
import { STAGES } from '../content/stages';
import type { Question } from '../content/types';
import { introHtml } from './intro';

// 公開の場所の正本は lib/site.ts (誤りの報告のリンクも同じ URL を使う)
export { ORIGIN };

export type SitePage = {
  /** 道 (BASE からの相対。ホームは ''、ほかは末尾 /) */
  path: string;
  /** <title> */
  title: string;
  /** meta description (og:description も同じ) */
  description: string;
  /** JS を動かさない読み手向けの本文 (#root の中身)。画面を描くと React が置き換える */
  body: string;
  /** 検索に載せない (meta robots noindex を付け、sitemap から外す) */
  noindex?: boolean;
  /** false なら canonical と og:url を外す (404.html。どの URL の写しでもないため) */
  canonical?: false;
  /** head に入れる構造化データ (JSON-LD の @graph の中身)。html.ts が script にして入れる */
  jsonLd?: readonly Record<string, unknown>[];
};

/**
 * 一人ひとりの記録を見る・変える画面。中身はブラウザごとに違い、書き出す HTML は見出しと説明だけになるので、
 * 直接開けるようにだけして検索には載せない (kcna-dojo の復習・進捗・設定と同じ扱い)
 */
export const PERSONAL_PAGES: readonly PageName[] = ['plan', 'review', 'progress', 'settings'];

/** 画面ごとの説明。画面ができる前の名前の約束を書かない (準備中と書くと、できたあとに古くなる) */
const PAGE_DESCRIPTIONS: Record<PageName, string> = {
  plan: '学ぶコースを選んで学ぶ順に並べると、レッスンの数を帯の長さにしたガントチャートで計画を引く gantlo の画面。期限は持たず、済んだ記録は組み直しても残ります。',
  review: '間違えた問題を、日をおいて解き直す gantlo の復習の画面。答えの記録はブラウザの localStorage にだけ残り、サーバーには送りません。',
  exam: 'HTTP・DNS・TLS・REST・OAuth 2.0・JWT を学ぶ本編 4 週の総まとめの模擬試験。各週 10 問ずつ 40 問を 60 分で解き、合格の目安は 75% 以上。週ごとの正答率と読み直すレッスンを出します。',
  'test-exam': 'テスト設計の初級 (用語と考え方) と中級 (同値分割・境界値分析などの技法) の総まとめの模擬試験。4 択と数値入力の 40 問を 60 分で解き、合格の目安は 75% 以上。区分ごとの正答率を出します。',
  'arch-exam': 'システム構成と信頼性・設計の方法・開発モデル・データ・AI と MCP・歴史と構造の変化の 6 区分から出す、アーキテクチャの総まとめの模擬試験。40 問を 60 分で解き、合格の目安は 75% 以上。区分ごとの正答率を出します。',
  progress: '正答率・この 7 日の XP・コースごとの進み具合・旅の 8 段の学習状況を見る gantlo の進捗の画面。記録はブラウザの localStorage にだけ残り、サーバーには送りません。',
  glossary: 'HTTP・DNS・TLS・REST・OAuth など API の基礎の 11 の規格と、テスト設計の語、gantlo の問題に出る用語を、一次情報の出典付きで短くまとめた用語集。',
  settings: 'gantlo の学び方の設定の画面。設定はブラウザの localStorage にだけ残り、サーバーには送りません。',
  try: 'HTTP のメソッド・ステータスコード・ヘッダーと CORS を、ブラウザから公開の API (httpbin.org・api.github.com) に本物の要求を送って確かめる gantlo の画面。Cookie は送りません。',
  about: 'gantlo がどんなサイトかと、ソースコードの置き場所・問題の誤りの知らせ方・記録の置き場所・AI に聞くリンク・問題の出典・ライセンスをまとめたページ。',
};

const HOME_DESCRIPTION =
  'gantlo は API と HTTP の基礎 (HTTP・DNS・TLS・REST・OAuth) と、テスト設計 (同値分割・境界値分析・観点の洗い出し) を問題で学ぶサイト。ガントチャートで計画し、進捗はブラウザに残ります。';

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
/** 説明は検索の結果で切られない長さに収める (末尾は …) */
export const clip = (s: string, n = 120) => (s.length > n ? `${s.slice(0, n - 1)}…` : s);
// href も escape する (用語集の出典の URL などデータから来る値が属性を閉じないように)
const a = (href: string, text: string) => `<a href="${esc(href)}">${esc(text)}</a>`;
const aExternal = (href: string, text: string) => `<a href="${esc(href)}" target="_blank" rel="noopener noreferrer">${esc(text)}</a>`;
const back = `<p>${a(homeHref, `${SITE_NAME} のホーム`)}</p>`;
/** BASE からの相対の道 (ディレクトリの名前に使う) */
const rel = (href: string) => href.slice(BASE.length);
const titleOfPath = (href: string) => documentTitle(parseRoute(href));

/** 種類ごとの問題の数 (例: 4 択 3 問・並べ替え 1 問)。並びは最初に出た順 */
export function kindSummary(questions: readonly Question[]): string {
  const counts = new Map<string, number>();
  for (const q of questions) counts.set(kindLabel(q), (counts.get(kindLabel(q)) ?? 0) + 1);
  return [...counts].map(([k, n]) => `${k} ${n} 問`).join('・');
}

/** 文字の順 (並べ替えの項目と 4 択の選択肢を、データの順 = 正しい順や正解の位置を漏らさずに書くため) */
const byText = <T extends { text: string }>(xs: readonly T[]) => [...xs].sort((x, y) => x.text.localeCompare(y.text, 'ja'));

/**
 * 並べ替えの項目を本文に書く並び。文字の順にし、それがたまたま正しい順と同じなら、1 つずらす
 * (先頭を末尾へ。2 項目以上なら必ず正しい順と違う並びになる)
 */
export function pageOrderItems(q: Extract<Question, { kind: 'order' }>): { id: string; text: string }[] {
  const sorted = byText(q.items);
  const same = sorted.length >= 2 && sorted.every((it, i) => it.id === q.answer[i]);
  return same ? [...sorted.slice(1), sorted[0]] : sorted;
}

/**
 * 問題 1 つの本文。画面で答える前に見えるもの (種類・問題文・空欄を伏せたコード・選択肢・並べる項目・実習の手順) だけを書き、
 * 正解・解説・出典・実習で観察できること (expected) は書かない。選択肢と項目は文字の順に並べ替える
 * (データの順は並べ替えの正しい順で、画面では混ぜて出すため。文字の順が正しい順と同じなら 1 つずらす)
 */
export function questionHtml(q: Question): string {
  const parts = [`<p>${esc(q.prompt)} (${esc(kindLabel(q))})</p>`];
  const code = (text: string) => `<pre><code>${esc(text.replaceAll('{{blank}}', '____'))}</code></pre>`;
  if (q.kind === 'command' || q.kind === 'http') parts.push(code(q.code));
  if (q.kind === 'choice') {
    if (q.code) parts.push(code(q.code.text));
    parts.push(`<ul>${(q.fixedOrder ? q.choices : byText(q.choices)).map((c) => `<li>${esc(c.text)}</li>`).join('')}</ul>`);
  }
  if (q.kind === 'order') parts.push(`<p>並べる項目 (順不同):</p><ul>${pageOrderItems(q).map((i) => `<li>${esc(i.text)}</li>`).join('')}</ul>`);
  if (q.kind === 'number' || q.kind === 'free') {
    if (q.kind === 'free') parts.push(`<p>仕様: ${esc(q.spec)}</p>`);
    if (q.code) parts.push(code(q.code.text));
  }
  if (q.kind === 'lab') parts.push(`<ol>${q.steps.map((s) => `<li>${esc(s.text)}${s.command ? code(s.command) : ''}</li>`).join('')}</ol>`);
  return `<li>${parts.join('')}</li>`;
}

/** 模擬試験の本文 (形式と範囲)。数は src/lib/exam.ts の試験の定義 (spec。既定は本編) から書く */
export function examBody(lessons: readonly Lesson[] = LESSONS, spec: ExamSpec = MAIN_EXAM): string[] {
  const bank = examBankFor(spec, lessons);
  const total = examTotal(spec);
  return [
    '<h2>形式</h2>',
    `<ul><li>問題の数: ${total} 問 (${esc(spec.pageScope)})</li><li>時間: ${spec.minutes} 分。時間が切れたら、答えていない問題は不正解として採点する</li><li>合格の目安: 正答率 ${Math.round(PASS_MARK * 100)}% 以上 (${Math.ceil(total * PASS_MARK)} 問以上)。${PASS_MARK_NOTE}</li><li>解いている間は正誤を見せず、最後にまとめて採点し、${spec.unit}ごとの正答率と読み直すレッスンを出す</li><li>${esc(spec.pageKinds)}</li></ul>`,
    '<h2>範囲</h2>',
    ...spec.sections.map(({ key, name, title }) => {
      const own = lessons.filter((l) => spec.sections.find((s) => s.match(l))?.key === key);
      const n = bank.filter((b) => b.section === key).length;
      return `<h3>${esc(name)}: ${esc(title)} (出題の元 ${n} 問)</h3><ul>${own.map((l) => `<li>${a(lessonHref(l.id), l.title)}</li>`).join('')}</ul>`;
    }),
  ];
}

/** 試す画面の本文 (何を送れるか・何が見えるか・送らないもの)。送り先の一覧は src/lib/tryApi.ts の正本から書く */
export function tryBody(): string[] {
  return [
    '<h2>送れる要求</h2>',
    `<ul>${ENDPOINTS.map((e) => `<li><code>${esc(`${e.methods.join('・')} ${HOSTS[e.host].origin}${e.hasCode ? `${e.path}{コード}` : e.path}`)}</code>: ${esc(e.note)}</li>`).join('')}</ul>`,
    `<p>ステータスコードは ${STATUS_CODES.join('・')} から選べます。リクエストヘッダーは Accept (CORS の safelist にある) と X-Gantlo-Try (safelist に無いので、ブラウザが先に OPTIONS の preflight を送る) を付け外しできます。</p>`,
    '<h2>見えるもの</h2>',
    '<p>本物のステータスコード、ブラウザが JS から読める応答ヘッダー (CORS の safelist の 7 つと、相手が Access-Control-Expose-Headers で公開した名前) と、本文です。読めないヘッダー (Date・Server など) は、届いていても読めないことを説明します。CORS で弾かれた・相手が止まっている・オフラインのときは、何が起きたかを説明します。</p>',
    '<h2>送らないもの</h2>',
    '<p>要求はあなたのブラウザから外のサービスに直に送られ、送るのはボタンを押したときだけです。Cookie や HTTP 認証 (credentials: omit) と Referer は送りません。学んだ記録も送りません。送り先には、あなたの IP アドレスと Origin ヘッダーが見えます。</p>',
  ];
}

/** パンくずの本文 (画面の src/components/Breadcrumbs.tsx と同じ形。並びの正本は src/lib/breadcrumbs.ts) */
export function crumbsHtml(crumbs: readonly Crumb[]): string {
  const items = crumbs.map((c, i) => `<li>${i < crumbs.length - 1 ? a(c.href, c.name) : `<span aria-current="page">${esc(c.name)}</span>`}</li>`).join('');
  return `<nav class="crumbs" aria-label="パンくずリスト"><ol>${items}</ol></nav>`;
}

/** 道 (BASE からの絶対の道) を公開の URL にする */
const absUrl = (href: string) => `${ORIGIN}${href}`;

/** JSON-LD の BreadcrumbList。項目の URL は絶対で、最後が canonical */
export function breadcrumbLd(crumbs: readonly Crumb[]): Record<string, unknown> {
  return {
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: absUrl(c.href) })),
  };
}

/** 作り手 (Course の provider)。個人のサイトなので、サイトそのものを名前と URL で書く */
const PROVIDER = { '@type': 'Organization', name: SITE_NAME, url: absUrl(homeHref), sameAs: REPO_URL };

/** 語の出てくるレッスンへのリンク (画面の用語集の「出てくるレッスン」と同じ並びと名前) */
function termLessons(t: GlossaryTerm): string {
  const ls = t.lessons.map((id) => findLesson(id)).filter((l) => l !== undefined);
  const courseTitle = (id: string) => COURSES.find((c) => c.id === id)?.title ?? id;
  return ls.length ? ` 出てくるレッスン: ${ls.map((l) => a(lessonHref(l.id), `${courseTitle(l.course)} ${l.title}`)).join('・')}` : '';
}

/** 語が出てくるハンドブックの項目へのリンク (ハンドブックの「用語集」の逆向き) */
function termHandbook(t: GlossaryTerm, topics: readonly HandbookTopic[]): string {
  const ts = topicsForTerm(topics, t.id);
  return ts.length ? ` ハンドブック: ${ts.map((x) => a(handbookHref(x.id), x.title)).join('・')}` : '';
}

/** レッスンに関係するハンドブックの項目 (ハンドブックの「関係するレッスン」の逆向き) */
export function lessonHandbookHtml(lessonId: string, topics: readonly HandbookTopic[] = HANDBOOK): string[] {
  const ts = topicsForLesson(topics, lessonId);
  return ts.length ? ['<h2>ハンドブック</h2>', `<ul>${ts.map((t) => `<li>${a(handbookHref(t.id), t.title)}</li>`).join('')}</ul>`] : [];
}

/** コースのページの、先に読むハンドブックの一覧 (画面の CourseScreen と同じ見出しと並び。無いコースは空) */
export function courseGuideHtml(course: CourseId): string[] {
  const heading = COURSE_GUIDES[course];
  if (!heading) return [];
  return [`<h2>${esc(heading)}</h2>`, `<ul>${HANDBOOK.filter((t) => t.course === course).map((t) => `<li>${a(handbookHref(t.id), t.title)}: ${esc(t.summary)}</li>`).join('')}</ul>`];
}

/** ハンドブックの一覧の本文。画面と同じ分野 (h2) と棚 (h3) の下に、項目 (h4) を並べる */
export function handbookIndexBody(topics: readonly HandbookTopic[] = HANDBOOK): string[] {
  const item = (id: string) => {
    const t = topics.find((x) => x.id === id);
    // 項目ごとに要約と節の見出しを書く (JS なしでも、どの項目で何を読めるかが分かるように)
    return t ? [`<h4>${a(handbookHref(t.id), t.title)}</h4>`, `<p>${esc(t.summary)}</p>`, `<ol>${t.sections.map((s, i) => `<li>${a(`${handbookHref(t.id)}#s${i + 1}`, s.heading)}</li>`).join('')}</ol>`] : [];
  };
  return [
    `<p>${esc(HANDBOOK_INDEX_LEAD)}</p>`,
    ...FIELDS.flatMap((f) => [`<h2>${esc(f.name)}</h2>`, ...SHELVES[f.id].flatMap((s) => [`<h3>${esc(s.name)}</h3>`, ...s.topics.flatMap(item)])]),
    `<p>${esc(HANDBOOK_HOWTO)}</p>`,
  ];
}

/** ハンドブックの項目の本文 (画面と同じ節・コマンド・出力・出典と、関係するレッスンと用語) */
export function handbookTopicBody(t: HandbookTopic, lessons: readonly Lesson[] = LESSONS, terms: readonly GlossaryTerm[] = [...SORTED.standards, ...SORTED.others]): string[] {
  const figures = figuresOf(t.id);
  const pre = (title: string, text: string) => `<p>${esc(title)}:</p><pre><code>${esc(text)}</code></pre>`;
  const ls = t.lessons.map((id) => lessons.find((l) => l.id === id)).filter((l) => l !== undefined);
  const courseTitle = (id: string) => COURSES.find((c) => c.id === id)?.title ?? id;
  const termName = (id: string) => terms.find((x) => x.id === id)?.term ?? id;
  // 画面と同じく、本文の用語集の語を、各語の最初の 1 回だけ用語集へのリンクにする
  const link = topicTermLinker(termNames(terms), t);
  const prose = (p: string) => link(p).map((x) => (typeof x === 'string' ? esc(x) : `<a class="hb-term" href="${esc(`${pageHref('glossary')}#term-${x.id}`)}" data-term="${esc(x.id)}">${esc(x.text)}</a>`)).join('');
  return [
    `<p>${esc(t.summary)}</p>`,
    ...animationsForTopic(t.id).map((x) => `<p>${esc(HANDBOOK_ANIMATION)}: ${a(animationHref(x.id), x.title)}</p>`),
    ...t.sections.flatMap((s, i) => [
      `<h2 id="s${i + 1}">${esc(s.heading)}</h2>`,
      ...s.text.map((p) => `<p>${prose(p)}</p>`),
      ...sectionFigures(figures, i + 1).map(({ fig, uid }) => figureHtml(fig, uid)),
      ...(s.code ? [pre(codeTitle(s.code), s.code.text)] : []),
      ...(s.output ? [pre('出力の例', s.output)] : []),
      ...(s.note ? [`<p>${esc(s.note)}</p>`] : []),
      `<p>出典: ${s.sources.map((x) => a(x.url, x.label)).join('・')}</p>`,
    ]),
    '<h2>関係するレッスンと用語</h2>',
    ...(ls.length ? [`<ul>${ls.map((l) => `<li>${a(lessonHref(l.id), `${courseTitle(l.course)} ${l.title}`)}</li>`).join('')}</ul>`] : []),
    `<p>用語集: ${t.terms.map((id) => a(`${pageHref('glossary')}#term-${id}`, termName(id))).join('・')}</p>`,
  ];
}

/** アニメーション 1 本の本文 (画面と同じ章・説明・試すコマンド・出典)。図は章ごとに、終わりの段の 1 枚を止まった絵で入れる */
export function animationBody(x: AnimationMeta & Animation, lessons: readonly Lesson[] = LESSONS): string[] {
  const pre = (title: string, text: string) => `<p>${esc(title)}:</p><pre><code>${esc(text)}</code></pre>`;
  return [
    ...x.chapters.flatMap((ch, c) => {
      const last = ch.steps[ch.steps.length - 1];
      return [
        `<h2 id="${chapterId(c)}">${c + 1}. ${esc(ch.title)}</h2>`,
        ...ch.steps.flatMap((st, s) => [`<h3 id="${stepId(c, s)}">${esc(st.title)}</h3>`, `<p>${esc(st.text)}</p>`]),
        renderToStaticMarkup(createElement(AnimationStage, { parts: last.parts, scope: chapterId(c), name: `図: ${last.title}`, still: true })),
        ...(ch.code ? [pre('手元で試す', ch.code.text), pre('出力の例', ch.code.output), ...(ch.code.note ? [`<p>${esc(ch.code.note)}</p>`] : [])] : []),
        `<p>出典: ${ch.sources.map((s) => a(s.url, s.label)).join('・')}</p>`,
      ];
    }),
    `<h2>${esc(NEXT.title)}</h2>`,
    `<p>${esc(NEXT.lead)}</p>`,
    `<h3>${esc(NEXT.read)}</h3>`,
    `<ul>${x.topics.map((id) => `<li>${a(handbookHref(id), HANDBOOK.find((t) => t.id === id)?.title ?? id)}</li>`).join('')}</ul>`,
    `<h3>${esc(NEXT.solve)}</h3>`,
    // 差し替えたレッスン (検査) に無いものは書かない
    `<ul>${x.lessons.flatMap((id) => lessons.filter((l) => l.id === id)).map((l) => `<li>${a(lessonHref(l.id), l.title)}</li>`).join('')}</ul>`,
    `<h3>${esc(NEXT.others)}</h3>`,
    `<ul>${ANIMATION_BODIES.filter((o) => o.id !== x.id).map((o) => `<li>${a(animationHref(o.id), o.title)}</li>`).join('')}</ul>`,
  ];
}

/** レッスンに出てくる用語 (用語集の語の「出てくるレッスン」の逆向き)。用語集の一覧の語の位置へリンクする */
export function lessonTermsHtml(lessonId: string, sorted: { standards: readonly GlossaryTerm[]; others: readonly GlossaryTerm[] } = SORTED): string[] {
  const ts = [...sorted.standards, ...sorted.others].filter((t) => t.lessons.includes(lessonId));
  return ts.length ? ['<h2>出てくる用語</h2>', `<ul>${ts.map((t) => `<li>${a(`${pageHref('glossary')}#term-${t.id}`, t.term)}</li>`).join('')}</ul>`] : [];
}

/** 用語集の本文 (検索に載せるので、画面と同じ語・説明・出典を書く。画面を描くと React が置き換える) */
export function glossaryBody(sorted: { standards: readonly GlossaryTerm[]; others: readonly GlossaryTerm[] } = SORTED): string[] {
  const dl = (terms: readonly GlossaryTerm[]) =>
    `<dl>${terms
      .map(
        (t) =>
          `<dt id="term-${t.id}">${esc(t.term)}${t.aliases?.length ? ` (${esc(t.aliases.join(' · '))})` : ''}</dt><dd>${esc(t.description)} 出典: ${t.sources.map((s) => a(s.url, s.label)).join('・')}${termLessons(t)}${termHandbook(t, HANDBOOK)}</dd>`,
      )
      .join('')}</dl>`;
  return ['<h2>11 の規格</h2>', dl(sorted.standards), '<h2>問題に出る用語</h2>', dl(sorted.others)];
}

/** このサイトについての本文 (画面と同じ文。正本は src/lib/about.ts) */
export function aboutBody(): string[] {
  return [
    ...ABOUT_LEAD.map((p) => `<p>${esc(p)}</p>`),
    '<h2>ソースコード</h2>',
    `<p>${esc(ABOUT_SOURCE)} ${aExternal(REPO_URL, 'GitHub のリポジトリ')}</p>`,
    '<h2>問題の誤りを見つけたら</h2>',
    `<p>${esc(ABOUT_ISSUE)} ${a(NEW_ISSUE_URL, 'Issue を書く')}</p>`,
    '<h2>知っておくこと</h2>',
    `<dl>${ABOUT_NOTES.map((n) => `<dt>${esc(n.label)}</dt><dd>${esc(n.text)}</dd>`).join('')}<dt>ライセンス</dt><dd>${a(`${REPO_URL}/blob/main/LICENSE`, LICENSE_NAME)}</dd></dl>`,
  ];
}

/** レッスンの紹介の文 (コース・問題の数と種類・旅の段)。ページごとに違う中身だけで作る */
function lessonLead(l: Lesson, courseTitle: string): string {
  const stage = STAGES.find((s) => s.id === l.stage);
  const week = weekOf(l);
  return [
    `${courseTitle}のレッスン。全 ${l.questions.length} 問 (${kindSummary(l.questions)})。`,
    stage ? `リクエストの旅の「${stage.step}」の段 (${stage.name}、主な公式文書は ${stage.spec}) を扱います。` : '',
    week ? `本編の第 ${week} 週で、模擬試験の範囲です。` : '',
  ].join('');
}

/** 同じコースの前後のレッスンへのリンク */
function neighbors(l: Lesson, lessons: readonly Lesson[]): string[] {
  const own = lessons.filter((x) => x.course === l.course);
  const i = own.findIndex((x) => x.id === l.id);
  const items = [i > 0 ? `<li>前のレッスン: ${a(lessonHref(own[i - 1].id), own[i - 1].title)}</li>` : '', i < own.length - 1 ? `<li>次のレッスン: ${a(lessonHref(own[i + 1].id), own[i + 1].title)}</li>` : ''].join('');
  return items ? ['<h2>前後のレッスン</h2>', `<ul>${items}</ul>`] : [];
}

/** すべてのページ。順は sitemap の順 (ホーム → メニューの画面 → コース → レッスン)。lessons はテストで差し替える */
export function sitePages(lessons: readonly Lesson[] = LESSONS): SitePage[] {
  const pages: SitePage[] = [];
  pages.push({
    path: '',
    title: titleOfPath(homeHref),
    description: HOME_DESCRIPTION,
    jsonLd: [{ '@type': 'WebSite', name: SITE_NAME, alternateName: `${SITE_NAME} — ${SITE_TAGLINE}`, url: absUrl(homeHref), description: HOME_DESCRIPTION, inLanguage: 'ja' }],
    body: [
      // 画面のホームと同じ見出し
      `<h1>${esc(HOME_HEADING[0])}<br>${esc(HOME_HEADING[1])}</h1>`,
      `<p>${esc(HOME_LEAD)}${esc(HOME_LEAD_NOTE)}</p>`,
      '<h2>このサイトの使い方</h2>',
      `<ol>${HOW_TO_USE.map((x) => `<li>${esc(`${x.name}: ${x.text}`)}</li>`).join('')}</ol>`,
      '<p>gantlo は、ブラウザに URL を打ってから画面が出るまでの「リクエストの旅」に沿って API と HTTP の基礎の規格を学び、テスト設計のコースで同値分割・境界値分析から仕様の観点の洗い出しまでを練習する学習サイトです。名前は、ガントチャートと、1969 年に ARPANET で最初に届いた 2 文字「lo」から取りました。</p>',
      '<h2>学べる分野とコース</h2>',
      ...FIELDS.flatMap((f) => [`<h3>${esc(f.name)}</h3>`, `<ul>${COURSES.filter((c) => f.courses.includes(c.id)).map((c) => `<li>${a(courseHref(c.id), c.title)}: ${esc(COURSE_LEADS[c.id])}</li>`).join('')}</ul>`]),
      '<h2>画面</h2>',
      `<ul><li>${a(animationHref(), ANIMATION_TITLE)}</li><li>${a(handbookHref(), HANDBOOK_TITLE)}</li>${(Object.keys(PAGE_TITLES) as PageName[]).map((p) => `<li>${a(pageHref(p), PAGE_TITLES[p])}</li>`).join('')}</ul>`,
      '<p>進み具合はブラウザの localStorage にだけ残り、サーバーには送りません。表示には JavaScript を使います。</p>',
      `<p>${aExternal(REPO_URL, 'GitHub のリポジトリ')}</p>`,
    ].join('\n'),
  });

  for (const p of Object.keys(PAGE_TITLES) as PageName[]) {
    const crumbs = breadcrumbs({ name: 'page', page: p })!;
    const url = absUrl(pageHref(p));
    const terms = [...SORTED.standards, ...SORTED.others];
    pages.push({
      path: rel(pageHref(p)),
      title: titleOfPath(pageHref(p)),
      description: PAGE_DESCRIPTIONS[p],
      jsonLd: [
        breadcrumbLd(crumbs),
        ...(p === 'glossary'
          ? [
              {
                '@type': 'DefinedTermSet',
                name: PAGE_TITLES.glossary,
                description: PAGE_DESCRIPTIONS.glossary,
                url,
                inLanguage: 'ja',
                hasDefinedTerm: terms.map((t) => ({ '@type': 'DefinedTerm', name: t.term, description: t.description, url: `${url}#term-${t.id}`, inDefinedTermSet: url })),
              },
            ]
          : []),
      ],
      body: [crumbsHtml(crumbs), `<h1>${esc(PAGE_TITLES[p])}</h1>`, `<p>${esc(PAGE_DESCRIPTIONS[p])}</p>`, ...(p === 'glossary' ? glossaryBody() : []), ...(p === 'about' ? aboutBody() : []), ...(p === 'exam' ? examBody(lessons) : []), ...(p === 'test-exam' ? examBody(lessons, TEST_EXAM) : []), ...(p === 'arch-exam' ? examBody(lessons, ARCH_EXAM) : []), ...(p === 'try' ? tryBody() : []), back].join('\n'),
      noindex: PERSONAL_PAGES.includes(p),
    });
  }

  {
    const crumbs = breadcrumbs({ name: 'handbook' })!;
    const description = clip(`gantlo のハンドブック。${HANDBOOK_LEAD}`);
    pages.push({
      path: rel(handbookHref()),
      title: titleOfPath(handbookHref()),
      description,
      jsonLd: [breadcrumbLd(crumbs), { '@type': 'CollectionPage', name: HANDBOOK_TITLE, description, url: absUrl(handbookHref()), inLanguage: 'ja', hasPart: HANDBOOK.map((t) => ({ '@type': 'TechArticle', name: t.title, url: absUrl(handbookHref(t.id)) })) }],
      body: [crumbsHtml(crumbs), `<h1>${esc(HANDBOOK_TITLE)}</h1>`, ...handbookIndexBody(), back].join('\n'),
    });
    for (const t of HANDBOOK) {
      const tc = breadcrumbs({ name: 'handbook', topic: t.id })!;
      const td = clip(`${t.title} (gantlo のハンドブック)。${t.summary}`);
      pages.push({
        path: rel(handbookHref(t.id)),
        title: titleOfPath(handbookHref(t.id)),
        description: td,
        jsonLd: [
          breadcrumbLd(tc),
          {
            '@type': 'TechArticle',
            headline: t.title,
            description: td,
            url: absUrl(handbookHref(t.id)),
            inLanguage: 'ja',
            isAccessibleForFree: true,
            publisher: PROVIDER,
            citation: topicSources(t).map((s) => s.url),
          },
        ],
        body: [crumbsHtml(tc), `<h1>${esc(t.title)}</h1>`, ...handbookTopicBody(t, lessons), back].join('\n'),
      });
    }
  }

  {
    const crumbs = breadcrumbs({ name: 'animation' })!;
    const description = clip(`gantlo のアニメーション。${ANIMATION_LEAD}`);
    pages.push({
      path: rel(animationHref()),
      title: titleOfPath(animationHref()),
      description,
      jsonLd: [breadcrumbLd(crumbs), { '@type': 'CollectionPage', name: ANIMATION_TITLE, description, url: absUrl(animationHref()), inLanguage: 'ja', hasPart: ANIMATION_BODIES.map((x) => ({ '@type': 'TechArticle', name: x.title, url: absUrl(animationHref(x.id)) })) }],
      body: [crumbsHtml(crumbs), `<h1>${esc(ANIMATION_TITLE)}</h1>`, `<p>${esc(ANIMATION_LEAD)}</p>`, ...ANIMATION_BODIES.flatMap((x) => [`<h2>${a(animationHref(x.id), x.title)}</h2>`, `<p>${esc(x.summary)}</p>`, `<ol>${x.chapters.map((ch, c) => `<li>${a(`${animationHref(x.id)}#${chapterId(c)}`, ch.title)}</li>`).join('')}</ol>`]), back].join('\n'),
    });
    for (const x of ANIMATION_BODIES) {
      const xc = breadcrumbs({ name: 'animation', id: x.id })!;
      const xd = clip(`${x.title}。${x.summary}`);
      pages.push({
        path: rel(animationHref(x.id)),
        title: titleOfPath(animationHref(x.id)),
        description: xd,
        jsonLd: [breadcrumbLd(xc), { '@type': 'TechArticle', headline: x.title, description: xd, url: absUrl(animationHref(x.id)), inLanguage: 'ja', isAccessibleForFree: true, publisher: PROVIDER, citation: [...new Set(x.chapters.flatMap((ch) => ch.sources.map((s) => s.url)))] }],
        body: [crumbsHtml(xc), `<h1>${esc(x.title)}</h1>`, `<p>${esc(x.summary)}</p>`, ...animationBody(x, lessons), back].join('\n'),
      });
    }
  }

  for (const c of COURSES) {
    const ls = lessons.filter((l) => l.course === c.id);
    const crumbs = breadcrumbs({ name: 'course', course: c.id })!;
    pages.push({
      path: rel(courseHref(c.id)),
      title: titleOfPath(courseHref(c.id)),
      description: clip(`${c.title}のコース。${COURSE_LEADS[c.id]}`),
      jsonLd: [
        breadcrumbLd(crumbs),
        {
          '@type': 'Course',
          name: c.title,
          description: COURSE_LEADS[c.id],
          url: absUrl(courseHref(c.id)),
          inLanguage: 'ja',
          isAccessibleForFree: true,
          provider: PROVIDER,
          hasPart: ls.map((l) => ({ '@type': 'LearningResource', name: l.title, url: absUrl(lessonHref(l.id)) })),
        },
      ],
      body: [
        crumbsHtml(crumbs),
        `<h1>${esc(c.title)}</h1>`,
        `<p>${esc(COURSE_LEADS[c.id])}</p>`,
        ...(ls.length > 0 ? [`<p>${ls.length} レッスン・計 ${ls.reduce((n, l) => n + l.questions.length, 0)} 問 (${esc(kindSummary(ls.flatMap((l) => l.questions)))})。</p>`] : []),
        // 見出しと空のときの文は画面 (CourseScreen・LessonNetwork) と同じ。一覧は画面の表と同じ順 (コースのレッスンの順)。
        // レッスンごとに問題の数と種類、最初の問題文を添える (JS なしでも、何を問うレッスンかが分かるように)
        `<h2>${esc(LESSON_LIST_HEADING)}</h2>`,
        ls.length > 0
          ? `<ol>${ls.map((l) => `<li>${a(lessonHref(l.id), l.title)} (${esc(kindSummary(l.questions))})<br>最初の問題: ${esc(l.questions[0].prompt)}</li>`).join('')}</ol>`
          : `<p>${esc(COURSE_EMPTY)}</p>`,
        ...courseGuideHtml(c.id),
        back,
      ].join('\n'),
    });
  }

  for (const l of lessons) {
    const course = COURSES.find((c) => c.id === l.course);
    const courseTitle = course?.title ?? l.course;
    const crumbs = breadcrumbs({ name: 'lesson', lessonId: l.id }, l)!;
    // 問題文を続けて入れる (1 問目が短いレッスンでも、説明が短くなりすぎないように)。120 字で切る
    const description = clip(`${courseTitle}のレッスン「${l.title}」(${l.questions.length} 問)。${l.questions.map((q) => q.prompt).join(' ')}`);
    pages.push({
      path: rel(lessonHref(l.id)),
      // 画面のタブ (documentTitle) と同じ題。差し替えたレッスンでも引けるよう、レッスンから直に付ける
      title: lessonDocumentTitle(l),
      description,
      jsonLd: [
        breadcrumbLd(crumbs),
        {
          '@type': 'LearningResource',
          name: l.title,
          description,
          url: absUrl(lessonHref(l.id)),
          inLanguage: 'ja',
          learningResourceType: 'Quiz',
          isAccessibleForFree: true,
          ...(course ? { isPartOf: { '@type': 'Course', name: course.title, url: absUrl(courseHref(course.id)) } } : {}),
        },
      ],
      body: [
        crumbsHtml(crumbs),
        // 見出しはレッスンの題 (画面の h1 は 1 問目の問題文だが、ページの見出しとしては題のほうが合う)
        `<h1>${esc(l.title)}</h1>`,
        `<p>${esc(lessonLead(l, courseTitle))}</p>`,
        // 問題の前に読む要点 (画面でも 1 問目の前に出す)
        ...introHtml(l.intro),
        // 答える前に見えるものまでを書き、答えと解説は書かない (画面でも答えるまで出さないため)
        '<h2>問題</h2>',
        `<ol>${l.questions.map(questionHtml).join('')}</ol>`,
        ...lessonTermsHtml(l.id),
        ...lessonHandbookHtml(l.id),
        ...neighbors(l, lessons),
        back,
      ].join('\n'),
    });
  }
  return pages;
}

/** 知らない道に GitHub Pages が返す 404.html の中身。検索には載せない */
export const NOT_FOUND_PAGE: SitePage = {
  path: '404.html',
  title: titleOfPath(`${BASE}__not-found__/`),
  description: 'このページは見つかりません。',
  body: ['<h1>ページが見つかりません</h1>', back].join('\n'),
  noindex: true,
  canonical: false,
};

/** canonical・og:url・sitemap の URL (末尾 /) */
export const pageUrl = (path: string) => `${ORIGIN}${BASE}${path}`;
