# 問題データの様式

問題は JSON で書き、`src/content/courses/<コース>/<ファイル>.json` に置きます。置けば読み込み (`src/content/index.ts`) に自動でつながります。型の正本は `src/content/types.ts`、検査は `scripts/check-content.mjs` です。

書いたら次を走らせ、`OK` だけが出ることを確かめます。

```bash
npm run check:content                      # 全部
node scripts/check-content.mjs <ファイル>   # 1 つだけ
```

`NG <ファイル> <id>: <理由>` の行が出たら、その id の問題を直します。CI も同じ検査を走らせます。見本は `tests/fixtures/check-content-sample.json` です (5 種類の問題を 1 問ずつ持つ、検査とテストのための見本。本物の問題データとは別のファイル)。数値入力 (`number`) と記述 (`free`) の見本は `tests/fixtures/check-content-sample-number-free.json` です。

## 置き場所とファイル

| コース | フォルダ | ファイル名 |
|---|---|---|
| 本編 | `courses/main/` | `week<N>.json` (`week1.json` から `week4.json`)。第 N 週の段のレッスンだけを置く |
| Spring Boot の流れ | `courses/spring/` | 自由 (英小文字と `-`) |
| 技術の歴史 | `courses/tech-history/` | 同上 |
| 管理の歴史 | `courses/mgmt-history/` | 同上 |
| セキュリティ | `courses/security/` | 同上 |
| テスト設計 初級 | `courses/test-basics/` | 同上 |
| テスト設計 中級 | `courses/test-techniques/` | 同上 |
| テスト設計 応用 | `courses/test-practice/` | 同上 |
| アーキテクチャ | `courses/architecture/` | 同上。ファイルの頭の番号は、コースの中の並びを決める。レッスンの `id` の `architecture-` の後ろ (`history-`・`system-`・`software-`・`dev-`・`data-`・`ai-`) で、模擬試験の区分が決まる (`src/lib/exam.ts` の `ARCH_SECTIONS`) |

コースの id の正本は `src/lib/route.ts` の `COURSES` です。レッスンはコースの順、ファイル名の順、ファイルの中の順に並びます。

ファイルの中身は `{ "lessons": [レッスン, ...] }` です。

## レッスン

| 欄 | 必須 | 意味 |
|---|---|---|
| `id` | 必須 | 英小文字・数字・`-`。サイト全体で重ねない。本編の `week<N>.json` では `main-w<N>-` で始める (`main-w<N>-l<番号>`)。ほかは `<コース>-l<番号>` を勧める |
| `title` | 必須 | 題。画面とページの見出し (h1) に出る |
| `shortTitle` | 題が 26 字を超えるときは必須 | タブと検索の結果に出す短い題 (`<title>` と `og:title`)。「題 \| gantlo」を 35 字に収めるため、26 字までで、`title` より短くする |
| `course` | 必須 | コースの id。置いたフォルダと同じにする |
| `stage` | 本編は必須 | リクエストの旅の段 (`src/content/stages.ts` の id: `uri` `dns` `tcp` `tls` `http` `oauth` `mime` `rest`)。ほかのコースは任意。本編の `week<N>.json` では、`stages.ts` の `week` が N の段にする |
| `intro` | 必須 | 問題の前に読む要点 (下の「要点」)。全レッスンが持つ |
| `questions` | 必須 | 問題の配列 (1 問以上) |

## 要点 (`intro`)

レッスンを開くと、1 問目の前にこの要点が出ます (済みのレッスンと解いている間は畳み、復習と模擬試験では出しません)。そのレッスンの問題を解くのに要る事実だけを、短く書きます。

| 欄 | 必須 | 意味 |
|---|---|---|
| `goals` | 必須 | このレッスンで分かるようになること。ちょうど 3 行で、動詞で終える (最後の字が う段: 「〜できる」「〜を読む」「〜を見分ける」) |
| `body` | 必須 | 短い説明の段落の配列。合わせて 200〜400 字 (空白を除いて数える)。1 文は 40 字以内を目安にする (検査は 60 字を超えると NG) |
| `figure` | どちらか一方 | 図 `{ "kind", "caption", "items" }`。`kind` は `flow` (上から下へ矢印でつなぐ箱) か `table` (名前と意味の 2 列)。`items` は `{ "label", "note"? }` を 2〜8 個 (`table` は `note` が必須)。`caption` に出典の節を添える |
| `figureOmitted` | どちらか一方 | 図が要らないレッスンだけ、`figure` の代わりに理由を書く |
| `tryIt` | 任意 | 手元で試すコマンド `{ "command", "expect" }` を 1〜2 個。`expect` は期待する出力の要点。宛先は自分の手元か、公開の見本として使ってよい `example.com`・`httpbin.org` だけ (下の注意)。書く前に実際に打って確かめる |
| `sources` | 必須 | 出典の URL の配列。1 つ以上で、すべて `https://`。RFC は節まで指す (節が無いと NG) |

書くときの決まり:

- **問題の答えを要点に書かない**。考え方を教え、答えの文字列は書かない。同じレッスンの穴埋めの正解 (別解も) が要点のどこか (`goals`・`body`・図・`tryIt` のコマンドと出力) に出ると NG (英数字の答えは語として出たときだけ数える。ヘッダー名とメディアタイプは大文字と小文字を区別せずに見る)。並べ替えの正しい順をそのまま `flow` の図に描かない、4 択の問いにそのまま答える文を書かない、は検査では見切れないので、書いた人とは別の人が見る
- 書いた事実は出典の本文で確かめる。確かめられなかったことは書かない。問題の答えと解説と食い違わないようにする
- 試すコマンドの宛先の `httpbin.org` は、要求をそのまま返す公開の見本で、応答に送り手の IP アドレス (`origin`) も入る。要点の `expect` は、`httpbin.org` や `example.com` の作りが変わると外れうるので、出力の細かい値より形 (どの欄が出るか) を書く
- セキュリティのコースは、`body` に「試すのは自分で用意したラボの中だけにしてください。」と「他人のシステムへの無断の診断は、不正アクセス禁止法などに触れます。」を入れ (tests/security.test.ts が見る)、`tryIt` は自分の手元の中だけにする

```json
"intro": {
  "goals": ["要求と応答の形を見分けられる", "ヘッダーが何を伝えるかを読む", "curl で要求と応答を手元で見る"],
  "body": ["HTTP のやり取りは、クライアントが送る要求と、サーバーが返す応答の組です。", "…"],
  "figure": {
    "kind": "flow",
    "caption": "1 つのやり取りの流れ (RFC 9110 6)",
    "items": [{ "label": "要求", "note": "メソッド・対象・ヘッダー・本文" }, { "label": "応答", "note": "ステータス・ヘッダー・本文" }]
  },
  "tryIt": [{ "command": "curl -v https://example.com/ -o /dev/null", "expect": "> の行に送った要求、< の行に返ってきた応答が出ます。" }],
  "sources": ["https://www.rfc-editor.org/rfc/rfc9110#section-6", "https://curl.se/docs/manpage.html"]
}
```

## 問題 (7 種類で共通の欄)

| 欄 | 必須 | 意味 |
|---|---|---|
| `id` | 必須 | `<レッスンの id>-q<番号>`。レッスンの id と `-` で始める。サイト全体で重ねない |
| `kind` | 必須 | `command` `http` `order` `choice` `lab` `number` `free` のどれか |
| `prompt` | 必須 | 問題文 |
| (正解) | 必須 | 種類ごとに欄が違う (下の表) |
| `explanation` | 必須 | 解説。なぜその答えか、出典のどこに書いてあるか |
| `sources` | 必須 | 出典の URL の配列。1 つ以上で、すべて `https://`。RFC は `https://www.rfc-editor.org/rfc/rfc9110#section-15.3.2` のように節まで指す |

| 種類 | 正解の欄 |
|---|---|
| `command` `http` | `blanks` (空欄ごとの正解) |
| `order` | `answer` (項目の id を正しい順に並べた配列) |
| `choice` | `answer` (正解の選択肢の id) |
| `lab` | `expected` (手元で観察できること) |
| `number` | `answer` (整数) |
| `free` | `modelAnswer` (模範解答) と `checklist` (観点) |

## 種類ごとの欄と例

下の例は、見本 (`tests/fixtures/check-content-sample.json`。`number` と `free` は `tests/fixtures/check-content-sample-number-free.json`) の問題を短くしたものです。id (`main-w1-l1-q1`〜`q5`) は見本の中の id で、`src/content/courses/main/week1.json` の同じ id の問題とは中身が違います。

### command: コマンドの穴埋め

curl・dig・openssl のコマンドの 1 か所を埋めます。

| 欄 | 必須 | 意味 |
|---|---|---|
| `tool` | 必須 | `curl` `dig` `openssl` |
| `code` | 必須 | コマンド。空欄は `{{blank}}` で、ちょうど 1 つ |
| `blanks` | 必須 | 空欄 1 つぶんの正解を入れた配列 (要素は 1 つ) |
| `output` | 任意 | 正解のあとに見せる実行結果の例 |

```json
{
  "id": "main-w1-l1-q1",
  "kind": "command",
  "tool": "curl",
  "prompt": "ステータス行とヘッダーだけを見たい。HEAD で送るオプションを埋めてください。",
  "code": "curl {{blank}} https://example.com/",
  "blanks": [{ "answers": ["-I", "--head"] }],
  "explanation": "-I は HEAD で送り、ヘッダーだけを出します。",
  "sources": ["https://curl.se/docs/manpage.html"]
}
```

### http: HTTP と JSON の穴埋め

リクエストやレスポンス、JSON の数行のうち 1〜2 か所を埋めます。

| 欄 | 必須 | 意味 |
|---|---|---|
| `format` | 必須 | `http` (HTTP のやり取り) か `json` |
| `code` | 必須 | 数行の本文。`{{blank}}` は 1〜2 つ |
| `blanks` | 必須 | 空欄ごとの正解。`code` の `{{blank}}` と同じ数・同じ順 |

```json
{
  "id": "main-w1-l1-q2",
  "kind": "http",
  "format": "http",
  "prompt": "本文が JSON であることを伝えるレスポンスです。空欄を埋めてください。",
  "code": "HTTP/1.1 200 OK\n{{blank}}: {{blank}}\n\n{\"ok\": true}",
  "blanks": [
    { "answers": ["Content-Type"], "match": "header-name" },
    { "answers": ["application/json"], "match": "media-type" }
  ],
  "explanation": "本文の形式は Content-Type で伝えます。",
  "sources": ["https://www.rfc-editor.org/rfc/rfc9110#section-8.3"]
}
```

### 空欄 (`blanks` の要素)

| 欄 | 必須 | 意味 |
|---|---|---|
| `answers` | 必須 | 正解の配列。先頭が模範解答、残りは別解。どれか 1 つに一致すれば正解 |
| `match` | 任意 | 採点の仕方。省略すると `text` |
| `wrong` | 下の決まり | よくある誤答 `{ "answer", "why" }` の配列。`why` はなぜ違うかの 1〜2 文。答えが `answer` に当たれば (`match` と同じ比べ方で)、答えたあとに解説の前に出す |

穴埋め (`command`・`http`) の問題は、よくある誤答を空欄を合わせて 2〜4 個持ちます (空欄が 2 つなら空欄ごとに 1〜2 個)。実際に取り違えやすいもの (似たオプション・似たヘッダー・隣の概念) を選び、`why` の事実も出典で確かめます。誤答は正解・別解と同じにしない (`header-name` と `media-type` の空欄は、大文字と小文字の違いだけでは誤答にならない)。4 択の `why` と同じ考え方です。

```json
"blanks": [
  {
    "answers": ["-I", "--head"],
    "wrong": [
      { "answer": "-i", "why": "-i は応答のヘッダーを本文の前に足して出すオプションで、メソッドは GET のままです。本文も出ます。" },
      { "answer": "-v", "why": "-v は送った要求と受け取った応答を詳しく出すオプションです。メソッドは変わらず、本文も受け取ります。" }
    ]
  }
]
```

| `match` | 採点 |
|---|---|
| `text` | 前後の空白を無視し、間の空白の並びを 1 つにして比べる。大文字と小文字は区別する |
| `header-name` | `text` に加え、大文字と小文字を区別しない (HTTP のヘッダー名。認証の方式の名前 (RFC 9110 11.1) のように、規格が大文字と小文字を区別しないとする語にも使う) |
| `media-type` | `text` に加え、type/subtype・引数の名前・charset の値の大文字と小文字を区別しない。引数の値の引用符 (`"utf-8"`) は外して比べる。`;` の前後の空白は揃える |

### order: 並べ替え

| 欄 | 必須 | 意味 |
|---|---|---|
| `items` | 必須 | 項目 `{ "id", "text" }` の配列 (2 つ以上、id は重ねない)。並びは自由 (出すときに混ぜる) |
| `answer` | 必須 | `items` の id を正しい順に並べた配列。どの id もちょうど 1 回ずつ使う |

```json
{
  "id": "main-w1-l1-q3",
  "kind": "order",
  "prompt": "https:// の URL を開くとき、起きる順に並べてください。",
  "items": [
    { "id": "dns", "text": "名前を引く" },
    { "id": "tcp", "text": "TCP で接続する" },
    { "id": "tls", "text": "TLS のハンドシェイク" }
  ],
  "answer": ["dns", "tcp", "tls"],
  "explanation": "名前が分からないと接続できず、TLS は TCP の上で始まります。",
  "sources": ["https://www.rfc-editor.org/rfc/rfc8446"]
}
```

### choice: 4 択

| 欄 | 必須 | 意味 |
|---|---|---|
| `choices` | 必須 | 選択肢 `{ "id", "text", "why"? }` の配列 (ちょうど 4 つ、id は重ねない)。`why` は違う選択肢の「なぜ違うか」 |
| `answer` | 必須 | 正解の選択肢の id |
| `code` | 任意 | 問題文の下に出す `{ "format", "text" }` (出力を読んで答える問題など) |
| `fixedOrder` | 任意 | `true` なら選択肢を混ぜない (位置に意味があるとき) |

```json
{
  "id": "main-w1-l1-q4",
  "kind": "choice",
  "prompt": "新しい資源を作り終えたことを伝えるステータスコードはどれですか。",
  "choices": [
    { "id": "a", "text": "201 Created" },
    { "id": "b", "text": "200 OK", "why": "新しい資源ができたことまでは伝わりません。" },
    { "id": "c", "text": "202 Accepted", "why": "処理はまだ終わっていません。" },
    { "id": "d", "text": "204 No Content", "why": "返す本文が無いことを表します。" }
  ],
  "answer": "a",
  "explanation": "201 は新しい資源が作られたことを表します。",
  "sources": ["https://www.rfc-editor.org/rfc/rfc9110#section-15.3.2"]
}
```

### lab: 実習

手元で打って観察します。採点はせず、`expected` を見せます。

| 欄 | 必須 | 意味 |
|---|---|---|
| `steps` | 必須 | 手順 `{ "text", "command"? }` の配列 (1 つ以上) |
| `expected` | 必須 | 観察できること |

```json
{
  "id": "main-w1-l1-q5",
  "kind": "lab",
  "prompt": "curl -v で要求と応答を見てください。",
  "steps": [{ "text": "端末で次を打つ", "command": "curl -v https://example.com/ -o /dev/null" }],
  "expected": "> の行に送った要求が、< の行に返ってきた応答が出ます。",
  "explanation": "-v は送ったヘッダーと受け取ったヘッダーを分けて出します。",
  "sources": ["https://curl.se/docs/manpage.html"]
}
```

`command` は 1 行でも複数行でも書けます。複数行 (プログラムを作る手順など) は、手順の下の「手順 N のプログラム」の枠に、改行と字下げを保ち、コピーのボタンを付けて出します (`src/components/LabQuestionView.tsx`)。取り寄せの大きい手順は、量と、動かさない場合にどうするかを `prompt` に書きます。

セキュリティのコースの実習は、自分で用意した環境の中だけで試すことを `prompt` か `steps` に書きます。

### number: 数値入力

整数を 1 つ答えます (テストケースの数・境界値など)。入力が正解と同じ整数なら正解です。

| 欄 | 必須 | 意味 |
|---|---|---|
| `answer` | 必須 | 正解の整数 (絶対値は 999999999 まで。画面は 9 桁まで読む) |
| `wrong` | 必須 | よくある誤答 `{ "answer", "why" }` を 2〜4 個。`answer` は整数で、正解と同じにせず、重ねない。`why` は「なぜ違うか」を 2 文まで |
| `unit` | 任意 | 入力欄の後ろに出す単位 (`個`・`件` など) |
| `code` | 任意 | 問題文の下に出す `{ "format", "text" }` (決定表・状態遷移表・仕様の表など) |

```json
{
  "id": "spring-l99-q1",
  "kind": "number",
  "prompt": "年齢の入力欄は 18 以上 65 以下を受け付けます。2 値の境界値分析で、必要なテスト値はいくつですか。",
  "answer": 4,
  "unit": "個",
  "wrong": [
    { "answer": 2, "why": "受け付ける範囲の端 (18 と 65) だけを数えています。隣の無効のパーティションの端 (17 と 66) も境界値です。" },
    { "answer": 8, "why": "3 値の境界値分析の数です。" }
  ],
  "explanation": "境界値は各パーティションの最小値と最大値で、17・18・65・66 の 4 個です。",
  "sources": ["https://www.jstqb.jp/syllabus"]
}
```

### free: 記述と自己採点

仕様を読んで観点やケースを書き、模範解答と観点のチェックリストで自分で採点します。`required` の観点を全部チェックしたら正解として記録し、外れたら復習に回ります。

| 欄 | 必須 | 意味 |
|---|---|---|
| `spec` | 必須 | 読む仕様 |
| `modelAnswer` | 必須 | 模範解答。書いたあとに見せる |
| `checklist` | 必須 | 観点 `{ "id", "text", "required"? }` を 2〜8 個。id は重ねない。`required: true` の観点が 1 つ以上要る |
| `code` | 任意 | 仕様の下に出す `{ "format", "text" }` (画面の項目の表など) |

```json
{
  "id": "spring-l99-q2",
  "kind": "free",
  "prompt": "次のログイン画面の仕様を読んで、システムテストで確かめる観点を挙げてください。",
  "spec": "メールアドレスとパスワードでログインする。パスワードを 5 回続けて間違えると、30 分のあいだログインできない。",
  "modelAnswer": "正しい組でログインできること。誤りが 4 回まではログインを試せること。5 回目の誤りで締め出されること。…",
  "checklist": [
    { "id": "ok", "text": "正しい組でログインできる", "required": true },
    { "id": "lock", "text": "5 回目の誤りで締め出される (4 回目では締め出されない)", "required": true },
    { "id": "reset", "text": "途中で成功したときの、誤りの数の扱いを確かめる" }
  ],
  "explanation": "回数と時間の境界が、観点の中心です。",
  "sources": ["https://www.jstqb.jp/syllabus"]
}
```

## ハンドブック (src/content/handbook/)

ハンドブックは、目録 `topics.json` の `{ "topics": [項目, ...] }` と、項目ごとの本文 `sections/<id>.json` の `{ "sections": [節, ...] }` に分けて書きます。目録はメニューや題に使うのですぐ読み、本文は画面を開いたときに読みます。型の正本は `src/lib/handbook.ts`、検査は `npm run check:content` (ファイルを指定しないとき) です。並びはファイルの中の順のままです。

| 項目の欄 | 必須 | 意味 |
|---|---|---|
| `id` | 必須 | 英小文字・数字・`-`。重ねない。道 `/gantlo/handbook/<id>/` と本文のファイル名になる |
| `standard` | どちらか一方 | 扱う規格。用語集の 11 の規格の語の `id` |
| `course` | どちらか一方 | 規格の無い題材 (テスト設計など) が扱うコースの `id` (`src/lib/route.ts` の `COURSES`)。`standard` と両方は書かない |
| `group` | 任意 | 一覧の分類をコースと別にするときに書く。今は `language` (プログラミング言語)・`computer` (コンピューターの仕組み)・`browser` (ブラウザの仕組み)。書かなければ `standard` か `course` から決まる |
| `title` | 必須 | 題。`<title>` (「題 \| gantlo」) を 35 字に収める長さ |
| `summary` | 必須 | 一覧と検索の説明に使う短い要約 |
| `lessons` | 必須 | 関係するレッスンの id の配列 (問題データに実在するもの)。レッスンの書き出す HTML (JS なしで読むページ) にも、この項目へのリンクが出る |
| `terms` | 必須 | 本文に出てくる用語集の語の id の配列 (1 つ以上)。用語集の書き出す HTML のその語にも、この項目へのリンクが出る。本文の段落の中の用語集の語は、その語へのリンクに自動でなる (`src/lib/termLinks.ts`)。リンクになる語は全部ここに入れる (用語集から項目へ戻れるように。`tests/meta.test.ts` が見る) |
| `noTermLinks` | 任意 | 本文でリンクにしない用語集の語の id の配列。同じ書き方で別の意味に使う語 (Spring の項目の Java の「メソッド」と、用語集の HTTP の「メソッド」など) に使う。`terms` と重ねない |

| 節の欄 | 必須 | 意味 |
|---|---|---|
| `heading` | 必須 | 節の見出し |
| `text` | 必須 | 段落の配列 (1 つ以上)。出典の文を長く写さず、自分の言葉で書く |
| `code` | 任意 | 試すコマンド `{ "language", "text" }`。`language` を `text` にすると図・表として出し、折り返さずに枠の中で横に送る (等幅で 60 桁まで)。`js` にすると「ブラウザのコンソールで試す」の見出しで出す (example.com を開いた開発者ツールのコンソールに貼って動くものを書き、出力は本物のブラウザで取る)。コマンドは手元でそのまま試せるもの。外へ送るなら、送り先は example.com や httpbin.org など試しに使うための公開のサーバーにする (取り寄せるだけのもの: Spring の雛形の start.spring.io、docker の公式のイメージ、Maven の部品)。攻撃の例 (SQL インジェクション・XSS・IDOR など) は公開のサーバーや他人のシステムに向けず、手元の端末の中だけで完結させる |
| `output` | 任意 | `code` を実際に走らせた出力の例。個人の IP アドレスなどの手元の値は省くか書き換える |
| `note` | 任意 | 出力の読み方の添え書き (省いた行・試す日で変わる値など) |
| `sources` | 必須 | この節の出典 `{ "label", "url" }` の配列 (1 つ以上、すべて `https://`)。RFC は節まで指す |

検査は、目録と本文のファイルが 1 対 1 で対応すること、上の必須の欄と知らない欄 (`topics.json` の最上位を含む)、`standard`・`lessons`・`terms` が実在すること、見出し・段落・出典の URL・`terms`・`lessons` が重ならないこと、どの節にも https の出典があり、URL に空白・`"`・`<`・`>` が無く、RFC は節まで指すことを見ます。本文が出典に合っているかは、書いた人とは別の人が出典と照らして確かめます。

### ハンドブックの図 (src/content/handbook/figures/)

節に図を足すときは、`src/content/handbook/figures/<項目id>.json` に `{ "figures": [図, ...] }` を書きます (図の無い項目はファイルを作りません)。図は節の段落の後、コマンドの前に、ファイルの中の順で出ます。画面と書き出す HTML は `src/lib/figures.ts` が作る同じ HTML を使います。**場所 (座標) は書きません。** 並びから自動で決まります。

書く順: ① 節の本文と出典を読む → ② 下の表から種類を選ぶ → ③ 例を写して中身を替える → ④ `npm run check:content` → ⑤ `npm run dev` で 390 幅の画面を目で見る。図に描くのは、その節の本文と出典にあることだけです。`code` の `language` が `text` の図を移したときは、節の `code` を消します。

| 見せたいこと | 種類 (`kind`) | 数の上限 |
|---|---|---|
| 並べて比べる・対応・組み合わせ | `table` | 12 行 × 5 列 (字の長い表は 3 列まで) |
| 手順・時間の順・くり返し・年表 | `flow` | 8 段・戻り 3 本 |
| 誰が誰に送るか | `seq` | 登場者 4・やり取り 8・注記 2 |
| つながり・木・状態遷移 | `graph` | 箱 9・6 行 × 4 列・線 20 (ラベル付きは 9) |
| 数の範囲と値・欄の並び | `range` | 目盛り 16・段 4・区間 5・点 9 / 縦の欄 6 / 横の帯 4 × 欄 8 |
| 重なり・入れ子・階段 | `layers` | 6 層・入れ子 2 重 (1 つの中に 5 個) |
| 予定・時間の帯 | `gantt` | 6 行 × 26 マス (棒に字を入れるなら 15 マスくらい)・凡例 10 |
| 量の大小 | `bars` | 8 本 |

どの図にも書く欄:

| 欄 | 必須 | 意味 |
|---|---|---|
| `section` | 必須 | 節の番号 (1 始まり)。1 つの節に 2 枚も可 |
| `kind` | 必須 | 上の 8 種類のどれか |
| `title` | 必須 | 図の題。「何の図か」より「何が言えるか」(例:「合計額は、5 席から先で頭打ちになる」)。17 字くらいまでなら 1 行 |
| `caption` | 必須 | 図の下の 1〜2 文。図のどこを見て、何を読み取るか |
| `alt` | 必須 | 図を見ずに分かる文章の説明 (読み上げに使う)。`title`・`caption` と同じにしない |
| `thumb` | 任意 | `true` の図を、一覧のカードの小さな絵にする (1 項目に 1 枚。無ければ 1 枚目)。横に広い図が見やすい |
| `panels` | 任意 | 見出し付きの小図を縦に 2〜3 枚並べる。`"panels": [{ "heading": "…", …種類ごとの欄… }]`。このとき種類ごとの欄は小図の中だけに書く |

**強調 (`tone`)**: 箱・線・セル・棒・点に付けられます。`accent` (主役。1 枚に 1〜2 個)・`ok` (うまくいく)・`warn` (失敗・断る)・`muted` (補足)。色のほかに太さと破線でも区別されますが、意味 (「失敗」など) は字でも書きます。何でもない物には付けません。

**字の決まり**: 短い名詞で書きます。長い字は自動で折り返し、切りたい所があれば `\n` を入れます。目安は、`seq` の登場者が 4 人なら 1 行 5 字、`graph` の箱が 3 列なら 1 行 6 字です。収まらないと `check:content` が理由を出します。

#### table (表)

左の列は行の見出しになります。`head` の左上だけは空 (`""`) にできます。セルは文字列か `{ "text", "tone" }` です。空欄にしたいセルは `""` と書きます (行の見出しは空にできません)。

```json
{ "section": 4, "kind": "table", "title": "段階的モデルと進展的モデルの 3 回", "caption": "1 行目が分かれ目です。", "alt": "2 つのモデルを、初めと 1〜3 回目で比べた表。",
  "head": ["", "段階的", "進展的"],
  "rows": [
    ["初めに", { "text": "全部決める", "tone": "accent" }, { "text": "一部だけ決める", "tone": "accent" }],
    ["1 回目", "検索を作る", "検索と予約を粗く作る"]
  ] }
```

#### flow (流れ)

| 欄 | 意味 |
|---|---|
| `steps[]` | 上から下へ並ぶ段。`label` (必須)・`note` (添え書き)・`tone`・`tag` (左に出す年など)・`next` (次の段への矢印のラベル)・`both: true` (次の段と行き来する矢印) |
| `loop` | 最後の段から最初の段へ戻る輪。値はラベル (14 字まで) |
| `back[]` | 途中の戻り。`from` (後の段の番号。1 始まり)・`to` (前の段の番号)・`label` (10 字まで) |

```json
{ "section": 7, "kind": "flow", "title": "近づけ続ける輪", "caption": "違いが無くなるまで回り続けます。", "alt": "望む状態を書き、今の状態と見比べ、違えば近づける。これをくり返す。",
  "steps": [
    { "label": "望む状態を書く", "next": "見比べる" },
    { "label": "今の状態を見る", "tone": "accent", "next": "違えば" },
    { "label": "近づける", "note": "足りない分だけ作る" }
  ],
  "loop": "くり返す" }
```

並べて比べる 2 つの流れは `panels`、年表は段に `tag` を付けます。

#### seq (やり取り)

`actors[]` は `id`・`label`・`tone`。`messages[]` は上から順に、やり取り (`from`・`to`・`label`、応答なら `dashed: true`、`tone`) か、途中の注記 (`note`、かける相手の `over`。省くと全員)。番号 (①②…) は自動で付きます。`from` と `to` が同じなら、自分の中の処理になります。

```json
{ "section": 2, "kind": "seq", "title": "紹介をたどる", "caption": "何度も聞くのはフルリゾルバです。", "alt": "端末がフルリゾルバに聞き、フルリゾルバがルートに聞いて、答えを端末に返す。",
  "actors": [{ "id": "c", "label": "端末" }, { "id": "r", "label": "フル\nリゾルバ", "tone": "accent" }, { "id": "a", "label": "権威の側" }],
  "messages": [
    { "from": "c", "to": "r", "label": "example.com は?" },
    { "note": "ここからはフルリゾルバの仕事", "over": ["r", "a"] },
    { "from": "r", "to": "a", "label": "ルートに聞く" },
    { "from": "a", "to": "r", "label": "com を紹介", "dashed": true }
  ] }
```

#### graph (つながり)

箱の場所だけ、`row` (上から 1、2…) と `col` (左から 1、2…。木の親を子の真ん中に置くときは 1.5 のような 0.5 きざみ) で書きます。線は `from`・`to` のほかに、`label`・`tone`・`thick: true` (太線)・`dashed: true` (破線)・`arrow` (`"none"` 矢じり無し、`"both"` 両方)。`from` と `to` が同じなら自分へ戻る線、`a → b` と `b → a` の 2 本を書くと行き来の 2 本になります。線が箱に当たるときは自動で曲がります。

```json
{ "section": 6, "kind": "graph", "title": "つながらない間は、すぐ失敗させる", "caption": "半開で試し、だめなら開へ戻ります。", "alt": "閉で失敗が続くと開へ、時間がたつと半開へ移る。半開で成功すれば閉へ、失敗すれば開へ戻る。",
  "nodes": [
    { "id": "closed", "label": "閉", "note": "ふつうに呼ぶ", "row": 1, "col": 1, "tone": "ok" },
    { "id": "open", "label": "開", "note": "すぐ失敗させる", "row": 1, "col": 2, "tone": "warn" },
    { "id": "half", "label": "半開", "note": "少しだけ試す", "row": 2, "col": 1.5 }
  ],
  "edges": [
    { "from": "closed", "to": "open", "label": "失敗が続く" },
    { "from": "open", "to": "half", "label": "時間がたつ" },
    { "from": "half", "to": "open", "label": "失敗" },
    { "from": "half", "to": "closed", "label": "成功" }
  ] }
```

「ラベルを置く所がありません」と出たら、ラベルを短くするか、箱の `row`・`col` を離します。

#### range (範囲・欄の並び)

次の 3 つの書き方のどれか 1 つを使います。

**`axis` + `tracks`: 目盛りの上に区間と点を置く。** `axis` は目盛りの値の配列 (数か文字列)。ふつうは 1 つの値が同じ幅の 1 マス (大きさを無視して端の値だけ並べられる)、`"linear": true` なら数の大きさのとおりの間隔になります。`tracks[]` は段で、`label`・`bands[]` (区間。`from`・`to`・`label`・`tone`。`from` か `to` を省くと、その側は端が無い形)・`points[]` (点。`at`・`label`・`tone`)。`from`・`to`・`at` は `axis` にある値で書きます (`linear` なら間の数も可)。区間の幅は、ふつうの目盛りでは両端のマスを含みます。点の `muted` と `warn` は白抜きになります。

```json
{ "section": 2, "kind": "range", "title": "席の数を 3 つに分ける", "caption": "● が試す値です。", "alt": "0 以下・1〜3・4 以上の 3 つの区間と、試す値 -1・2・6。",
  "axis": [-1, 0, 1, 2, 3, 4, 5, 6],
  "tracks": [{
    "bands": [{ "to": 0, "label": "0 以下\n断る", "tone": "warn" }, { "from": 1, "to": 3, "label": "1〜3" }, { "from": 4, "label": "4 以上" }],
    "points": [{ "at": -1 }, { "at": 2 }, { "at": 6 }]
  }] }
```

**`stack`: 欄を縦に積む** (メッセージの形など)。`label` と `text` (右の説明)。

```json
{ "section": 5, "kind": "range", "title": "Header と 4 つのセクション", "caption": "答えは ANSWER にあります。", "alt": "DNS のメッセージの欄を上から順に並べた図。",
  "stack": [{ "label": "Header", "text": "status と flags" }, { "label": "QUESTION", "text": "問い" }, { "label": "ANSWER", "text": "答え", "tone": "accent" }] }
```

**`strips`: 欄を横に並べる** (URI の部品、行ごとと列ごとの並びなど)。帯ごとに `label` と `cells[]` (`label`・下の行の `text`・`tone`)。帯が 2 本以上で欄の数が同じなら等幅、そうでなければ字の長さに合わせた幅です。

```json
{ "section": 1, "kind": "range", "title": "URI の 5 つの部品", "caption": "相手の場所はオーソリティです。", "alt": "URI を左からスキーム、オーソリティ、パス、クエリ、フラグメントに分けた図。",
  "strips": [{ "cells": [{ "label": "https", "text": "スキーム" }, { "label": "example.com", "text": "オーソリティ", "tone": "accent" }, { "label": "/a", "text": "パス" }, { "label": "?q=1", "text": "クエリ" }, { "label": "#top", "text": "断片" }] }] }
```

#### layers (層)

`layers[]` を上から書きます。層は `label`・`note`・`tone`・`width` (いちばん外の層の幅。40〜100 %)・`inner[]` (中の箱。横に並ぶ。縦に並べるなら `innerColumn: true`)。`"shape": "pyramid"` は下ほど広い山、`"stairs"` は階段、`"arrows": true` は層の間に下向きの矢印を入れます。

```json
{ "section": 5, "kind": "layers", "title": "コンテナはカーネルを分け合う", "caption": "カーネルは 1 つだけです。", "alt": "3 つのアプリの入ったコンテナが、1 つのカーネルの上に載っている。",
  "layers": [{ "label": "コンテナ", "inner": [{ "label": "アプリ 1" }, { "label": "アプリ 2" }, { "label": "アプリ 3" }] }, { "label": "カーネル (1 つ)", "tone": "ok" }] }
```

#### gantt (予定)

`unit` (1 マスの単位)・`from` (省くと 1)・`to`。`rows[]` は `label`・`bars[]` (`from`・`to` はその番号のマスを含む。`label` は棒の中の 1 字くらい・`tone`)・`marks[]` (◆ を置くマスの番号)。`legend[]` は `key` と `text`。◆ の意味は `caption` に書きます。

```json
{ "section": 6, "kind": "gantt", "title": "動くものがいつできるか", "caption": "◆ が、動くものができる時です。", "alt": "6 週の予定。要求 1〜2 週、設計 3 週、作る 4〜5 週、6 週目に動くものができる。",
  "unit": "週", "to": 6,
  "rows": [{ "label": "ウォーターフォール", "bars": [{ "from": 1, "to": 2, "label": "要" }, { "from": 3, "to": 3, "label": "設", "tone": "muted" }, { "from": 4, "to": 5, "label": "作", "tone": "accent" }], "marks": [6] }],
  "legend": [{ "key": "要", "text": "要求を決める" }, { "key": "設", "text": "設計" }, { "key": "作", "text": "作る" }] }
```

#### bars (棒)

`unit` (値の後ろに付ける字)・`max` (省くと、いちばん大きい値)・`items[]` (`label`・`value`・`tone`、値の代わりに出す `text`)・`line` (目安の破線。`value`・`label`)。

```json
{ "section": 3, "kind": "bars", "title": "2 位に 10 ポイント以上の差", "caption": "短いほど誤りが少ない。", "alt": "誤りの割合。AlexNet 15.3%、2 位 26.2%。",
  "unit": "%", "items": [{ "label": "AlexNet", "value": 15.3, "tone": "accent" }, { "label": "2 位", "value": 26.2 }] }
```

#### 図の検査

`npm run check:content` (`src/lib/figureCheck.ts`) が、項目と節の実在・必須の欄と知らない欄・数の上限・行き先の実在・空でない `title`・`caption`・`alt` に加えて、画面と同じ配置を走らせて、字が箱に収まるか・重ならないかを幅の見積もりで見ます。`scripts/e2e-figures.mjs` は 390 幅と 1280 幅のブラウザで、本物の字の大きさ (12px 以上)・はみ出し・重なりを測ります。数の上限いっぱいの見本は `tests/fixtures/figures-max.json` にあります。

## 検査の決まり (scripts/check-content.mjs)

- JSON として読めること。`lessons` が 1 つ以上あること
- どの欄も、この文書の表にあるものだけを使うこと。表に無い欄 (`Match`・`fixedorder` などの打ち間違い) は「知らない欄 (<名前>) です」の NG
- レッスンと問題の id が英小文字・数字・`-` だけで、サイト全体で重ならないこと。問題の id がレッスンの id と `-` で始まること
- レッスンの `course` が `route.ts` のコースのどれかで、置いたフォルダと同じこと
- `stage` が `stages.ts` にあること。本編では `stage` が必須
- 本編のファイル名が `week<N>.json` で、その中のレッスンの段が第 N 週の段 (`stages.ts` の `week`) で、id が `main-w<N>-` で始まること
- どの問題も `prompt`・`explanation`・`sources` を持ち、`sources` の URL がすべて `https://` であること
- `kind` が 7 種類のどれかで、種類ごとの必須の欄があること
- `command` の `{{blank}}` がちょうど 1 つ、`http` は 1〜2 つで、`blanks` の数と合うこと。`blanks` の `answers` が空でない文字列の配列で、`match` が 3 つのどれかであること
- `order` の `answer` が `items` の id をちょうど 1 回ずつ並べたものであること (足りない・知らない id・重なりは NG)
- `choice` の選択肢がちょうど 4 つで、`answer` が選択肢の id にあり、選択肢の id が重ならないこと
- `lab` の `steps` の `text` が空でなく、`expected` があること
- `number` の `answer` が整数で、よくある誤答 (`wrong`) が 2〜4 個あり、どれも整数の `answer` と `why` (2 文まで) を持ち、正解と同じでなく、重ならないこと
- `free` が `spec` と `modelAnswer` を持ち、`checklist` が 2〜8 個で、どれも `id` と `text` を持ち、id が重ならず、`required: true` の観点が 1 つ以上あること
- どのレッスンも `intro` を持ち、`goals` がちょうど 3 行で動詞で終わり、`body` が 200〜400 字 (1 文 60 字まで)、`figure` か `figureOmitted` のどちらか一方、`tryIt` が 1〜2 個 (書くなら)、`sources` がすべて https で RFC は節まで指すこと。同じレッスンの穴埋めの正解が要点に出ないこと
- 穴埋めの問題が、よくある誤答 (`blanks[].wrong`) を合わせて 2〜4 個持ち、どれも `answer` と `why` (2 文まで) を持ち、正解と同じでなく、重ならないこと (本当の採点で不正解になることは `tests/grade.test.ts` が見る)

検査は形だけを見ます。中身が正しいか (出典に書いてあるか、並べた順が正しいか) は、書いた人とは別の人が出典と照らして確かめます。

## 用語集 (src/content/glossary.json)

用語集の語は `src/content/glossary.json` の `{ "terms": [語, ...] }` に書きます。型と検査の正本は `src/lib/glossary.ts` (`GlossaryTerm`・`validateGlossary`) で、`npx vitest run tests/glossary.test.ts` が検査します (`npm test` にも入ります)。並びは画面が決めるので (11 の規格は `standard` の順、ほかは読みの順)、ファイルの中の順は自由です。

| 欄 | 必須 | 意味 |
|---|---|---|
| `id` | 必須 | 英小文字・数字・`-`。重ねない。画面では `#term-<id>` になる |
| `term` | 必須 | 見出しの名前 |
| `aliases` | 任意 | 別名・略さない名前・英語の名前の配列。検索で引ける |
| `standard` | 11 の規格だけ | 学ぶ順の番号 (1〜11)。1 から 11 がそろうこと。10 は OAuth 2.0 と JWT の 2 語 |
| `description` | 必須 | 短い説明 (1〜3 文)。出典の文を長く写さず、自分の言葉で書く |
| `sources` | 必須 | 一次情報 (RFC・IANA・W3C / WHATWG・MDN・公式文書) の出典 `{ "label", "url" }` の配列 (1 つ以上、すべて `https://`)。RFC は `https://www.rfc-editor.org/rfc/rfc9110#section-9.3.2` のように節まで指し、`label` は `RFC 9110 9.3.2` の形 |
| `lessons` | 必須 | 語が出てくるレッスンの id の配列。**問題データ (`src/content/courses`) に実在し、問題にその語が出てくるレッスンだけ**を書く (多くても 3 つ)。無ければ `[]` |

```json
{
  "id": "head",
  "term": "HEAD",
  "description": "GET と同じですが、サーバーが応答に本文を入れないメソッドです。",
  "sources": [{ "label": "RFC 9110 9.3.2", "url": "https://www.rfc-editor.org/rfc/rfc9110#section-9.3.2" }],
  "lessons": ["main-w1-l1"]
}
```

検査 (`validateGlossary`) が見ること:

- id の形と重なり。`term` と `aliases` が、ほかの語の名前と重ならないこと。比べるときは検索と同じ形にそろえる (NFKC・大文字小文字・ひらがなとカタカナ・ハイフンと中黒を無視) ので、`ＧＥＴ` と `get` も重なりになる
- `sources` が 1 つ以上で、すべて https。RFC は節まで指すこと
- `lessons` のレッスンが実在し (`src/content/index.ts` の `LESSONS`)、重ならないこと
- 11 の規格 (`standard` の 1〜11) がそろうこと。表に無い欄を使わないこと

書く前に、出典を `curl -sL` で実際に開き、節の番号と用語を本文で確かめます。確かめられなかった語は載せません。

### 問題を足したあとに、レッスンへのリンクを足す

語の `lessons` には、問題データに実在するレッスンしか書けません (無いレッスンを書くと検査が落ちる)。問題の PR がマージされたら、次の順で足します。

1. main を取り込み、入ったレッスンの id を出す: `node -e "for (const f of require('fs').readdirSync('src/content/courses', { recursive: true })) if (f.endsWith('.json')) for (const l of require('./src/content/courses/' + f).lessons) console.log(l.id, l.title)"`
2. 語ごとに、問題文・コード・解説にその語 (か別名) が出るレッスンを探す (例: `grep -l '"PUT' src/content/courses/*/*.json`)
3. その語の `lessons` に id を足す。同じレッスンを 2 度書かない
4. `npx vitest run tests/glossary.test.ts` が通ることを確かめる。このテストは、書いたレッスンの問題 (出典を除く) にその語の名前か別名が出てくることも見る (検索と同じ形にそろえて比べる)。レッスンで別の言い方をしていれば (例: 三者間ハンドシェイク)、その言い方を `aliases` に足す。問題の PR に無い語を見つけたら、上の手順で出典を確かめて語を足す

## アニメーション (src/content/animations/)

1 本を `src/content/animations/<id>.ts` に書き、題・要約・つながり先 (ハンドブックの項目 `topics` とレッスン `lessons`。手を動かす所として、実習のあるレッスンか、章の「手元で試す」が 1 つ以上要ります) を `src/content/animations.ts` に、一覧のサムネイルを `src/components/AnimationThumb.tsx` に足します。順番と役割は [docs/design.md](design.md) の「学びの順」にあります。

- 章 (`chapters`) は題・段 (2 つ以上)・https の出典 (1 つ以上。RFC は節まで)・任意の「手元で試す」(`code`) を持ちます
- 段 (`step`) は題・説明 (160 字まで)・図の部品です。説明だけを読んでも分かるように書きます (図は読み上げでは題だけになります)
- 図は 360 × 270 の枠に、`src/lib/animation.ts` の `box`・`cell`・`label`・`line`・`move` で置きます。字は 13 以上。後に書いた部品が上に重なるので、箱の後ろを通る線は先に書きます
- 続く段で同じ物には同じ `id` を付けます (前の場所から滑って動きます)。1 つの段の中では重ねません
- はみ出しと重なりは `tests/animation.test.ts` と `scripts/e2e-animation.mjs` が見ます
