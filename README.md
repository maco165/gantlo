<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/banner.png">
  <img alt="gantlo: API・HTTP とテスト設計。HTTP・DNS・TLS・REST・OAuth と、テスト設計を、問題を解いて学ぶ。計画はガントチャートで、進捗はブラウザの中だけに" src="docs/images/banner.png">
</picture>

**gantlo** は、API と HTTP の基礎と、ソフトウェアのテスト設計を、問題を解きながら学ぶ無料のサイトです。

**サイト: https://maco165.github.io/gantlo/**

登録は要りません。学習の記録は、お使いのブラウザの中だけに残ります。

## できること

- **レッスン**: HTTP・DNS・TLS・REST・OAuth などを、穴埋め・4 択・並べ替えで学ぶ
- **テスト設計**: 用語の 4 択から、同値分割・境界値分析を使う数値入力、仕様から観点を書き出して自己採点する問題まで、3 段で練習する
- **計画**: 学ぶコースを選ぶと、ガントチャートで予定を引く
- **復習**: 間違えた問題が翌日・3 日後・7 日後にまた出る
- **模擬試験**: 40 問・60 分の総まとめ
- **テスト設計の模擬試験**: 初級 24 問・中級 16 問の 40 問・60 分 (4 択と数値入力)
- **アーキテクチャ**: 構成・設計・開発モデル・データ・AI と MCP・歴史を、ハンドブック 16 項目と 27 レッスン・187 問で学び、模擬試験 (40 問・60 分) で総まとめする
- **ハンドブックと用語集**: 仕組みを curl の実例で、テスト設計を小さな例で読み、語を出典つきで引く
- **試す**: 公開の API に本物の要求を送って、返事を見る

<table>
  <tr>
    <td width="33%"><img alt="ホーム: 使い方の 4 段と、次のレッスン" src="docs/images/home-phone.png"></td>
    <td width="33%"><img alt="計画: 選んだコースと予定の帯" src="docs/images/plan-phone.png"></td>
    <td width="33%"><img alt="コマンドの穴埋め: 誤った答えの 400 Bad Request" src="docs/images/fill-phone.png"></td>
  </tr>
  <tr>
    <td>ホーム</td>
    <td>計画</td>
    <td>コマンドの穴埋め</td>
  </tr>
  <tr>
    <td width="33%"><img alt="テスト設計の数値入力: よくある誤答の 400 と、違う理由" src="docs/images/number-phone.png"></td>
    <td width="33%"><img alt="テスト設計の記述: 模範解答と、観点のチェック" src="docs/images/free-phone.png"></td>
    <td width="33%"></td>
  </tr>
  <tr>
    <td>数値入力 (テスト設計)</td>
    <td>記述と自己採点 (テスト設計)</td>
    <td></td>
  </tr>
</table>

<img alt="PC のホーム: 左のメニューと、使い方の 4 段・次のレッスン・5 つの分野" src="docs/images/home-pc.png">

名前は、ガントチャート (Gantt) と、1969 年に ARPANET で最初に届いた 2 文字「lo」から取りました。

## 開発

React と [Astryx](https://github.com/meta/astryx) で作り、GitHub Pages で配っています。

```bash
npm ci
npm run dev    # 手元で開く
npm test       # テスト
npm run build  # 組み立て
```

くわしい作りは [docs/design.md](docs/design.md) にあります。誤りを見つけたら [Issue](https://github.com/maco165/gantlo/issues) で教えてください。

## ライセンス

MIT
