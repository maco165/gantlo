# gantlo の設計

開発のための説明です。使い方は [README](../README.md) にあります。作りを変えたら、同じ PR でここも直します。

## 学びの順

「これを知りたい」と思った人が、次の 3 段で自分のものにできることを大切にします。題材を足すときは、どの段を足すのかを決め、前後の段へリンクでつなぎます。

1. **アニメーション**でイメージを焼き付ける。初めから終わりまで通して見せ、細部は追わない
2. **ハンドブック**で肉付けする。歴史を背景に「なぜ今のような形になったのか」を入れながら、理由と細部を足す
3. **問題演習とハンズオン** (レッスン・実習) で身につける

## 見せ方

サイト全体を 1 本の HTTP のやり取りに見立てます。画面を見るたびにステータスコードとヘッダーに触れるので、見ること自体が復習になります。

| 場面 | 見せ方 |
|---|---|
| ホーム | 初めて来た人に、何のサイトかと始め方を見せる。見出しと説明 → 使い方の 4 段 (見る・読む・解く・くり返す。行き先と、今日の復習の数) → 次のレッスン → 5 つの分野 (Web の仕組み・プログラミング・コンピューターと歴史・設計とクラウド・テストと進め方) とコース。スマホは次のレッスンを使い方より先に置く。分野の行の帯は、前の分野が終わったところから始まる 1 本のガントで、済んだレッスンの割合だけ塗る。分野の名前はその分野を選んだハンドブックの一覧へ、コースの名前はコースへ移る。ステータスとレスポンスヘッダー (`X-Today-XP`・`X-Schedule`・`Retry-After` など) は進捗に置く。レッスンへのボタンは何をするかを日本語で書き (まだ 1 つも済ませていなければ「最初のレッスンを始める」、ほかは「次のレッスンを始める」)、その後ろに HTTP の形 `GET /lesson/<id>` を添える (コース・計画のボタンも同じ。`src/components/LessonStartLink.tsx`) |
| メニュー | 学ぶ (ホーム・復習・計画・模擬試験)・調べる (ハンドブック・用語集・アニメーション・試す)・記録 (進捗・設定) の 3 組。コースはホームの分野の中に、3 つの模擬試験は「模擬試験」の画面の切り替えに置き、メニューを長くしない |
| リクエストの旅 | 開発者ツールのウォーターフォール。URL を打ってから画面が出るまでの 8 段を、階段の帯で並べる。段に紐づくレッスンを 1 つでも終えた段は学習済みで、済んだ割合だけ帯を塗る (全部済めば `200`、途中は `206`) |
| レッスンの要点 | はじめて開いたレッスンは、1 問目の前に要点を出す: このレッスンで分かるようになること (3 行)・短い説明 (200〜400 字)・図 (流れか表。要らなければ省く理由)・手元で試すコマンドと期待する出力・一次情報の出典。読んでから「問題を始める」。始めたあとと済みのレッスンは、問題の上に要点を畳んで置き (開けば読める)、済みのレッスンは要点を飛ばして 1 問目から始める。復習と模擬試験では出さない。要点には問題の答えの文字列を書かない (検査が見る)。書き出す HTML にも入れる |
| レッスン | 答えを送るボタンは `POST 答えを送る`。結果はレスポンスとして出す: 正解 `200 OK` (`X-XP`・`X-Source`・解説)、不正解 `400 Bad Request` (`X-Expected`・`Retry-After: 86400`・`X-Source`・解説。穴埋めで自分の答えがよくある誤答に当たれば、その答えと「なぜ違うか」を解説の前に出す)、メディアタイプの空欄の誤り `415 Unsupported Media Type`、並べ替えの順の誤り `409 Conflict` (「N 行が違う位置です」)。答えたあとの解説の下 (AI に聞くリンクの次) に「誤りを報告 (GitHub)」を置き、題と本文に問題の id・レッスン・レッスンのページの URL を入れた GitHub の新しい Issue を新しいタブで開く (自分の答えや記録は入れない。模擬試験の途中は解説を出さないので置かない) |
| 並べ替え | 上下のボタンで行を動かす (ドラッグに頼らない)。確かめると、並べた順の行ごとに、その項目の正しい位置へ帯を描く。正しい順なら帯が階段になり、違う位置の行は誤りの色になる |
| レッスン完了 | `201 Created`。`Location: /me/lessons/<id>` と、結果の JSON (`lesson`・`correct`・`total`・`xp`)。下に「結果を共有する」: Web Share API (`navigator.share`) のある端末は「共有する」1 つ、無い端末は「X に投稿する」(x.com の投稿の画面を新しいタブで) と「リンクをコピー」(`PUT /clipboard` の `200`)。共有するのは点数の文 (`gantlo のレッスンで 5 問中 4 問正解しました`) とそのレッスンのページの URL だけ。復習の完了には出さない |
| レッスンの一覧 | 開発者ツールの Network タブ。レッスン 1 つが 1 行 (Name・Status・形・Waterfall) で、学ぶ順に並べた Waterfall の列が 1 本のガントチャートになる。済んだ行は `200 完了`、計画の順で最初の未完了の行が「次」 |
| コース (`/gantlo/course/<id>/`) | `GET /course/<id>` への応答。ステータスは進捗と同じ決まりで、数えるのはそのコースのレッスン (`202` まだ / `206` 途中 / `200` 全部済み。レッスンがまだ無いコースは本文の無い `204 No Content`)。コースの紹介・次のレッスンへのボタン (このコースで 1 つも済ませていなければ「最初のレッスンを始める」、ほかは「次のレッスンを始める」と `GET /lesson/<id>`)・そのコースのレッスンだけの Network の表 (済んだ行は `200 完了`、最初の未完了の行が「次」)。見出し・紹介・一覧の順は書き出す HTML と同じ |
| 計画 (`/gantlo/plan/`) | 学ぶコースを選び、上下のボタンで順を並べ、開始日とコースごとの目安の日数 (既定は 1 レッスン 1 日) を決めると、WBS のように開始日から学ぶ順に予定の帯を引く。横の軸は日付で、帯の上に週の頭 (月曜) と月の境 (1 日) の目盛りを出し (狭い幅では字が重ならないよう間引く)、今日に縦の線を引く。表示する期間は `全体`・`2 週`・`1 か月`・`指定` (始まりと終わりの日。2 年 = 731 日まで) から選べ、期間の外にはみ出す帯は端で切る。選んだ期間は設定 (`profile.ganttView`) にすぐ残る。済んだ量を今日の予定と比べ、`GET /plan/schedule` の応答で巻き (`200 OK`「N 日巻き」、情報の色の青)・予定どおり (`200 OK`、成功の色の緑)・遅れ (`408 Request Timeout`「N 日遅れ」、誤りの色) を出し、済みの塗りも同じ色にする。色だけに頼らず、凡例とステータスに字でも書く。目安の日数に範囲外の値を打つと「1〜365 の整数」と知らせ、既定と同じ値は直した値として残さない。予定は目安で、期限・取り戻し方・通知は持たない。`PUT この順で学ぶ` で保存すると `200 OK`。帯に済んだぶんを塗り、「今ここ」を縦の印で示す。計画が無いときは全コースを既定の順 (本編 → 追加のコース) で見せる |
| 復習 (`/gantlo/review/`) | `GET /me/reviews?due=today` への応答。今日の復習があれば `200 OK` と問題の一覧、無ければ `204 No Content` と次の予定。解き終えると `200 OK` (レッスンの記録は作らないので `201` にしない) |
| 模擬試験 (`/gantlo/exam/`) | `GET /exam` への応答 (`200 OK`)。本編 4 週の採点する問題 (実習を除く) から各週 10 問ずつ 40 問を開くたびに選び直し、60 分で解く。解いている間は正誤 (応答の枠) と AI に聞くリンクを出さず、`POST 答えを送って次へ` で次の問題へ進む。問題の下に「前の問題」「次の問題 (答えずに)」「あとで見直す」(押した状態を `aria-pressed` で伝える印)「一覧と採点へ」と、問題番号の一覧 (番号ごとに未回答・回答済み・印を字でも書く) を置き、好きな問題へ移れる。答えた問題へ戻ると「送り直すと前の答えを置き換えます」と出す (残しているのは正誤とコードだけなので、入れた答えは出せない)。最後の問題のあとは、すぐに採点せず `POST /me/exams (Expect: 100-continue)` の `100 Continue` で採点の前の確かめ (`X-Unanswered`・`X-Marked`) を出し、`POST 採点する` で採点する。上の帯に残り時間 (残り 5 分を切ると誤りの色)。終えると `POST /me/exams` の `201 Created`、60 分を過ぎると答えていない問題を不正解として `408 Request Timeout` (`X-Unanswered` に数)。合否は `X-Result` (75% ちょうどは合格) と見出しに出し (75% はこのサイトの目安で、一次情報となる公式の基準は無いので、画面と書き出す HTML では「合格の目安」と書き、公式の基準ではないと断る。文の正本は `lib/exam.ts` の `PASS_MARK_NOTE`)、週ごとの正答率・いちばん低い週と、その週で間違えた問題のあるレッスンへのリンク・問題ごとの正誤 (誤りには正しい答えと解説) を出す。間違えた・答えなかった問題は翌日の復習に入り、正解 1 問 3 XP。結果の下に、レッスン完了と同じ「結果を共有する」(点数と割合の文と模擬試験のページの URL だけ)。回の記録 (`exams`、新しい順に 20 回まで) を、これまでの回として出す。解いている途中の回 (出題・位置ごとの答え・期限・今の位置・見直しの印) はブラウザに残し、読み直したり閉じて開き直したりすると `GET /me/exams/current` の `206 Partial Content` で「続きから解く / やめて最初から」を出す (期限は閉じている間も進み、過ぎていれば開いたとき・案内を出している間に期限が来たとき・案内から新しく始めるときに時間切れの `408` として採点する)。採点した回は回の id を記録に残し、2 つのタブで同じ回を解いても 1 回だけ記録する。やめるボタンか「やめて最初から」でやめた回は記録しない |
| テスト設計の模擬試験 (`/gantlo/test-exam/`) | 本編の模擬試験と同じ画面・同じ動き (正誤を見せずに解く・見直しの印と一覧・採点の前の確かめ・`201` / `408`・続きから・2 つのタブで 1 回だけ記録) で、違うのは範囲と文だけ。`GET /test-exam` の `200 OK` (「テスト設計の初級と中級から 40 問」)。初級 (`test-basics`) から 24 問・中級 (`test-techniques`) から 16 問、4 択と数値入力だけ (記述・応用のコースは出さない) を開くたびに選び直し (`?seed=` も同じ)、60 分で解く。数値入力も `isExam` で出し、整数として読めない答えは模擬試験でも `422` で止める。合格の目安は本編と同じ 75% (`PASS_MARK`・`PASS_MARK_NOTE`)。結果は区分 (初級・中級) ごとの正答率・いちばん低い区分と、その区分で間違えた問題のあるレッスン。応答の枠の要求は `/me/test-exams`。途中の回は `gantlo.test-exam.v1` に置き (本編の `gantlo.exam.v2` と別なので、2 つの試験を同時に途中にできる)、回の記録は進捗の一番外の別の欄 `testExams` に置く (本編は `exams`)。これまでの回はそれぞれの画面で自分の試験の欄の回だけを出す |
| アーキテクチャの模擬試験 (`/gantlo/arch-exam/`) | ほかの 2 つの模擬試験と同じ画面・同じ動きで、違うのは範囲と文だけ。アーキテクチャのコース (`architecture`) の 27 レッスン・187 問 (うち実習 5 問は出題しない) を 6 つの区分 (システム構成と信頼性 8 問・設計の方法 10 問・開発モデル 6 問・データ 8 問・AI と MCP 4 問・歴史と構造の変化 4 問) に分け、合わせて 40 問を開くたびに選び直し、60 分で解く (4 択・並べ替え・数値入力)。合格の目安は 75%。応答の枠の要求は `/arch-exam`・`/me/arch-exams`。途中の回は `gantlo.arch-exam.v1`、回の記録は進捗の一番外の欄 `archExams` に置き、ほかの試験と混ぜない |
| 設定 (`/gantlo/settings/`) | クラネイと同じ構成で、サイト名の小見出しと h1「設定」のあとに、カードを 4 つ並べる (学習の目標・カレンダーに学ぶ予定を入れる・画面の色・記録)。結果のステータス行は、操作したカードの中に出す。目標を変えると `PATCH /me/profile` の `200`。週の目標 (週に学ぶ日。「なし・1〜7」の 1 列で、既定は なし) も同じ `PATCH /me/profile` で、なし を選ぶと外れる。週の目標の 8 つだけは、余白のあるカード (狭い画面はクラネイの 4 より詰めた 2) に 1 列で並べるため、390 幅で押せる幅が約 42px (320 幅で約 33px) になるのを認める (高さは 44px。WCAG 2.5.8 の 24px は満たす。ほかの押せる所は 44px)。学ぶ予定は「予定を作る」で開く欄で時刻と曜日を選んで `GET /me/calendar.ics` の `200` で .ics を保存する (曜日が空なら `422`)。画面の色は「端末に合わせる・ライト・ダーク」で、選ぶと `PATCH /me/profile` の `200`。既定はダーク。書き出しは `GET`、読み込みは `PUT /me` の `200` (画面の色は読み込んでも今の端末のまま。置き換える前に、記録のカードの中の確かめで「やめる」か「PUT 置き換える」を選ぶ)。1 MB を超えるファイルは `413 Content Too Large`、壊れたファイルは `422 Unprocessable Content` で読まず、理由を出す。記録を消すと `DELETE /me` の `204` |
| 進捗 (`/gantlo/progress/`) | `GET /me/stats` への応答。ステータスは旅の段の進み具合 (`202` まだ / `206` 途中 / `200` 全部済み)。正答率 (レッスンと復習で答えた回数のうち正解の割合)・この 7 日の XP (日ごとの棒)・連続日数、今日の XP と目標 (`X-Today-XP`)・計画の予定と比べた巻き・遅れ (`X-Schedule`。例: `408 2 日遅れ`。計画を一度も保存していないうちは `204 計画なし`)・今日の復習の数 (`Retry-After`)・休みの札 (`X-Streak-Freeze`。`休みの札 n / 2`・次に学んだときに使う数・使った日)・週の目標 (`X-Weekly-Target`。`今週 n / 目標 日`。週は月曜から。目標を決めていなければ決める場所を添える) の行、過去 26 週の学んだ日のマス (列が週、学んだ日 (終えた日) に答えた問題の数で 5 段に塗る。表 (role=grid。行が曜日・列が週) 全体で 1 つのフォーカスを持ち (aria-activedescendant。キーの働きは aria-describedby の文)、矢印のキー (上下で 1 日・左右で 1 週)・Home・End で日を移り、マスを押しても選べる。マスは 390 幅で 12px ほどなので、触る端末のために 44px の「前の週」「前の日」「次の日」「次の週」のボタンを下に置く。選んだ日の日付と数をマスの下に字で出す。マスごとに aria-label と title も持つ)、この先 14 日の復習の件数 (今日には過ぎた予定も入れる)、問題ごとの到達 (まだ・間違えた・1 回正解・2 回続けて の数と割合をコースごと)、学習のまとめのカード (解いた問題は、答えたことのある問題の数。`GET /me/summary.png` で 1080×1350 の PNG を保存。画像の共有に対応した端末では共有も)、コースごとの済んだレッスンの数と正答率、旅の 8 段の学習状況 (ウォーターフォール) を出す。コースごとの進み具合の下に、分野 (レッスン) ごとの正答率をコースごとに開く表 (`details`) で出す。行はレッスンの名前 (そのレッスンへのリンク)・答えた回数・正答率で、答えたことのある満点でない分野のうち正答率がいちばん低いもの (同じなら先のもの) に「読み直す」を付ける |
| 用語集 (`/gantlo/glossary/`) | `GET /glossary?q=<探す語>` への応答。当たれば `200 OK` と語の数、無ければ `204 No Content`。探す語は URL の形 (パーセントエンコーディング) で見せる。11 の規格を学ぶ順に、問題に出る用語を読みの順に並べ、どの語にも短い説明・一次情報の出典 (RFC は節まで)・出てくるレッスン・ハンドブックへのリンクを付ける。探しているときは当たりのよい順の 1 つの一覧。分類の札 (すべて・11 の規格・問題に出る語。数つき) で一覧を絞る。PC (768px 以上) は左に語の一覧、右に選んだ語の説明の枠 (上に留まる)。スマホは語の行を押すとその下に説明が開き、もう一度押すと閉じる (開くのは 1 つだけ)。`#term-<id>` 付きで開くと、その語を選ぶ (スマホは開く。札や探す語で隠れていれば戻してから選び、位置へ送る)。PC の一覧は選んだ語だけが Tab で止まり、上下の矢印・Home・End で語を移る (次の Tab で右の枠へ出る)。札や探す語で選んだ語が一覧から消えたら、選びを外す |
| 試す (`/gantlo/try/`) | `GET /try` の `200`。CORS を許している公開の API (httpbin.org の `/get`・`/status/<コード>`・`/headers`・`/anything`・`/response-headers?Retry-After=120` と、api.github.com の `/zen`・`/repos/maco165/gantlo`。2026-11-23 に curl で CORS の応答ヘッダーを確かめた) に、選んだメソッド・道・ヘッダー (`Accept` と、safelist に無いので preflight になる `X-Gantlo-Try`) で fetch を送り、本物のステータス (HTTP/2 は理由句が無いので名前を添える)・ブラウザが読める応答ヘッダー (CORS の safelist の 7 つか `Access-Control-Expose-Headers` で公開されたものかを添え、読めないヘッダーがあることも書く)・本文を、このサイトの応答の形で出す。送る前に「この要求は、あなたのブラウザから外のサービスに送られます」と書き、送るのは押したときだけ。Cookie と認証は送らず (`credentials: 'omit'`)、Referer も送らない。本文が空のとき、「本文を持たない」と書くのは HEAD への応答と 1xx・204・304 だけ (RFC 9110) で、ほかは「相手は本文を返しませんでした」。読み上げ (aria-live) は結果の要約の 1 行だけ (長い本文を読み上げない)。読めなかったときは Fetch Standard の network error (ステータス `0`) として、オフライン・10 秒の時間切れ・それ以外 (CORS で弾かれたか届かない。ブラウザは理由を JS に教えない) を説明する。用語集の語の「試す」から、その語に合う選び (`?preset=<語の id>`) で開く |
| ハンドブック (`/gantlo/handbook/`・`/gantlo/handbook/<id>/`) | `GET /handbook` と `GET /handbook/<id>` への応答 (`200 OK`)。一覧は 5 つの分野の切り替え (数つき) と探す欄を置き、選んだ分野の項目を棚ごとに題の一覧で並べる。棚と並びの正本は `content/handbook/shelves.ts` で、全項目がちょうど 1 つの棚にある。選んだ分野は `?field=<分野>` に残り、探すと全部の分野から当てる。書き出す HTML は、全部の分野を棚の見出しの下に項目を置いて並べる。項目は節の目次と、節ごとに説明・図・試すコマンド (言語が `text` なら「図・表」、`js` なら「ブラウザのコンソールで試す」)・出力の例・添え書き・出典 (RFC は節まで)。最後に関係するレッスンと、本文に出てくる用語集の語 (`#term-<id>`) へのリンク。本文の語は、カーソルを乗せる・キーボードで移ると用語集の短い説明の吹き出しが出て、押すと用語集のその語へ移る (タッチは 1 回目のタップで出し、吹き出しか同じ語の 2 回目のタップで移る。`components/TermTip.tsx`)。知らない項目は `404 Not Found`。項目の本文は開いたときに読む |
| アニメーション (`/gantlo/animation/`・`/gantlo/animation/<id>/`) | `GET /animation` への応答 (`200 OK`)。一覧は 1 本を選ぶと、その章の並びと、見たあとに読む項目・解くレッスンを出す。1 本は章と段でできていて、段ごとに図が動く。広い画面 (1024px 以上) は左に図を留めて右を説明が流れ、狭い画面は図を上に留める。読む所に合わせて図が変わり、開くと自動で流れる (自分でスクロールするとその段の時間を数え直し、そこから続く。章の終わりの出典を読んでいる間、開いた枠 (章の一覧・手元で試す) が見えている間、字を選んでいる間、ほかのタブにいる間は送らない)。「前へ・止める・次へ」で操れる。動きを減らす設定では自動で流さず、段ごとの絵だけを切り替える。終わりに、ハンドブックと問題・実習への道を置き、ハンドブックの項目の頭にもアニメーションへの案内を出す |
| このサイトについて (`/gantlo/about/`) | `GET /about` への応答 (`200 OK`)。サイトの説明・ソースコード (GitHub)・Issue を書く・記録の置き場所・AI に聞く・問題の出典・ライセンス。文の正本は `src/lib/about.ts` |
| まだ無い画面 | `501 Not Implemented` |
| 知らない URL | `404 Not Found` |
| メニュー | 左。PC では初めは出しておき、名前の左のボタンで全部隠せる (隠している間は、上の帯の左端のボタンで戻す。隠したかどうかは進捗と別のキー `gantlo.nav.hidden` に残す)。スマホでは左から開く引き出し。「このサイトについて」と「GitHub のリポジトリ」は一覧の下端に留める (PC は SideNav の `footer`、スマホは MobileNav に footer が無いので CSS の sticky。一覧のリンクは下端の 2 つの高さ (`--nav-foot-h`) を `scroll-margin-bottom` にし、Tab で進んでも隠れない) |
| 上の帯 | 右端に GitHub のリポジトリを新しいタブで開くボタン (どの画面でも)。スマホでは左端にメニューのボタンとサイト名も置く |

見た目は Meta のデザインシステム [Astryx](https://github.com/meta/astryx) の **Gothic** テーマ (`@astryxdesign/theme-gothic`) を受け継いだ自前のテーマ (`src/themes/gantlo/`) です。Gothic は暗い画面だけのテーマなので、ダークは Gothic の値のまま、ライトの配色 (紙のような明るい地に、青みのある灰色のインク) を足しました。画面の色は設定で選べ、既定はダークです。飾りの見出し文字は英字にだけ使います。書体 (Fustat・JetBrains Mono・Manufacturing Consent・UnifrakturMaguntia) はテーマと同じものを自前で配ります (下の `src/fonts.css`)。

## 作り

```mermaid
flowchart LR
  url["URL (# なし)<br/>/gantlo/plan/"] --> route["src/lib/route.ts<br/>parseRoute"]
  route --> app["src/App.tsx<br/>AppShell + 左の SideNav"]
  app --> home["screens/Home.tsx<br/>GET /me の応答"]
  app --> plan["screens/Plan.tsx<br/>計画を組む (PUT /plan)"]
  app --> review["screens/Review.tsx<br/>今日の復習 (GET /me/reviews)"]
  app --> exam["screens/Exam.tsx<br/>模擬試験 (POST /me/exams)"]
  examlib["lib/exam.ts<br/>試験の定義 (本編・テスト設計・アーキテクチャ)<br/>区分ごとに選ぶ・まとめて採点"] --> exam
  exam -->|間違えた問題| sched
  app --> settings["screens/Settings.tsx<br/>目標・書き出し・読み込み・消す"]
  app --> hb["screens/Handbook.tsx<br/>ハンドブック (GET /handbook)"]
  hbmeta["content/handbook/topics.json<br/>目録 (題・要約・つながり)"] --> hb
  hbsec["content/handbook/sections/#lt;id#gt;.json<br/>節 (開いたときに読む)"] --> hb
  app --> stats["screens/ProgressScreen.tsx<br/>進捗 (GET /me/stats)"]
  app --> gloss["screens/Glossary.tsx<br/>用語集 (GET /glossary)"]
  statslib["lib/stats.ts<br/>正答率・7 日の XP・コースごと"] --> stats
  habits["lib/habits.ts<br/>休みの札・週の目標の見せ方"] --> home
  habits --> stats
  callib["lib/calendar.ts<br/>26 週のマス・14 日の復習"] --> stats
  mastery["lib/mastery.ts<br/>問題ごとの到達"] --> stats
  mastery --> cardlib["lib/summaryCard.ts<br/>まとめのカードの数と描き方"]
  cardlib --> card["components/SummaryCard.tsx<br/>canvas で PNG・保存・共有 (後から読む)"]
  card --> stats
  ics["lib/ics.ts<br/>.ics (RFC 5545)・VTIMEZONE"] --> settings
  gdata["content/glossary.json<br/>語・説明・出典・レッスン"] --> glib["lib/glossary.ts<br/>NFKC でそろえて探す・検査"]
  glib --> gloss
  review -->|復習として解く| lesson
  sched["lib/progress.ts<br/>復習の予定 (1・3・7 日)<br/>読み込みの検査"] --> review
  sched --> settings
  dl["lib/download.ts<br/>Blob と a[download]"] --> settings
  app --> lpage["screens/LessonPage.tsx<br/>全部のデータと一緒に読む"]
  lpage --> lesson["screens/LessonScreen.tsx<br/>/lesson/#lt;id#gt;/ を 1 問ずつ解く"]
  app --> ni["screens/StatusPage.tsx<br/>501 / 404"]
  app --> course["screens/CourseScreen.tsx<br/>GET /course/#lt;id#gt;"]
  clib["lib/courses.ts<br/>コースの紹介・一覧の見出し"] --> course
  aboutlib["lib/about.ts<br/>このサイトについての文"] --> about["screens/About.tsx<br/>GET /about"]
  trylib["lib/tryApi.ts<br/>送り先・要求の組み立て・失敗の説明"] --> try["screens/Try.tsx<br/>試す (本物の API に fetch)"]
  app --> try
  trylib -->|?preset=| gloss
  app --> about
  stages["content/stages.ts<br/>旅の 8 段"] --> wf["components/Waterfall.tsx"]
  journey["lib/journey.ts<br/>段の学習済み"] --> wf
  planlib["lib/plan.ts<br/>帯・並べ替え・今ここ"] --> net["components/LessonNetwork.tsx<br/>Network の表"]
  schedlib["lib/schedule.ts<br/>予定の帯・表示する期間・目盛り・巻き/遅れ"] --> gantt["components/PlanGantt.tsx<br/>目盛り・期間の切り替え・予定の帯と巻き/遅れの色"]
  schedlib -->|X-Schedule| home
  planlib --> schedlib
  status["lib/status.ts<br/>進み具合 → ステータス"] --> line["components/StatusLine.tsx"]
  wf --> home
  wf --> stats
  net --> home
  net --> course
  gantt --> plan
  line --> home
  line --> plan
  line --> ni
  line --> course
  line --> stats
  line --> gloss
  line --> resp["components/AnswerResponse.tsx<br/>ステータス行・ヘッダー・本文"]
  resp --> lesson
```

問題データと進捗は、レッスンの画面で次の形でつながります。

```mermaid
flowchart LR
  json["content/courses/#lt;course#gt;/*.json<br/>問題データ"] --> check["scripts/check-content.mjs<br/>npm run check:content"]
  stages["content/stages.ts<br/>段の id"] --> check
  courses["lib/route.ts<br/>コースの id"] --> check
  hbdata["content/handbook/<br/>目録と項目の本文"] --> check
  json --> index["content/index.ts<br/>LESSONS・findQuestion"]
  json -->|?catalog| catalog["content/catalog.ts<br/>目録 (id・題・段・問題の id)"]
  catalog --> index
  types["content/types.ts<br/>7 種類の型"] --> index
  index --> lesson["screens/LessonScreen.tsx<br/>種類ごとの画面"]
  shuffle["lib/shuffle.ts<br/>4 択を混ぜる"] --> lesson
  order["lib/order.ts<br/>並べ替えの始めの並び・採点"] --> lesson
  ask["lib/askAi.ts<br/>AI に聞くリンク"] --> lesson
  lesson --> grade["lib/grade.ts<br/>採点"]
  grade --> st["lib/status.ts<br/>200 / 400 / 415 / 409 / 201"]
  order --> st
  lesson --> run["lib/lessonRun.ts<br/>正答数・XP"]
  run --> progress["lib/progress.ts<br/>完了・XP・連続日数"]
  lesson -->|問題ごとの正誤| progress
  progress --> ls[("localStorage<br/>gantlo.v1")]
  progress --> hook["lib/useProgress.ts"]
  progress --> journey["lib/journey.ts<br/>段の学習済み"]
  progress --> planlib["lib/plan.ts<br/>計画 (コースの順・開始日・目安の日数)"]
  planlib --> schedlib["lib/schedule.ts<br/>予定と巻き/遅れ"]
  progress -->|profile.ganttView 表示する期間| schedlib
  index --> journey
  index --> planlib
  progress --> statslib["lib/stats.ts<br/>正答率・7 日の XP"]
  progress -->|休みの札・日ごとの答えた数・続けた正解の数| habitslib["lib/habits.ts・calendar.ts・mastery.ts"]
  index --> statslib
```

検索に届く形 (# の無い URL・ページごとの HTML・sitemap) は、`npm run build` のあとに次の形で書き出します。GitHub Pages は `dist/<道>/index.html` があれば HTTP 200 で返すので、下層の URL (`/gantlo/plan/` など) も 200 になります。知らない道は `404.html` (HTTP 404) で、画面は JS で 404 を出します。

```mermaid
flowchart LR
  build["vite build"] --> tpl["dist/index.html<br/>型 (JS と CSS の読み込み)"]
  content["content/index.ts<br/>LESSONS"] --> pages["src/prerender/pages.ts<br/>道・題・説明・本文"]
  route["lib/route.ts<br/>道と COURSES"] --> pages
  meta["lib/pageMeta.ts<br/>題の正本"] --> pages
  meta --> app["src/App.tsx<br/>document.title"]
  glossary["content/glossary.ts<br/>用語集の語"] --> pages
  handbook["content/handbook-all.ts<br/>ハンドブックの全部の節"] --> pages
  crumbs["lib/breadcrumbs.ts<br/>パンくずの正本"] --> pages
  crumbs --> app2["components/Breadcrumbs.tsx<br/>画面のパンくず"]
  tpl --> html["src/prerender/html.ts<br/>head と #root を置き換え・JSON-LD"]
  pages --> html
  html --> pre["scripts/prerender.mjs"]
  pre --> out["dist/#lt;道#gt;/index.html<br/>ホーム・画面・コース・レッスン"]
  pre --> nf["dist/404.html<br/>noindex"]
  pre --> sm["dist/sitemap.xml<br/>検索に載せるページ"]
  og["src/prerender/og.ts<br/>画像を持つページ・カードの中身"] --> html
  og --> ogi["scripts/og-images.mjs<br/>Chromium で 1200×630 を撮る"]
  pre --> ogi
  ogi --> ogp["dist/#lt;道#gt;/og.png<br/>検索に載るページ (ホームを除く)"]
```

ページごとの共有の画像 (`dist/<道>/og.png`) は次の形です (レッスンの例)。

<img alt="レッスンの共有の画像: gantlo の題字、レッスン、題、GET /lesson/main-w2-l1 と 200 OK、URL" src="images/og-lesson.png" width="600">

| ファイル | 役目 |
|---|---|
| `src/lib/route.ts` | URL の道から画面を決める。サイトの中のリンクで移るときは、道と `?` の後ろ (試す画面の `?preset=` など) と、別のページの `#` (ハンドブックから用語集の `#term-<id>` へなど) を残し、移った先で要素が出るまで待ってその位置へ送る (`scrollToHash`。`#` 付きの URL を直に開いたときと、戻る・進むで別のページの `#` へ移ったときも同じ)。ページの道に # は使わない (検索エンジンが # の後ろを別のページとして扱わないため)。今と同じ道で # だけが違うリンク (本文へ飛ぶリンクなど) は奪わず、画面を移ったことにしない (解いている途中のレッスンが 1 問目に戻らないように)。`useRoute` は画面をやり直す合図 `nav` と、スマホのメニューを閉じる合図 `close` を分けて返す (# だけが変わる戻る・進むでは `close` だけが増える) |
| `src/content/stages.ts` | 旅の 8 段の正本 (名前・役目・主な公式文書・何週目か・帯の長さの比) |
| `src/lib/status.ts` | 進み具合と答えの結果を HTTP のステータスにする (答え: 正解 200・不正解 400・メディアタイプの誤り 415・並べ替えの順の誤り 409・数値入力で整数として読めない答え 422 (採点しない)・完了 201。コース: まだ 202・途中 206・全部済み 200・レッスンが無ければ 204)。どのステータスにも日本語の説明を付ける |
| `src/lib/plan.ts` | 計画と学習管理の計算。上下の並べ替え・保存 (順・開始日・直した目安の日数)・今ここ (計画の順で最初の未完了のレッスン)。期限は持たない |
| `src/lib/schedule.ts` | おおよその予定と巻き・遅れ (R-20)、表示する期間と日付の目盛り (R-21)。目安の日数の既定は 1 レッスン 1 日 (1 レッスン約 15 XP は 1 日の目標の既定 30 XP の半分で、残りを復習に回せる量)。本人が直した値は `plan.days` に残し、既定と同じ値を打つと外す (`setCourseDays`)。直していないコースはレッスン数から数え直す (問題が増えれば伸びる)。レッスンの無いコースは 0 日。開始日は保存したもの、無ければ (古い記録も) 最初にレッスンを終えた日、それも無ければ今日。済んだ量は「コースの日数 ÷ レッスンの数」を済んだレッスンごとに足した日数で、昨日までの予定より少なければ遅れ、今日の終わりまでの予定より多ければ巻き、その間は予定どおり。日数は差を 1 日単位に切り上げる。判定の色は予定どおりが成功 (緑)・巻きが情報 (青)・遅れが誤り (`verdictTone`)。表示する期間 (`viewRange`) は全体 (開始日から予定の終わりまで。今日が外れていれば今日まで広げる)・今日から 2 週 (14 日)・今日から 1 か月 (1 か月後の前の日まで。月に無い日は月末に収める)・指定 (両端を含む。2 年 = 731 日まで。超える値は読み込みでも落として全体に戻す。`rangeProblem` は空・逆順・長すぎるを分ける) で、期間の外の帯は端で切り、今日と今ここが外なら出さない。目盛り (`axisTicks`) は週の頭 (月曜) と月の境 (1 日)、字は月の境を先に残して間を空けて間引く (`labelTicks`)。目盛りが 200 本を超える長い軸では月の境だけにする。ホームの `X-Schedule` (`scheduleHeader`) は計画を保存する前は `204 計画なし`。日の差は暦の日付どうしを UTC の 0 時に置いて数えるので、時差・夏時間でずれない |
| `src/lib/journey.ts` | 旅の 8 段の学習済み。段に紐づくレッスン (本編と、段を持つ追加のコース) を 1 つでも終えたら学習済み |
| `src/screens/Home.tsx`・`src/lib/home.ts` | ホームと、その文の正本 (書き出す HTML と同じ文を使う) |
| `src/lib/fields.ts` | 5 つの分野の正本 (名前・コース・アニメーション) と、ホームの帯の計算。分野をまたぐ画面はここから引く |
| `src/content/handbook/shelves.ts`・`src/content/handbook-shelves.ts` | ハンドブックの一覧の棚 (分野ごとの棚と項目の並び) と、目録との結び付け |
| `src/screens/Plan.tsx` | 計画を組む画面。開始日 (日付の入力欄) と、選んだコースごとの目安の日数 (1〜365 日) を直すと、保存の前でも帯と巻き・遅れがその場で変わる。並べ替えたあとは押したボタンに手元を戻し、キーボードだけで続けて動かせる。チェックを切り替えても手元はそのチェックに残る。ボタンの高さは Astryx のボタンと同じトークンで、狭い画面では 44px |
| `src/screens/CourseScreen.tsx` | コースの画面。そのコースのレッスンを Network の表に並べ、次のレッスンへのボタンを出す。`key` にコースの id を付け、コースを移ると描き直す |
| `src/lib/courses.ts` | コースの紹介文・一覧の見出し (`Network`)・レッスンの無いコースの文の正本。同じ分類のハンドブックがあるコースは `COURSE_GUIDES` に見出しを置き、コースのページに「先に読むハンドブック」の一覧を出す。コースの画面と書き出す HTML (`src/prerender/pages.ts`) が同じものを使い、見出しが食い違わないようにする |
| `src/components/LessonNetwork.tsx` | Network の表 (レッスン 1 つが 1 行)。コースの画面で使う。390 幅では形の列を隠し、レッスンのリンクの押せる高さを 44px にする |
| `src/components/PlanGantt.tsx` | 計画のガントチャート。表示する期間の切り替え (Astryx の `SegmentedControl`。指定は日付の入力欄 2 つで、空・終わりが始まりより前・2 年を超えるときは軸を変えず、`aria-invalid` とそれぞれの補助の文)、日付の目盛り (狭い画面は軸の 18%、広い画面は 12% の間を空けて字を間引き、右端の字は左へ寄せる)、予定の帯 (端で切れた側は角を丸めない)・判定の色の済みの塗り・今日の線・今ここの縦の印・巻き/遅れのステータスと凡例 (字でも書く)・次のレッスンへのリンク。選んだ期間は設定 (`profile.ganttView`) にすぐ残す |
| `src/content/types.ts` | 問題データの型。問題は 7 種類 (コマンドの穴埋め・HTTP と JSON の穴埋め・並べ替え・4 択・実習・数値入力・記述と自己採点)。数値入力と記述はテスト設計のコースのためのもので、画面は `NumberQuestionView`・`FreeQuestionView` |
| `src/content/courses/<course>/*.json` | 問題データ。置けばそのコースに自動でつながる。様式は [docs/content-format.md](content-format.md) |
| `src/content/index.ts` | 問題データを読み、コースの順に並べる。レッスンと問題を id で引く。問題の本文まで含むので、ホーム・メニュー・題・パンくず・用語集・コースの画面からは読まない (復習・計画・模擬試験などの画面と一緒に読む) |
| `src/content/lesson.ts` | レッスンの画面 (`screens/LessonPage.tsx`) が読む問題データ。全部のデータではなく、そのレッスンを持つファイル (目録の `LESSON_FILE` で引く) だけを `import.meta.glob` で開いたときに読み、React の `use` で待つ。同じレッスンは同じ Promise を返す |
| `src/content/catalog.ts`・`catalog-fields.ts` | レッスンの目録 (id・題・短い題・コース・段と問題の id。実習には `lab`)。進捗の画面も目録だけで正答率・到達・まとめのカードを数え、問題の本文を読まない (`isGraded`)。ホーム (次のレッスン・分野の帯・今日の復習の数)・題・パンくずと、`lib/plan.ts`・`journey.ts`・`schedule.ts` の既定のデータはこれを使い、最初の JS に問題の本文を入れない。目録は `vite.config.ts` の `lessonCatalog` が同じ JSON (`?catalog` 付きの読み込み) から作るので、データと食い違わない (`tests/content-index.test.ts` が全部のデータと比べる) |
| `src/App.tsx` | 経路から画面を選ぶ。画面はホームも含めて `React.lazy` で開いたときに読む (上の帯と「読み込んでいます。」を先に描き、画面の描画は Suspense の読み直しとして React が手を離しながら描くので、1 つの長い仕事にならない。書き出した HTML がその画面の JS を modulepreload する) (読み込み中は「読み込んでいます。」だけを出し、見出しは画面と一緒に出す)。画面の JS を読めないとき (新しい版を出したあとの開いたままのタブなど) は、`src/lib/chunkReload.ts` が `vite:preloadError` で 1 回だけ読み直し (10 秒の中の 2 度目は読み直さない。sessionStorage に時刻を残す)、それでも読めなければ `components/ChunkErrorBoundary.tsx` が白紙にせず「読み込めませんでした」と読み直すボタンを出す (`scripts/e2e-course.mjs` の 7)。トップが最初に読む JS (script と modulepreload を gzip -9 した合計) は 300 KB 以下 (`tests/meta.test.ts` が build のあとに確かめる) |
| `scripts/check-content.mjs` | 問題データの検査 (`npm run check:content`)。必須の欄・正解と選択肢や項目の食い違い・id の重なり・旅の段・https の出典を見る。全レッスンの要点 (3 行・字数・図・出典・答えの文字列を書かない) と、穴埋めの誤答 (問題ごとに 2〜4 個・正解と同じでない) も見る。ファイルを指定しないときは、ハンドブック (`src/content/handbook/`。場所は `GANTLO_HANDBOOK_DIR` で差し替えられる) も見る (`checkHandbook`: 目録と本文のファイルの対応・必須の欄と知らない欄・規格・レッスン・用語の実在・見出しや段落や出典の重なり・どの節にも https の出典があり RFC は節まで指すこと)。CI でも走る |
| `src/lib/grade.ts` | 採点。前後の空白は無視し、大文字と小文字は区別する。HTTP のヘッダー名とメディアタイプだけは区別しない。数値入力は NFKC で全角の数字と符号も読み (U+2212 の − も負の符号)、9 桁までの整数として比べる (読めなければ採点しない)。記述は必須 (`required`) の観点を全部チェックしたら正解 |
| `src/themes/gantlo/` | 自前のテーマ。元の `gantloTheme.ts` は Gothic を受け継ぎ、色の token を [ライト, ダーク] の組にする。変えたら `npx @astryxdesign/cli@0.7.16 theme build src/themes/gantlo/gantloTheme.ts` で組み立て直し、出力 (`gantlo.css`・`gantlo.js`・`*.d.ts`) も一緒にコミットする (CLI は依存に入れない)。Gothic を上げたときも組み立て直す。ダークの値が Gothic と同じことと、組み立て直しの忘れは `tests/color-mode.test.ts` が落とす |
| `src/lib/themeColor.ts` | 上端の色 (meta `theme-color`) を今の画面の色に合わせる。最初の描画の色は `index.html` の head の小さな script が記録 (`profile.colorMode`) を読んで決める (選んだ色と違う色が一瞬出ないように。既定は html の `data-theme="dark"`)。描いたあとは Astryx の `Theme` の `mode` が決める |
| `src/lib/progress.ts` | 進捗。読み直し (`normalizeProgress`) は、この版が知らない一番外の欄を捨てずに残す (新しい版が足した欄を、古い版のタブが保存して消さないように。`__proto__`・`constructor`・`prototype` は写さない。形が違って落とした知っている欄は戻さない)。一番外の欄の並びは読んだ記録のまま。最後に学んだ日が今日より後 (時刻帯を西へ移って日付が戻った) なら同じ日とみなし、連続日数と札の数えを動かさない。学んだ日は、レッスン・復習・模擬試験を終えて連続日数を進めた日 (`xp.byDay` に日付がある日。`studiedDays`) の 1 つに決め、休みの札・週の目標・カレンダーで同じものを使う。休みの札 (`freeze`: 数・次の札までの日・使った日) は学んだ日が 7 日たまるごとに 1 個 (2 個まで。2 個のときは足さずに数え直す)。最後に学んだ日との間に学ばなかった日があれば、次に学んだとき (`addActivity`) にその日数分を使って連続を保ち、足りなければ札は使わずに 1 に戻す。札で埋められる空きのうちは `currentStreak` も切らない (`pendingFreezes`)。欄の無い古い記録は学んだ日の数から数える (`freezeState`)。日ごとに答えた問題の数 (`answered`) は `recordAnswer` が数え、模擬試験で答えなかった問題は数えない。問題ごとの続けて正解した数 (`inRow`、9 まで) も `recordAnswer` が残し、欄の無い古い記録は回数と復習の段階から推す (`inRowOf`: 間違えていなければ正解の回数・正解していなければ 0・卒業していれば 2・復習の途中は段階。段階 0 は直近が誤りとみなす)。週の目標 (`profile.weeklyGoalDays`) は 1〜7 の整数だけ残す。画面の色 (`profile.colorMode`) は `system`・`light` だけを残し、既定の `dark` と知らない値は持たない (読み込みでは今の端末の色を残す)。どの欄も optional で `v` は 1 のまま。localStorage の `gantlo.v1` に JSON で置き、サーバーには送らない。壊れた中身は初期値で読み直す。復習の予定 (`recordAnswer`): 間違えると翌日、予定日以降の正解で 3 日後・7 日後、7 日後も正解で卒業、予定日より前の正解は据え置き。日付は端末の時刻の日付 (`dayKey`) で数え、時差で 1 日ずれない。読み込み (`parseImport`) は 1 MB まで、`v` が 1 で `streak`・`xp`・`lessons`・`answers` がオブジェクトのものだけを読み、読めない理由を返す。目標と計画は、読み込んだ側に無いときだけ今の端末から引き継ぐ。計画の開始日と目安の日数も、読み直し・書き出し・読み込み・記録を消すときに写して残す (壊れた値は読むときに落として既定で補う)。模擬試験の回の記録 (終えた時刻・正答数・問題の数・時間切れか・回の id) は、本編が `exams`、テスト設計が `testExams`、アーキテクチャが `archExams` の一番外の別の欄で、どれも形の合う回だけを欄ごとに 20 回まで読む (正答数が問題の数を超える回は落とす。`normalizeExamRecords`)。回の中に試験の印を置かず欄を分けるのは、`testExams` を知らない古い版のタブが保存しても、一番外の知らない欄として残り、テスト設計の回が本編の回に混ざらないため。書き出し・読み込み (設定の画面) も同じ読み直しを通る。記録を消すと回の記録も消える |
| `src/lib/useProgress.ts` | 進捗を読み、変えるたびに保存する React のフック |
| `src/screens/LessonScreen.tsx` | レッスンを 1 問ずつ解き、最後に `201 Created` で結果を出す。答えるたびに問題ごとの正誤を、終えたら完了・最高の正答率・XP を進捗に残す。4 択の選択肢と並べ替えの項目は、開くたび・やり直すたびに混ぜる。画面の h1 は上の帯のレッスン名で (書き出す HTML の h1 と同じ)、問題文は h2 (`QuestionHeadingLevel`。模擬試験の途中の画面は問題文が h1 のまま) |
| `src/components/FillQuestionView.tsx`・`ChoiceQuestionView.tsx`・`OrderQuestionView.tsx`・`LabQuestionView.tsx`・`NumberQuestionView.tsx`・`FreeQuestionView.tsx` | 種類ごとの画面 (コマンドと HTTP・JSON の穴埋め / 4 択 / 並べ替え / 実習 / 数値入力 / 記述と自己採点)。並べ替えは上下のボタンで動かし、動かしたあとも手元 (focus) を動かした行のボタンに残す (端で押せなくなったら押せる方へ)。実習は採点せず、全部の手順に印を付けると終えられる。記述は書くまで模範解答を見せず、見たあとは書いた文を直せない |
| `src/lib/order.ts` | 並べ替えの計算。始めの並び (正しい順の間は混ぜ直し、項目が 2 つ以上なら正解と同じ並びで始めない。正しい順を除く並びは同じ割合で出る)・上下に動かす・採点 (ずれた行の数と行ごとの正誤) |
| `src/components/LessonIntro.tsx`・`src/lib/intro.ts` | レッスンの要点の画面。はじめてのレッスンは問題の前に出し (`IntroGate`、「問題を始める」)、解いている間と済みのレッスンは問題の上に畳む (`IntroFolded`、`<details>`)。見出しの文字は `lib/intro.ts` に置き、書き出す HTML (`src/prerender/intro.ts`) も同じ文字を使う。どちらを出すかは `screens/LessonScreen.tsx` が開いた時点の記録 (済みか) と復習かで 1 回だけ決め、「もう一度解く」では要点に戻さない |
| `src/components/AnswerResponse.tsx` | 答えの結果を、ステータス行・レスポンスヘッダー・本文 (解説) の形で出す。ヘッダーにも日本語の説明を添える |
| `src/components/AskAi.tsx`・`src/lib/askAi.ts` | 問題文を入れた Claude と ChatGPT を新しいタブで開くリンク。サイトからは何も送らない。答える前は正解・解説・並べ替えの正しい順を入れない |
| `src/lib/shuffle.ts` | 4 択の選択肢を、開くたび・やり直すたびに混ぜる (`fixedOrder` の問題はそのまま) |
| `src/lib/lessonRun.ts` | 正答数 (実習を除く採点した問題で数える。並べ替えも入る)・XP (正解 1 問 3、実習 10)・結果の JSON・完了画面の一覧のコード (答えの画面に出したコードと同じ。並べ替えの誤りは 409、メディアタイプの誤りは 415) |
| `scripts/e2e.mjs` | ブラウザでの通しの検査 (`npm run e2e`)。390 幅と 1280 幅で、問題データから選んだレッスン (並べ替え・4 択・穴埋めを持つものと、メディアタイプの空欄・実習を持つもの・数値入力と記述を持つもの) を解き、応答・数値入力と記述の不正解の 400 (誤答の理由・入っていなかった必須の観点)・完了・進捗・404・横のはみ出し・答える前の AI のリンク (全種類)・本文へ飛ぶリンク・390 幅の押せる範囲 (44px)・並べ替えをキーボード (Tab と Enter) だけで正解にできること・409 で違う位置の行が誤りの色になることを見る |
| `src/lib/exam.ts` | 模擬試験の計算。試験ごとの違い (区分・各区分の数・出す種類・保存のキー・記録の欄・文・要求の道) は試験の定義 `ExamSpec` に持たせ、本編 (`MAIN_EXAM`: 週 1〜4 を各 10 問、実習を除く全部の種類、記録は `exams`) とテスト設計 (`TEST_EXAM`: 初級 24 問・中級 16 問、4 択と数値入力、`gantlo.test-exam.v1`、記録は `testExams`) とアーキテクチャ (`ARCH_EXAM`: 6 区分で 40 問 (区分はレッスンの id で決める `ARCH_SECTIONS`)、`gantlo.arch-exam.v1`、記録は `archExams`) を同じ関数 (`examBankFor`・`pickExam`・`gradeExamFor` の `bySection`・`lessonsToReread`・`recordExam`・`fromSavedExam`・`loadExamRun`・`recordExpiredRun`。spec は末尾の省ける引数で、既定は本編) で動かす。本編の呼び方 (`examBank` の `week`・`gradeExam` の `byWeek`) は本編の定義の上の薄い包み。以下は本編の場合: 出題の元 (`examBank`) は本編のレッスン (id の `main-w<週>-` から週を読む) の実習を除く問題。`pickExam` は週ごとに 10 問を重ならずに選び、全体の並びと 4 択の選択肢・並べ替えの項目を混ぜる。乱数は `examRandom` が決め、URL に `?seed=<整数>` があれば種から決まる乱数 (`seededRandom`) で出題を固定する (e2e が使う。無ければ `Math.random`)。`gradeExam` は答えていない問題を不正解に数え、正答率・合否 (`PASS_MARK` 0.75 以上)・週ごとの正答率・いちばん低い週 (同じなら先の週、全部満点なら無し) を返す。途中の回は `toSavedExam` で出題 (問題の id と、混ぜた 4 択の選択肢・並べ替えの項目の並び)・答え・期限にし、`fromSavedExam` が出題の元と突き合わせて読み直す (回の id が無い・形が違う・問題データから消えた・同じ問題が 2 回・並びが合わない・答えが多すぎる中身は読まずに消して最初から)。もう記録した回 (記録の `exams` の `runId`) の保存は `loadExamRun` が捨てる。途中の回の答えは位置ごと (飛ばした位置は `null`) で、今の位置 (`index`) と見直しの印 (`marks`) も残す。`index` と `marks` の無い古い保存 (答えを前から詰めたもの) は、答えた数を今の位置として読む。答えは問題の数まで読む (全部に答えて採点の前の確かめにいる回もある)。置き場は進捗と別のキー `gantlo.exam.v2` で (前の版は `gantlo.exam.v1`。前の版の JS は位置ごとの答えを壊れた中身として消すので、新しい形は別の鍵に書く。`v1` に残る古い回は読むときに `v2` へ移して消す。`migrateExamSave`)、進捗の様式 (`gantlo.v1`)・書き出し・読み込みには入れない。`recordExam` は全部の問題を `recordAnswer` に通し (間違えた・答えなかった問題は翌日の復習)、正解 1 問 3 XP を足し、回の記録を先頭に足す (`MAX_EXAM_RECORDS` 20 回まで。読み込みでも同じ数で切る) |
| `src/lib/report.ts`・`src/components/ReportIssue.tsx` | 問題ごとの「誤りを報告」。問題の id から目録 (`content/catalog.ts`) でレッスンを引き (問題の本文は読まない)、このサイトについてと同じ `NEW_ISSUE_URL` に `?title=` (「問題の誤り: <id> (<レッスン名>)」) と `?body=` (問題の id・コースとレッスン・ページの URL・書いてほしいこと) を `encodeURIComponent` で付ける。中身は問題の id とデータだけから決め、自分の答え・記録・個人の情報は入れない (`tests/report.test.ts`)。ページの URL の頭 (`ORIGIN`) の正本は `src/lib/site.ts` |
| `src/screens/Exam.tsx` | 模擬試験の画面 (本編は `/gantlo/exam/`、テスト設計は `spec="test"` で `/gantlo/test-exam/`、アーキテクチャは `spec="arch"` で `/gantlo/arch-exam/`。題・範囲・区分の呼び方・保存のキー・要求の道は `ExamSpec` から引き、本編の文は変えない)。始める前・解いている途中・採点の前の確かめ・結果の 4 つ。問題データは、始めるときと途中の回が残っているときにだけ、その試験の範囲のコースのファイルを画面だけの `import.meta.glob` で読む (試験ごとに読んで使い回す) (始める前の案内の画面では読まない。`lib/exam.ts` は問題データを読まず、呼ぶ側が渡す)。前の問題・答えずに次へ・あとで見直す (Astryx の `Button` と `aria-pressed`。`ToggleButton` は押す操作の仕組みを丸ごと読み、画面の JS が 20 KB 増えるので使わない)・問題番号の一覧 (`ExamSlots`) で移り、最後の問題のあとは確かめの画面 (`100 Continue`) に移る (確かめにいることは保存しない。読み直すと最後に見ていた問題から)。問題は種類ごとの画面 (`isExam`) で出し、答えを送ると正誤を見せずに次へ進む。残り時間は 1 秒ごとに数え直し、0 になったら 1 回だけ採点する (最後の答えと時計が重なっても 2 回記録しない)。並べ替えの送るボタンは並べ方によらず押せるので、出してから 0.4 秒の間の答えは捨てる (2 度押しの 2 回目で次の問題を送らない)。解いている途中の回は答えるたびに `gantlo.exam.v2` に残し (`lib/examSave.ts`)、開いたときに残っていれば期限の前なら続けるかを聞き (`ResumePrompt`。期限が来たら時間切れとして採点する)、過ぎていれば時間切れとして採点する (`recordExpiredRun`)。案内から新しく始めるときも、期限を過ぎた回を先に採点する。記録は回の id (`runId`) で 1 回だけ (`recordExam` がもう記録した id を足さない)。走っている画面は、残っている回が自分の回のときだけ残し直し (別のタブが採点して消した回を戻さない)、終えたときに別のタブがその回を記録していれば記録しない。終えた・時間が切れた・やめたときは、残っているのが自分の回なら消す |
| `scripts/e2e-exam.mjs` | `scripts/e2e.mjs` から呼ぶ、模擬試験の通しの検査 (B-027)。模擬試験は `?seed=` 付きで開き (種は `E2E_EXAM_SEED`、既定 1。ログに出す)、出題で結果が変わらないようにする。390 幅と 1280 幅で、40 問が各週 10 問ずつで実習と重なりが無いこと、解いている間は正誤の枠と AI のリンクが出ないこと、30 問正解で `201`・合格・週ごとの正答率・読み直すレッスン (リンクで開く)・記録と復習と XP、不正解の行に正しい答えと解説が出ること、並べ替えを出した直後の送るを受け付けないこと (2 度押しの止め)、途中でやめると記録しないこと、途中で読み直すと `206` の続きの画面が出て、続きから解くと読み直す前に出ていた問題から同じ回を解けること・やめて最初からは記録せずに 1 問目から始めること・やめる・終えると途中の回が消えること、続きの案内を出したまま期限が来る・期限を過ぎてから案内で新しく始めると時間切れとして 1 回だけ記録すること、2 つのタブで同じ回を解いても記録は 1 回で採点した回の保存が戻らないこと (PC の幅)、時計を 60 分進めると `408` と `X-Unanswered`、390 幅で 44px 以上であることを見る |
| `scripts/e2e-test-exam.mjs` | `scripts/e2e.mjs` から呼ぶ、テスト設計の模擬試験の通しの検査 (#84)。共通の動きは `e2e-exam.mjs` に任せ、390 幅と 1280 幅で、メニューの選ばれた印・初級 24 問と中級 16 問・4 択と数値入力だけで重なりが無いこと・数値入力で整数でない答えを `422` で止めること・正誤の枠と AI のリンクを出さないこと・30 問正解で `201`・合格・区分ごとの正答率 (`20 / 24`・`10 / 16`)・いちばん低い中級の読み直すレッスン・記録がテスト設計の欄 `testExams` に残り本編の `exams` に書かないこと・途中の回のキーが本編と別であること・これまでの回が本編の画面に出ないこと・横にはみ出さないことを見る |
| `scripts/e2e-arch-exam.mjs` | `scripts/e2e.mjs` から呼ぶ、アーキテクチャの模擬試験の通しの検査 (#109)。390 幅と 1280 幅で、メニューの選ばれた印・6 区分の問題の数が決まったとおりで重なりが無いこと・正誤の枠と AI のリンクを出さないこと・30 問正解で `201`・合格・区分ごとの正答率・読み直すレッスン・記録が `archExams` だけに残ること・横にはみ出さないことを見る。出題と採点の計算は `tests/arch-exam.test.ts` |
| `src/screens/Review.tsx` | 復習の画面。始めたときの今日の問題を、レッスンの画面 (`LessonScreen` の `review`) で 1 問ずつ解く。復習ではレッスンの完了を付けず、XP と連続日数だけを進め、閉じると復習の画面へ戻る。答えは `POST /me/reviews/answers/N`、終えたときの本文は `reviewed`・`correct`・`xp` で、完了のステータス行 `POST /me/reviews` とそろえる (`lessonRun.ts` の `answerRequest`・`reviewResultBody`) |
| `src/screens/Settings.tsx`・`src/lib/download.ts` | 設定の画面。クラネイ (kcna-dojo) の設定と同じく、Astryx の `Card` 4 つ (学習の目標・カレンダーに学ぶ予定を入れる・画面の色・記録) に分け、結果 (`StatusLine`) は操作したカードの中に出す (入れ物の `aria-live` は最初から置く)。学習の目標は 1 日の目標 (10・20・30・50 XP) と週の目標 (`SegmentedControl` の「なし・1〜7」の 1 列。既定は なし)。狭い画面はカードの余白を詰め (padding 2)、学習の目標の切り替えの項目の左右の余白と週の目標の項目の間を無くす (320 幅でも「なし」「20 XP」が切れない)。カレンダーは説明と「予定を作る」で、押すと時刻の入力欄へ移り、.ics の書き出しの欄 (時刻の入力欄と曜日のチェック。選んだ値は記録に残さない。.ics を作る処理は押したときに読む) が開く。記録の書き出し (画面の中で Blob を作って a[download] を押す)、読み込み (file input。記録のカードの中の `Banner` (warning) で確かめてから置き換える)、記録を消す (画面の中の確認の dialog を挟む。`confirm()` は使わない。目標と計画と画面の色は残す。模擬試験の途中の回 `gantlo.exam.v2` とテスト設計の `gantlo.test-exam.v1` とアーキテクチャの `gantlo.arch-exam.v1` も消す。`clearAllExamRuns`)。カードの順・週の目標の「なし」で外れること・「予定を作る」で欄が開くこと・結果がそのカードの中だけに出ること・1 MB を超えるファイルは中身を読まずに断ることを `tests/settings.test.ts` (jsdom) で確かめる |
| `scripts/e2e-lessons.mjs` | e2e の検査が共に使う、問題データの読み方・解くレッスンの選び方・種類ごとの答え方・期待の正答数と XP の数え方。検査は本物の問題データの中身 (何問目が何の種類か・XP の合計) を決め打ちせず、ここでデータから探して数える。単体のテストは `tests/fixtures/sample-lesson.ts` の見本のレッスンを使う |
| `scripts/e2e-review-settings.mjs` | `scripts/e2e.mjs` から呼ぶ、復習と設定の画面の通しの検査。時計を止め、UTC と手元の日付が違う時差 (390 幅は東京、1280 幅はロサンゼルス) で、今日の復習を解くと 0 問になること・設定の見出し (サイト名の小見出しと h1) とカードの見出しの順・目標 10 XP の結果が学習の目標のカードに出て進捗に出ること・書き出した JSON を読み込むと記録が戻ること・壊れたファイル (422) と 1 MB を超えるファイル (413) を読まず、結果を記録のカードに出すこと・記録を消す前に確かめること・記録を消すと模擬試験の途中の回 (`gantlo.exam.v2`・前の版の `v1`・テスト設計の `gantlo.test-exam.v1`。`tests/settings.test.ts` も jsdom で同じことを見る) も消えること・390 幅でボタンが 44px 以上であることを見る |
| `scripts/e2e-home-plan.mjs` | `scripts/e2e.mjs` から呼ぶ、ホームと計画の画面の通しの検査。空の状態から次のレッスンを終えて戻ると、分野の帯の済んだ数と次のレッスンが進むこと (390・1280 幅)、390 幅でキーボードだけで並べ替えて保存できボタンが 44px 以上であること、1280 幅で計画の帯・済みの塗り・今ここ・次のレッスンへのリンクが出てレッスンが開くことを見る |
| `scripts/e2e-schedule.mjs` | `scripts/e2e.mjs` から呼ぶ、予定・巻き/遅れ・目盛り・表示する期間の検査。Playwright の clock で今日を決め、問題データから選んだコースの計画を置いて、390・1280 幅で次を見る。計画を保存する前の進捗が `204 計画なし`。予定の帯・今日の線 (3 日目の中ほど)・遅れの `408`。目安の日数を変えるとその場で帯と判定 (予定どおり・2 日巻き) が変わり、範囲外の値 (0・400・2.5・-3) は `aria-invalid` と「1〜365 の整数」で知らせる。遅れ・予定どおり・巻きの塗りとコードの色が誤り・成功・情報の token の色で、凡例に字がある。目盛りの字が重ならず軸からはみ出さない。2 週・1 か月・指定で軸・目盛り・帯 (端で切れる) が変わり、選んだ期間が残って読み直しても同じ。保存すると開始日と日数が残り、既定と同じ日数は残らない。開始日を変えると帯が動く。進捗の `X-Schedule`。390 幅の入力欄・切り替え・ボタンが 44px 以上、コントラスト 4.5:1 以上。`E2E_SHOT_DIR` を付けると画面の写しを置く |
| `scripts/e2e-course.mjs` | `scripts/e2e.mjs` から呼ぶ、コースの画面の検査 (B-024)。390 幅と 1280 幅で、全コースの `/gantlo/course/<id>/` が HTTP の 200 で見出しが題と同じ、レッスンがデータの順に並び空の記録で `202`、1 つ済ませると「200 完了」・「次」・`206`・次のレッスンのボタンが出てレッスンが開くこと、表の行のリンクでも開くこと、全部済めば `200`、ホームの分野の行に全コースへのリンクが 1 つずつあり、押すとそのコースが開くこと、390 幅でボタンと表のリンクが 44px 以上であること、JS で描いた画面にもパンくずが出ること (コースと、題の最も長いレッスン。横にはみ出さず、ホームのリンクで戻れる) を見る。`E2E_SHOT_DIR` を付けると途中のコースの画面の写しを置く |
| `scripts/e2e-intro.mjs` | `scripts/e2e.mjs` から呼ぶ、要点と誤答の説明の検査。390 幅と 1280 幅で、はじめてのレッスンは要点 (分かるようになること・説明・図・試すコマンド・出典) が 1 問目の前に出て「問題を始める」で始まり、始めたあとは畳まれて開けること、済みのレッスンは要点を飛ばすこと、復習では出さないこと、よくある誤答を入れるとその説明が解説と一緒に出て、登録の無い誤りでは出ないこと、横にはみ出さないことを見る。ほかの e2e は、レッスンを開いたら `e2e-lessons.mjs` の `startLesson` で始める |
| `scripts/e2e-narrow.mjs` | `scripts/e2e.mjs` から呼ぶ、390 幅の崩れの検査 (B-025)。390 幅と 1280 幅で、問題データでいちばん長い出典を持つ問題に答え、出典 (`X-Source`) の外部リンクの箱と印の右端が応答の枠の内にあること、用語集で札 (出てくるレッスンと出典) がいちばん多い語を開き、どの札も説明の箱と画面の右端の内に収まることを見る |
| `scripts/e2e-contrast.mjs` | `scripts/e2e.mjs` から呼ぶ、テーマと文字のコントラストの検査。390 幅と 1280 幅で、ホーム・計画・復習 (予定なしと今日の分あり)・レッスンの問題と応答 (400 / 200 / 409)・数値入力 (問題・422・誤答の 400)・記述 (問題・模範解答と観点・欠けた観点の 400)・完了 (201)・404・進捗・コース・用語集 (全角で探したあとも)・設定と記録を消す確かめの dialog・設定のカードの中の結果と読み込みの確かめ (`Banner`)・このサイトについてを開き、テーマが Gothic (地の token が `#101314`) であることと、文字を持つ見える要素 (本文・補助の文字・ボタン・リンク・ステータスのコード・入力欄) の文字の色と実際の地の色 (根から要素まで地を塗り重ね、opacity の祖先は字と地の両方を奥の地に重ねる) のコントラスト比が WCAG の相対輝度で 4.5:1 以上であることを見る。空の入力欄は placeholder を、390 幅ではスマホのメニューを開いた状態も測る。大きな文字の 3:1 の例外は使わず、押せないボタンは数えない。測り方は合成のページ (opacity 0.5 の群で約 3.98:1) で確かめる。画面の色の切り替え (既定はダーク・選ぶとすぐ変わって読み直しても残る・JS が動く前から選んだ色・端末に合わせると OS の設定の変化に付いていく) と、ライトの主な画面 (ダークより絞る) の 4.5:1 も見る |
| `src/styles.css` | Astryx の部品で作れない所 (ステータス行・帯・ヘッダーの行) と、狭い画面 (768px 未満) の共通の決まりだけ。狭い画面ではボタン・入力欄の高さのトークン (`--size-element-*`) と 4 択・手順の行・入力欄の消すボタン・文の中に並ぶリンク (箱に `tap-links` を付ける) を 44px にそろえ、ページごとには大きさを書かない。色はテーマのトークンだけを使う。括弧の崩れはブラウザも build も黙って読むので、`tests/styles.test.ts` が postcss で読んで見つける |
| `src/lib/habits.ts` | 休みの札 (`freezeText`) と週の目標 (`weeklyTargetText`。週の頭は月曜 `weekStart`) の見せ方。ホームと進捗が使う |
| `src/lib/calendar.ts` | 進捗のカレンダー (`studyCalendar`: 今週を含む 26 週 × 7 日。数えるのは学んだ日 (終えた日) に答えた数だけで、答えただけで終えていない日は 0。濃さの段は 0・1〜5・6〜15・16〜30・31 問以上で、数の記録が無い古い学んだ日は 1 段目) と、この先 14 日の復習 (`reviewForecast`。問題データにある問題だけ) |
| `src/lib/mastery.ts` | 問題ごとの到達 (`masteryOf`: まだ・直近で誤り・1 回正解・2 回続けて正解) と、コースごとの数 (`courseMastery`。実習は数えない) |
| `src/lib/summaryCard.ts`・`src/components/SummaryCard.tsx` | 学習のまとめのカード。数 (`summaryOf`: 学んだ期間・学んだ日・解いた問題の数 (答えたことのある問題の数。答えた回数ではない)・連続日数・コースごとの到達) を、テーマのトークンと書体 (描く前に `document.fonts.load` で読む) で 1080×1350 の canvas に描き (`drawSummary`)、PNG を保存する。`navigator.canShare({ files })` が真の端末だけ「共有するカードを作る」を出し、作った画像を「共有する」を押したその場で files だけで渡す (文・URL・題は付けない。描くのを待ってから share を呼ぶと、押した操作から時間がたって断られうるため)。共有の画面を閉じた (AbortError) とき以外の失敗は画面に出す。名前・答えの中身など個人を特定する情報は入れない。部品は進捗の画面に直に入れる (後から読む形にすると、rolldown が共有の部品を切り直し、どのページも最初に読む JS の本数が増えるため。ボタンも Astryx の Button でなく自前の .btn) |
| `src/lib/ics.ts` | 学ぶ予定の .ics (RFC 5545)。時刻と曜日から `VEVENT` (`UID`・`DTSTAMP`・`DTSTART;TZID=<端末の時刻帯>`・`DURATION:PT15M`・`RRULE` は毎日なら `FREQ=DAILY`、曜日を選べば `FREQ=WEEKLY;BYDAY=`・`VALARM`) を作る。最初の予定は BYDAY に合う最初の日。`TZID` に対応する `VTIMEZONE` は、Intl で読んだその時刻帯のずれの切り替わり (今の 1 年前から 10 年分を日ごとに見て、分の単位まで二分で詰める) から `STANDARD`/`DAYLIGHT` と `RDATE` で作る (RRULE で規則を推さず、切り替わりを 1 つずつ並べる。Node の全時刻帯で、去年から 5 年先までのずれを Intl と突き合わせるテストがある)。行は CRLF で、75 octet ごとに折り返し (UTF-8 の 1 文字の途中では切らない)、TEXT の `\ ; ,` と改行を escape する。中身はサイトの URL と短い文だけ (`tests/ics.test.ts`) |
| `scripts/e2e-habits.mjs` | `scripts/e2e.mjs` から呼ぶ、学び続ける仕組みの検査。390 幅 (東京) と 1280 幅 (ロサンゼルス) で時計を止め、休みの札 (1 日休んでも連続が切れず、復習を終えると札を使って 1 増え、使った日が出る)、週の目標 (「なし・1〜7」が 1 列で 390 幅でも 8 つとも幅 40px・高さ 44px 以上・390 幅と 320 幅で 1 日と週の切り替えの字が切れない (字と箱の幅を小数で比べる)・選ぶと 200 が学習の目標のカードに出て記録に残る・なし で外れる・進捗の `今週 n / 3 日`)、.ics (「予定を作る」を押すまで欄を出さない・CRLF・75 octet・端末の時刻帯の TZID・BYDAY・記録を含まない・曜日が空なら 422 をカレンダーのカードに出す)、進捗 (182 のマス・title と見えない文字・14 日の復習・到達)、まとめのカード (1080×1350 の PNG。共有に対応した端末では files だけを渡す)、390 幅の 44px を見る |
| `src/screens/ProgressScreen.tsx`・`src/lib/stats.ts` | 進捗の画面と、その計算。正答率は問題ごとの記録 (`answers`) の正解と不正解の回数を、問題データにある問題だけ足して出す (採点しない実習は入らない)。7 日の XP は今日を含む 7 日を端末の時刻の日付で数える。コースごとに済んだレッスンの数・レッスンの数・正答率を出し、レッスンの無いコースは「準備中」。分野ごとの正答率は `lessonAccuracy` (レッスン 1 つずつに `accuracy` を当てる) と `weakest` (未回答と満点を除いた最も低い分野) |
| `src/content/glossary.json`・`src/content/glossary.ts` | 用語集の語 (`id`・`term`・`aliases`・11 の規格なら `standard`・`description`・`sources`・`lessons`)。様式と、問題を足したとき (問題の PR が入ったあと) に「出てくるレッスン」へのリンクを足す手順は [docs/content-format.md](content-format.md) |
| `src/lib/glossary.ts` | 用語集の検索と検査。探す語と語の名前・別名・説明を NFKC でそろえ (全角英数・半角カナ)、大文字小文字・ひらがなとカタカナ・中黒の違いを無くして比べ、名前に当たる語を先に出す。ハイフン・「/」・「.」は英数字に挟まれたときだけ消し (`HTTP/2` と `http2`、`Content-Type` と `contenttype`)、語の頭のハイフン (`-I`) は残す。名前は空白を抜いた形でも比べる (`TLS 1.3` を `TLS1.3` で、`OAuth 2.0` を `OAuth2` で引ける)。出典の URL に空白・`"`・`<`・`>` が無いことも見る。`validateGlossary` は id の形と重なり、名前と別名の重なり (そろえた形で比べる)、https の出典、RFC が節まで指すこと、レッスンが実在すること、11 の規格がそろうことを見る (`tests/glossary.test.ts`) |
| `src/content/handbook/`・`src/content/handbook.ts`・`src/content/handbook-all.ts`・`src/lib/handbook.ts` | ハンドブックのデータと型。目録 `topics.json` (項目の `id`・扱う規格 `standard`・`title`・`summary`・関係する `lessons`・本文に出てくる用語集の `terms`) は題・メニュー・パンくず・リンクのためにすぐ読み、項目の本文 `sections/<id>.json` は画面を開いたときに読む (`loadSections`。最初の JS に入れない)。書き出しは `handbook-all.ts` で全部の本文を読む。様式は [docs/content-format.md](content-format.md)、検査は `npm run check:content` |
| `src/screens/Handbook.tsx` | ハンドブックの画面。一覧と項目。節は `#s<番号>` を持ち、目次から飛べる。広い画面 (1280px 以上) の項目には、右端にセクションガイド (`src/components/SectionRail.tsx`。クラネイと同じ部品) を出す: 節と「関係するレッスンと用語」の印を縦に並べて名前を常に出し、今いる節 (画面の上から 4 割の線を越えた最後の節。最後までスクロールしたら最後) を強調し、次の印までの線を読み進めた分だけ塗る。印を押すとその節へ送る (履歴は足さない)。図・表は桁をそろえるため折り返さず、枠の中で横に送る。試すコマンドと出力の例は折り返す `<pre>` (Astryx の CodeBlock は、この画面で使うとテーマの処理が入口の JS に引き上げられて予算を超えるので使わない)、出典は新しいタブで開く。関係するレッスンと用語集の語へのリンクを置き、用語集とレッスンの書き出す HTML にも逆向きのリンクを書く |
| `src/content/animations.ts`・`src/content/animations/`・`src/lib/animation.ts`・`src/components/AnimationStage.tsx`・`src/screens/AnimationScreen.tsx` | アニメーション。目録 (題・要約・つながり先) だけをすぐ読み、中身は開いたときに読む。段の図は 360 × 270 の枠に置く部品 (箱・字・線・動く包み) の並びで、同じ章の同じ id の部品は次の段の場所まで CSS の transition で滑る。包みは SVG の `animateMotion`。書き出す HTML には全部の説明と、章ごとの止まった図を入れる。一覧に出す章の題は、組み立てのときに `vite.config.ts` の `?chapters` が中身から取り出す (`src/content/animation-chapters.ts`)。書き方は [docs/content-format.md](content-format.md) |
| `src/content/handbook/figures/`・`src/lib/figures.ts`・`src/lib/figureText.ts`・`src/content/handbook-figures.ts` | ハンドブックの図。データ (項目ごとの JSON。書き方は [docs/content-format.md](content-format.md)) から `figureHtml` が図の HTML を作り、画面 (`dangerouslySetInnerHTML`) と書き出し (`prerender/pages.ts`) が同じものを使う。データの字は必ず escape する。表・流れ・層は HTML + CSS、やり取り・つながり・範囲・予定・棒は幅 360 の viewBox の SVG (字は 13、最大 480px。PC で字が本文より大きくなりすぎないため)。書き出し (node) では字の幅を測れないので、`figureText.ts` の見積もりで折り返す。色は token だけで、箱の枠と線は `--color-text-secondary` (`--color-border` は地との差が 3:1 に足りない)。図のデータは項目を開いたときに節と同時に読み、入口の JS には入れない |
| `src/lib/figureCheck.ts`・`scripts/ts-loader.mjs`・`scripts/e2e-figures.mjs` | 図の検査。`figureCheck.ts` は欄・数・行き先を見たあと `figures.ts` の配置を走らせ、字のはみ出しと重なりを見る (`check-content.mjs` が `ts-loader.mjs` で型を消して読む)。`e2e-figures.mjs` はブラウザで、全項目の図と上限の見本の字の大きさ・はみ出し・重なりを見る (`e2e-handbook.mjs` から呼ぶ) |
| `src/components/TermTip.tsx` | ハンドブックの本文の語 (`a.hb-term[data-term]`) の短い意味の吹き出し (`TermTipArea`)。クラネイ (kcna-dojo) の同じ部品を移した (コマンドの分岐は外した)。意味は用語集の `description` で、新しく読むものは無い。吹き出しは 1 ページに 1 つだけ置き、イベントは本文を囲む要素でまとめて受ける (語ごとに部品を付けない)。カーソル (150ms 待つ)・キーボードのフォーカスで出し、マウスのクリックは今までどおり用語集の `#term-<id>` へ。タッチは 1 回目のタップで出して移らず (読み上げにも知らせる)、出た吹き出しか同じ語の 2 回目のタップで移る。WCAG 1.4.13: Esc で消せる・カーソルを吹き出しへ移せる・離れるまで消えない。外を押す・幅が変わると消える。語の下に置き、下に入らなければ上 (上に留まる帯 `.mobile-bar` の下まで)、左右は本文の幅に収める。地は `--color-background-popover`、字は `--color-text-primary`。ハンドブックの画面の chunk に入り、入口の JS には入らない。書き出す HTML は今までどおりのリンクのまま |
| `src/lib/termLinks.ts` | ハンドブックの本文の用語集の語を、用語集のその語 (`/gantlo/glossary/#term-<id>`) へのリンクにする当て方。クラネイと同じで (英数字の語の境目に / と : を足した)、長い名前から試し、1 ページの中で各語の最初の 1 回だけをリンクにし (項目の `noTermLinks` の語は、同じ書き方で別の意味に使うのでリンクにしない。項目 1 つ分の当て方は `topicTermLinker` にまとめ、画面と書き出しが同じものを呼ぶ。画面の側は `scripts/e2e-handbook.mjs` が見る)、英数字の語は語の一部に、カタカナと漢字の語は複合語の一部に当てない。画面 (`screens/Handbook.tsx`) と書き出す HTML (`prerender/pages.ts` の `handbookTopicBody`) が同じものを使う |
| `scripts/e2e-handbook.mjs` | `scripts/e2e.mjs` から呼ぶ、ハンドブックの通しの検査 (B-028)。390 幅と 1280 幅で、メニューから一覧が開き (PC は選ばれた印)、5 つの分野で全項目のリンクが出ること・分野の切り替えと探す欄が働くこと、項目の節の数がデータと同じでどの節にも出典の外部リンクがあること、用語集の語へのリンクで # が残り語が画面の上半分に見え、その語が選ばれること (PC は右の枠に説明、スマホは行が開く)、戻って進んでもその位置へ送ること、節の # 付きの URL (`#s<番号>`) を直に開くとその節が見えること、知らない項目が 404 であること、横にはみ出さないことを見る。本文の語の吹き出し (`TermTip.tsx`) も見る: 出すまで描かない・カーソルで出て読み上げに結ぶ・吹き出しへ移しても消えない・Esc で消える・Tab で出る・Tab と Shift+Tab で移った語と吹き出しが上の帯に隠れない・押すと (吹き出しを押しても) 用語集のその語へ・全項目の全語の吹き出しが画面に収まり隠れない・上に出すと帯にかかる語は帯にかけずに出し、本文を送っても帯が吹き出しより上に重なる・タッチは 1 回目で出て (読み上げる箱に意味が入る) 外で消え、吹き出しか 2 回目のタップで移る |
| `src/screens/Glossary.tsx` | 用語集の画面。語ごとに `#term-<id>` を持つ。出てくるレッスンは目録 (`content/catalog.ts`) で引き、問題データを読まない。一覧の行は名前と別名だけで、説明は選んだ 1 語だけを描く (PC は右の枠、スマホは開いた行)。画面とデータ (`glossary.json`) は、ほかの画面と同じく `src/App.tsx` の `React.lazy` で開いたときに読み、最初の JS に入れない (書き出した HTML には全部の語がある)。出典は新しいタブで開き、出てくるレッスンとハンドブックはサイトの中で開く。リンクは「・」で区切らず、折り返して並ぶ札にする (スマホで 44px) |
| `scripts/e2e-progress-glossary.mjs` | `scripts/e2e.mjs` から呼ぶ、進捗の画面と用語集の通しの検査。390 幅と 1280 幅で、空の記録と記録を入れたときの正答率・7 日の XP・コースの済み・旅の段・ステータス、用語集の一覧の全部の語・11 の規格の順・語を選ぶと出る説明と出典 (https)・PC の右の枠と選ばれた印・スマホの開閉・分類の札で絞れること、全角 (ＨＴＴＰ) と半角カナ (ﾘｿｰｽ) で探せること、当たらないと `204`、レッスンへのリンクで開くこと、placeholder が欄に収まること、390 幅で探す欄・消すボタン・リンクが 44px 以上であることを見る。分野ごとの正答率は、本編を開くと答えたレッスンの行に正答率と「読み直す」が出て、コースのレッスンが全部並び、開閉と 390 幅のリンクが 44px 以上であることを見る |
| `src/screens/Try.tsx`・`src/lib/tryApi.ts` | 試す画面と、その決まりごと。画面の説明のステータス (`TRY_ABOUT`) と記録の置き場所の名前 (`STORAGE_KEY`) は status.ts・progress.ts の正本から読む (読まないと、rolldown が共有のチャンクを切り直して progress.ts と status.ts を入口の JS へ移し、入口が 5 KB 重くなってレッスンのページの LCP が落ちた。入口の JS は gzip で 172 KB 以下を `tests/meta.test.ts` が見る)。画面は Astryx の `CodeBlock`・`Button` を使わず、自前の箱 (`CodeView`) と `.btn` にする (使うと rolldown がそれらを共有の小さなチャンクに切り出し、ほかのページが最初に読む JS の本数が増えるため)。用語集は `tryApi.ts` を読まず、「試す」を付ける語の名前だけ (`TRY_TERMS`) を持つ (`PRESETS` と同じ鍵であることを `tests/try.test.ts` が比べる)。送り先は `ENDPOINTS` の一覧だけで、任意の URL は送らない (知らない道・その道に無いメソッドは組み立てで止める)。`/status/` のコードは `STATUS_CODES` だけ (1xx は応答が終わらず、3xx は fetch が転送先を追うので入れない)。`buildRequest` はどの要求も `credentials: 'omit'`・`referrerPolicy: 'no-referrer'`・`cache: 'no-store'`・`mode: 'cors'` にし、safelist に無いヘッダー・JSON の本文・GET/HEAD/POST 以外のメソッドを preflight と見る。読めた応答ヘッダーは `readableHeaders` で safelist と公開に分け、本文は JSON を整えて 8 KB で切る。`explainFailure` はオフライン (`navigator.onLine`)・時間切れ (10 秒の `AbortController`)・それ以外を分け、api.github.com に `X-Gantlo-Try` を付けたときは preflight の `Access-Control-Allow-Headers` に無いことを書く。用語集の語の id から始めの選びを決める `PRESETS` (`Object.hasOwn` で引き、`__proto__` などでは既定にする)。画面は `React.lazy` で開いたときに読む |
| `scripts/e2e-try.mjs` | `scripts/e2e.mjs` から呼ぶ、試す画面の検査。外のサービスには頼らず、httpbin.org と api.github.com への要求を `page.route` で差し替える。390 幅と 1280 幅で、外へ送ることの断り・開いただけでは送らない・418 と I'm a teapot・読めるヘッダー (safelist と公開。`server` は出ない)・相手の Cookie を置いても Cookie・Authorization・Referer を送らない・押した 1 回だけ・PUT と `X-Gantlo-Try` の本文・読めない応答 (Playwright の fulfill は CORS の許しを足すので、JS から同じ TypeError になる、つながらない失敗で作る) のステータス 0 と説明・オフライン・用語集の「試す」から 404 を選んで開く・44px を見る |
| `src/screens/About.tsx`・`src/lib/about.ts` | このサイトについての画面。文の正本は `about.ts` で、画面と書き出す HTML の本文 (`src/prerender/pages.ts` の `aboutBody`) が同じ文を使う。検索に載せる |
| `src/lib/breadcrumbs.ts`・`src/components/Breadcrumbs.tsx` | パンくず (ホーム › コース › レッスン、ホーム › 画面) の正本と、画面の上の帯。書き出す HTML の本文と JSON-LD の `BreadcrumbList` も同じ並びを使う。ホームと知らない道には出さない。長い題は文のように折り返す |
| `src/components/AppSideNav.tsx` | 左のメニュー。PC の SideNav とスマホの MobileNav で同じ項目 (学ぶ・調べる・記録の 3 組) を使い、「このサイトについて」と「GitHub のリポジトリ」(`SiteItems`) は下端に留める |
| `src/components/NavToggle.tsx`・`src/lib/navHidden.ts` | 左のメニューを隠す・出すボタンと、隠したかどうかの保存。隠している間は `App.tsx` が AppShell に `sideNav` を渡さない (PC の幅のときだけ。渡さないとスマホの引き出しも出なくなる)。通しの検査は `scripts/e2e-nav.mjs` |
| `src/components/MobileBar.tsx`・`src/components/RepoLink.tsx` | 上の帯と、その右端の GitHub のボタン (`RepoLink`。GitHub の印は `GitHubMark`)。768px 以上ではメニューのボタンとサイト名を隠し、GitHub のボタンだけ残す |
| `tests/e2e-unsorted.test.ts` | e2e で並べ替えを正しくない答えで送るときの並び (`scripts/e2e-lessons.mjs` の `unsortedTarget`) が、2〜6 項目のどの始めの並びからでも正しい順と違い `409` になり、3 項目以上では正しい位置の行も残ることを、並びをすべて試して見る |
| `scripts/e2e-about.mjs` | `scripts/e2e.mjs` から呼ぶ、メニューの下端の 2 つ・上の帯の GitHub のボタン・このサイトについての検査。390 幅と 1280 幅で、ホーム・計画・レッスン・用語集・404・このサイトについての画面ごとに、2 つが一覧の最後の項目より下で画面の下端から 120px 以内にあること、上の帯の右端 (24px 以内) に新しいタブで開く GitHub のボタンがあること、メニューから about が開き 200 と題とボタンが出て選ばれた印になること、メニューが 3 組の 10 個と下端の 2 つだけであること、390 幅で 44px 以上であること、390x500 (メニューがスクロールする高さ) で Tab で進んだ手元の行が下端の 2 つの下に隠れないことを見る |
| `scripts/readme-images.mjs` | README の画像を撮る (`npm run readme:images`)。帯の画像と、URL を共有したときのサイト共通のカードの画像 (`public/og.png`、1200×630。ホーム・記録の画面・404 の head の `og:image` と `twitter:image` が指す。ほかのページは build がページごとに撮る。`scripts/og-images.mjs`) は、組み立てたサイトから Gothic のトークンと字体を読んで描く。iOS のホーム画面の画像 (`public/apple-touch-icon.png`、180×180。全ページの head の `apple-touch-icon` が指す) は `favicon.svg` の図柄を不透明の地に描く。画面は見本の進捗を入れて 390 幅 (と PC のホームを 1280 幅) で撮る。番号は `README_IMAGES_PORT` (既定 4331、`--strictPort`) |
| `src/lib/pageMeta.ts` | 画面の題の正本。サイトの中で移ったときの `document.title` と、書き出す HTML の `<title>` が同じ関数を使う。`<title>` は 35 字まで (検索の結果で切られない長さ)。長いレッスンの題はレッスンの `shortTitle` をタブと `<title>`・`og:title` に使い、見出し (h1) は題のまま |
| `src/prerender/pages.ts` | 書き出すページの一覧 (ホーム・メニューの画面・全コース・全レッスン) と、ページごとの題・説明・本文。コースのページは画面と同じ見出し (題と `Network`) の下にレッスンへのリンクを画面と同じ順に書く。画面と同じデータ (経路・コース・レッスン・用語集) から作る。用語集のページは全部の語・説明・出典を本文に書く (検索に載せる)。リンクの href も文字と同じく escape する。レッスンの見出しは題で、本文は紹介 (問題の数と種類・旅の段・週)、要点 (`src/prerender/intro.ts`。画面と同じ見出しで `section#intro` に包む。誤答の説明は書かない)、答える前に見えるもの (問題文・空欄を伏せたコード・4 択の選択肢・並べる項目・実習の手順・記述の仕様・数値入力と記述のコード) と前後のレッスンまで (答え・解説・出典・実習で観察できることは書かない。選択肢と項目はデータの順が正しい順や正解の位置を漏らすので、文字の順に並べる。並べ替えで文字の順がたまたま正しい順と同じなら、1 つずらす)。コースのページはレッスンごとに問題の種類と最初の問題文を、模擬試験のページ (本編とテスト設計) は形式 (問題の数・時間・合格の線・種類) と区分ごとの範囲を、試験の定義 (`ExamSpec`) から書く (`examBody`)。テスト設計の模擬試験も本編と同じく索引に載せる。索引に載せる全ページで、本文は空白を除いて 400 字以上 (tests/meta.test.ts)。ホーム以外の本文の頭にパンくずを書く。構造化データ (JSON-LD) は、ホームが `WebSite`、ほかが `BreadcrumbList` で、コースは `Course` (提供者・レッスンの一覧)、レッスンは `LearningResource` (属するコース)、用語集は `DefinedTermSet` (語ごとに `DefinedTerm`。本文の `#term-<id>` を指す)。一人ひとりの記録の画面 (計画・復習・進捗・設定) は noindex にして sitemap から外す。画面の JS には入らない 用語集の語には出てくるレッスンへのリンクを、レッスンのページには出てくる用語 (用語集の `#term-<id>`) へのリンクを書き、両向きにつなぐ (壊れたリンクが無いことと両向きを `tests/meta.test.ts` が見る)。ハンドブックは一覧 (項目の要約と節の見出し) と項目 (節・コマンド・出力の例・出典) を書き、一覧は `CollectionPage`、項目は `TechArticle` (出典を `citation`)。用語集の語とレッスンのページには、関係するハンドブックの項目へのリンクを書く |
| `src/prerender/html.ts` | `dist/index.html` を型にして、title・description・canonical・og (`og:image`・`og:image:alt`・`twitter:image` も) と `#root` の中身をページのものに置き換える。置き換える場所が型に無ければ止める。`sitemap.xml` も作る (検索に載せるページだけ。lastmod は付けない)。ページの JSON-LD を head の 1 つの `script` に入れる (`< > &` は `\u003c` などにして、データの文字で script が閉じないようにする。404.html には入れない) |
| `src/prerender/og.ts` | ページごとの共有の画像。検索に載るページのうちホームを除くもの (`hasOwnOgImage`) は、`og:image`・`twitter:image` を `<ページの URL>og.png` に、`og:image:alt` を「gantlo: <題> (<種類>)」にする。ホーム・記録の画面・404 はサイト共通の `public/og.png` のまま。カードの中身 (`ogCard`) は `<title>` からサイト名を外した題 (長いレッスンは短い題)・ページの種類・`GET /<道>` と `200 OK`・URL |
| `scripts/og-images.mjs` | `npm run build` の最後の段 (prerender のあと)。組み立てた dist を Playwright の Chromium で開き (ポートは開かず `page.route` で dist のファイルを返す。外へは取りに行かない)、サイトと同じ Gothic のトークンと書体 (Fustat・JetBrains Mono・Manufacturing Consent) で `dist/<道>/og.png` (1200×630) を撮る。日本語はサイトの書体に無いので、build のためだけに Noto Sans JP (devDependency の `@fontsource-variable/noto-sans-jp`。dist には入れない) を読ませる。カードの書体の並びはテーマの書体のすぐ後ろに Noto Sans JP を置き、端末の書体 (sans-serif など) を並べない。撮る前に、3 書体と (日本語があれば) Noto Sans JP が読めていること、描いた書体を Chromium (CDP の `CSS.getPlatformFontsForNode`) に聞いて端末の書体を 1 つも使っていないこと、題の字を 1 つずつ canvas に描いて .notdef (豆腐) と同じ絵でないこと、横にはみ出さないことを確かめ、だめなら build を止める。63 枚で合計約 2.2 MB (1 枚 25〜50 KB)、手元で約 12 秒。CI (`.github/workflows/deploy.yml`) は build の前に `playwright install --with-deps chromium` を入れ、build のあとに日本語の書体を見せない設定 (`scripts/og-fonts-no-ja.conf`、DejaVu だけ) でもう一度撮る |
| `src/lib/share.ts`・`src/components/ShareButtons.tsx` | 結果の共有。文 (`lessonShare`・`examShare`) は点数とページの URL だけで、XP・連続日数・答えは入れない。Web Share API が無い端末の X の投稿の URL (`xPostUrl`) は、文と URL を別の引数 (`text`・`url`) に `URLSearchParams` で入れる (`tests/share.test.ts`) |
| `scripts/e2e-share.mjs` | `scripts/e2e.mjs` から呼ぶ、共有の画像と共有のボタンの検査。レッスン・用語集の head の画像がそのページの og.png で 1200×630 の PNG が配られること、進捗とホームはサイト共通の画像、レッスン完了の X の投稿とリンクのコピー (クリップボードの中身)・44px、`navigator.share` を差し替えた端末で文と URL だけを渡すこと、模擬試験の結果 (時間切れ) の共有を見る |
| `scripts/prerender.mjs` | `npm run build` の最後から 2 つめの段。vite で `src/prerender/` を読み (ポートは開かず、依存の事前の束ねもしない)、`dist/<道>/index.html`・`404.html` (noindex)・`sitemap.xml` を書く。ページごとに、その画面の JS (レッスンならそのレッスンの問題データも) の `<link rel="modulepreload">` を head に入れる (`src/prerender/preload.ts` が vite の manifest で引く。index.js を動かしてから取りに行く直列を無くす)。manifest は読んだら消す |
| `scripts/purge-atomic-css.ts` | `vite.config.ts` の plugin。Astryx の `astryx.css` (全部の部品の原子クラスを持つ) を読む段 (`transform`) で、src から取り込む Astryx の JS とその中の相対の取り込みのどこにも出てこない StyleX の原子クラス (`x` + 英小文字・数字 5〜11 字) を含むセレクターを落とす (出力 326KB → 209KB)。出力の名前の hash を決める前に削るので、中身が変われば名前も変わる (組み立てたあとに書き換えると、名前が同じまま中身が変わり、配った直後に古い CSS が使われる)。原子クラスでないクラス (`astryx-*`・自前のクラス) とクラスの無い決まりは消さない (`tests/purge-css.test.ts`) |
| `src/fonts.css`・`public/fonts/` | 書体。テーマの `fonts.css` は CSS の中で Google Fonts を `@import` し、HTML → CSS → 書体の CSS → 書体の直列になって描画を止めるので (2026-11-23 の Lighthouse で 808ms)、Google Fonts が返す woff2 と `@font-face` (書体・太さ・`unicode-range`) をそのまま写して自前で配る。どれも `font-display: swap`。最初の画面で使う 3 つ (Fustat・JetBrains Mono・Manufacturing Consent の latin) は `index.html` で preload する。ライセンスは `public/fonts/*-OFL.txt` (SIL OFL 1.1)。外の書体の置き場を見ないこと・4 書体がそろうこと・preload の先があることは `tests/fonts.test.ts` が見る |
| `public/robots.txt` | sitemap の場所。検索エンジンが読むのはドメインの直下 (`maco165.github.io` のリポジトリ) の robots.txt だけなので、そちらにも同じ行を置く |
| `tests/meta.test.ts` | 検索に届く形の検査。ページごとの title・description・canonical が重ならないこと、canonical が # の無い URL であること、見出しが JS なしの HTML にあること、題と問題文が escape されること、記録の画面だけが noindex で、sitemap が検索に載せる全ページを持つこと。`<title>` が 35 字以内で og:title と同じこと、apple-touch-icon、JSON-LD が JSON として読めて url が canonical と合い、`BreadcrumbList` が本文の見えるパンくずと同じ並びであること。後半は build のあとの `dist` を見る (CI は build のあとに `npm test`) |

## 開発のコマンド

```bash
npm ci
npm run dev     # 手元で開く
npm test        # vitest
npm run check:content  # 問題データの検査
npm run build   # dist に書き出す (ページごとの HTML と sitemap.xml、共有の画像まで。画像を撮るので Playwright の Chromium が要る)
npm run e2e     # 書き出してから、Playwright の Chromium で通しの操作を確かめる
npm run readme:images  # README の画像 (docs/images/) と共有用の画像 (public/og.png)・apple-touch-icon を撮り直す
```

`npm run e2e` は Chromium を使います。手元に無ければ先に `npx playwright install chromium` を打ちます。

`main` にマージすると、GitHub Actions が GitHub Pages に配ります (`.github/workflows/deploy.yml`)。
