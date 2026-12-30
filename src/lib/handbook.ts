// ハンドブック: 規格とテスト設計を実例で説明する読み物 (規格は curl の実例と出力で、テスト設計は小さな例で)。データの正本は src/content/handbook/
// (目録 topics.json と、項目ごとの本文 sections/<id>.json)。
// 様式は docs/content-format.md、検査は scripts/check-content.mjs (npm run check:content)。
import type { CourseId } from './route';

/** 書き出す HTML の一覧の説明 (検索の結果に出る meta description) */
export const HANDBOOK_LEAD =
  '規格・テスト設計・セキュリティ・Spring・アーキテクチャ・プログラミング言語・コンピューターとブラウザの仕組みの考え方と、管理と技術の歴史を、実例で流れから説明する読み物です。API と HTTP の項目は curl で実際のやり取りを見ながら、テスト設計の項目は小さな例で、セキュリティの項目は手元で試せるコマンドで、Spring の項目は docker の中で動かす小さなアプリで、歴史の項目は原典を読みながら手順を追い、アーキテクチャの項目は「何に困って、構造がどう変わったか」をたどり、プログラミング言語の項目は同じ動きをいくつもの言語で動かして比べ、コンピューターとブラウザの仕組みの項目は「なぜ今の形になったのか」を歴史からたどります。問題を解く前の下調べにも、間違えたあとの見直しにも使えます。どの節にも、一次情報の出典を節まで付けています。';

/** 一覧の画面の頭の文 (書き出す HTML も同じ) */
export const HANDBOOK_INDEX_LEAD = '仕組みを 1 つずつ、図と文で読む場所。知りたいことを引いても、分野の上から順に読んでも使えます。';

/** 読み方の文 (一覧の画面と書き出す HTML で同じ文を使う) */
export const HANDBOOK_HOWTO =
  '各節は、説明・図・試すコマンド・出力の例・出典の順に並びます (テスト設計とアーキテクチャの項目は、説明と出典が中心です)。コマンドは手元の端末に、ブラウザの仕組みの項目の JavaScript は開発者ツールのコンソールに、そのまま貼って試せます。外へ送るのは example.com・httpbin.org など、試しに使うための公開のサーバーだけです (Spring の項目は、雛形を Spring Initializr から取り寄せます。Java・C・Go・Rust・Node.js は docker の公式のイメージで動かし、npm の部品も公開の置き場から取り寄せます)。攻撃の例は、手元のメモリーの中のデータベースなど、自分の端末の中だけで完結する形にしています。出力の日付やヘッダーの並びは、試す日と経路で変わります。';

/** 項目の頭に出す、先にイメージをつかむアニメーションへの案内 */
export const HANDBOOK_ANIMATION = '先にアニメーションで流れを見る';

/** 節の code が、打つコマンドではなく図や表 (等幅の文字で書いたもの) か。折り返すと崩れるので、枠の中で横に送る */
export const isFigure = (code: { language: string }): boolean => code.language === 'text';

/** code の枠の見出し。language が js なら、ブラウザの開発者ツールのコンソールに貼るもの、ほかは端末に貼るもの */
export const codeTitle = (code: { language: string }): string => (isFigure(code) ? '図・表' : code.language === 'js' ? 'ブラウザのコンソールで試す' : '試すコマンド');

export type HandbookSource = { label: string; url: string };

export type HandbookSection = {
  heading: string;
  /** 段落 (1 つ以上) */
  text: string[];
  /** 試すコマンド。language が text なら図か表 (isFigure)、js ならブラウザのコンソールに貼るもの (codeTitle) */
  code?: { language: string; text: string };
  /** そのコマンドの出力の例 (code があるときだけ) */
  output?: string;
  /** 出力の読み方の添え書き (省いた行・変わる値など) */
  note?: string;
  /** この節の出典 (1 つ以上、https)。RFC は節まで指す */
  sources: HandbookSource[];
};

/** 項目の目録 (題・要約・つながり)。ホーム・メニュー・題・パンくずと、用語集・レッスンからのリンクが使う */
export type HandbookTopicMeta = {
  /** 英小文字・数字・- 。道 /handbook/<id>/ に使う */
  id: string;
  /** 扱う規格 (用語集の 11 の規格の語の id)。規格の無い題材は書かず、course を書く */
  standard?: string;
  /** 規格の無い題材 (テスト設計など) が扱うコース。standard とどちらか一方 */
  course?: CourseId;
  title: string;
  /** 一覧と検索の説明に使う短い要約 */
  summary: string;
  /** 関係するレッスンの id (レッスンの側にも、このページへのリンクを出す) */
  lessons: string[];
  /** 本文に出てくる用語集の語の id (用語集の側にも、このページへのリンクを出す) */
  terms: string[];
  /** 本文でリンクにしない用語集の語の id (同じ書き方で別の意味に使うとき。例: Java のメソッドと HTTP のメソッド) */
  noTermLinks?: string[];
};

/** 本文まで含む項目 (書き出しと画面の本文が使う) */
export type HandbookTopic = HandbookTopicMeta & { sections: HandbookSection[] };

/** 項目の出典を、節の出典から重ならずに集める (並びは最初に出た順) */
export function topicSources(t: Pick<HandbookTopic, 'sections'>): HandbookSource[] {
  const seen = new Map<string, HandbookSource>();
  for (const s of t.sections) for (const src of s.sources) if (!seen.has(src.url)) seen.set(src.url, src);
  return [...seen.values()];
}

/** 語の id から、その語が出てくる項目 */
export const topicsForTerm = <T extends HandbookTopicMeta>(topics: readonly T[], termId: string) => topics.filter((t) => t.terms.includes(termId));

/** レッスンの id から、そのレッスンに関係する項目 */
export const topicsForLesson = <T extends HandbookTopicMeta>(topics: readonly T[], lessonId: string) => topics.filter((t) => t.lessons.includes(lessonId));
