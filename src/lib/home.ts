// ホームの文の正本。画面 (screens/Home.tsx) と書き出す HTML (prerender/pages.ts) が同じ文を使う
export const HOME_HEADING = ['Web の裏側と開発の基礎を、', '見て、読んで、解いて学ぶ。'] as const;
export const HOME_LEAD = 'URL を打ってから画面が出るまでの仕組みを中心に、テスト設計、設計とクラウド、言語、コンピューターまで。';
export const HOME_LEAD_NOTE = '無料で、登録は要りません。記録はこのブラウザにだけ残ります。';

/** 使い方の 4 段。学びの順は docs/design.md */
export const HOW_TO_USE = [
  { name: '見る', text: '動く図で、全体のイメージをつかむ。' },
  { name: '読む', text: '気になった仕組みを、図と文で理解する。' },
  { name: '解く', text: '問題と実習で、使える知識にする。' },
  { name: 'くり返す', text: '間違えた問題が、翌日・3 日後・7 日後に出る。' },
] as const;
