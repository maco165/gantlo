// gantlo のテーマの元。Astryx の Gothic (ダーク専用) を受け継ぎ、色の token を [ライト, ダーク] の組にしてライトの配色を足す。
// - ダークの値は Gothic のまま 1 つも変えない (tests/color-mode.test.ts が、組み立てた出力のダークの側と Gothic を突き合わせる)
// - ライトは同じ雰囲気 (青みのある灰色のインクを、紙のような明るい地に置く)
// 変えたら、組み立て直して出力 (gantlo.css・gantlo.js・*.d.ts) も一緒にコミットする (このリポジトリの一番上で):
//   npx @astryxdesign/cli@0.7.16 theme build src/themes/gantlo/gantloTheme.ts
import { gothicTheme } from '@astryxdesign/theme-gothic/built';
import { defineSyntaxTheme, defineTheme } from '@astryxdesign/core/theme';

// ライトのインクと紙
const ink = '#1c252c';
const inkSub = '#4f5963';
const inkFaint = '#5c656e';
const paper = '#f5f4f0';
const paperCard = '#fbfaf7';
const paperMuted = '#e8e8e4';
const pill = '#dde1e4';

/** コードの色。背景はライトではカードと同じ、ダークは Gothic のまま */
const syntax = defineSyntaxTheme({
  name: 'gantlo',
  tokens: {
    keyword: ['#6b2f86', '#c39adb'],
    string: ['#3a5e2c', '#a3c987'],
    comment: [inkFaint, '#7e8791'],
    number: ['#7a5a0a', '#dec074'],
    function: ['#2f4a80', '#8aa1d8'],
    type: ['#6b2f86', '#c39adb'],
    variable: [ink, '#e8f1f6'],
    operator: [inkSub, '#96a0ab'],
    constant: ['#8a4818', '#e6b85e'],
    tag: ['#9b3348', '#d97580'],
    attribute: ['#7a5a0a', '#dec074'],
    property: ['#1f5e52', '#7cc5b3'],
    punctuation: [inkFaint, '#7e8791'],
    background: [paperCard, '#101314'],
    added: ['#e3eed8', '#071607'],
    removed: ['#f3dedb', '#220806'],
    'added-marker': ['#3a5e2c', '#a3c987'],
    'removed-marker': ['#9b3348', '#d97580'],
  },
});

export const gantloTheme = defineTheme({
  name: 'gantlo',
  extends: gothicTheme,
  syntax,
  tokens: {
    '--color-accent': [ink, '#e8f1f6'],
    '--color-accent-muted': [`${ink}20`, '#e8f1f620'],
    '--color-neutral': [`${ink}14`, '#e8f1f61a'],
    '--color-background-surface': [paper, '#101314'],
    '--color-background-body': [paper, '#101314'],
    '--color-overlay': ['#1c252c99', '#101314cc'],
    '--color-overlay-hover': [`${ink}0d`, '#e8f1f60d'],
    '--color-overlay-pressed': [`${ink}1a`, '#e8f1f61a'],
    '--color-background-muted': [paperMuted, '#24292d'],
    '--color-background-card': [paperCard, '#191d20'],
    '--color-background-popover': ['#ffffff', '#24292d'],
    '--color-background-inverted': [ink, '#e8f1f6'],

    '--color-text-primary': [ink, '#e8f1f6'],
    '--color-text-secondary': [inkSub, '#96a0ab'],
    '--color-text-disabled': ['#9aa2a9', '#495056'],
    '--color-text-accent': [ink, '#e8f1f6'],
    '--color-on-accent': [paperCard, '#101314'],
    '--color-on-success': ['#ffffff', '#101314'],
    '--color-on-error': ['#ffffff', '#101314'],
    '--color-on-warning': ['#ffffff', '#101314'],
    '--color-on-info': ['#ffffff', '#101314'],

    '--color-icon-accent': [ink, '#e8f1f6'],
    '--color-icon-primary': [ink, '#e8f1f6'],
    '--color-icon-secondary': [inkSub, '#96a0ab'],
    '--color-icon-disabled': ['#9aa2a9', '#495056'],

    // 状態の色。字はインクに色を差したくらいの暗さ、面 (muted) は淡い色
    '--color-info': ['#44609e', '#8aa1d8'],
    '--color-success': ['#4a7038', '#b3c79a'],
    '--color-warning': ['#86660f', '#d3c490'],
    '--color-error': ['#9c4a41', '#c6a6a2'],
    '--color-text-info': ['#2f4a80', '#a3b5d6'],
    '--color-text-success': ['#3a5e2c', '#b3c79a'],
    '--color-text-warning': ['#6c5010', '#d3c490'],
    '--color-text-error': ['#8a352d', '#c6a6a2'],
    '--color-info-muted': ['#c9d3e8', '#a3b5d6'],
    '--color-success-muted': ['#cfdcbf', '#b3c79a'],
    '--color-warning-muted': ['#e8deb8', '#d3c490'],
    '--color-error-muted': ['#e4cfcb', '#c6a6a2'],

    '--color-border': [`${ink}26`, '#e8f1f61a'],
    '--color-border-emphasized': ['#8b949c', '#495056'],
    '--color-skeleton': ['#cfd3d5', '#495056'],
    '--color-shadow': [`${ink}33`, '#0000004d'],
    '--color-tint-hover': ['#000000', '#ffffff'],

    // 分類の色の面。字と印の色は Gothic のまま (淡い面に暗い字)
    '--color-background-blue': ['#c9d3e8', '#a3b5d6'],
    '--color-background-cyan': ['#c6dae2', '#a3c2cf'],
    '--color-background-gray': [pill, '#3e454b'],
    '--color-border-gray': ['#aeb6bd', '#5e676e'],
    '--color-icon-gray': [ink, '#e8f1f6'],
    '--color-text-gray': [ink, '#e8f1f6'],
    '--color-background-green': ['#cfdcbf', '#b3c79a'],
    '--color-background-orange': ['#e6d3bf', '#d3b89a'],
    '--color-background-pink': ['#e0c2cd', '#c89aab'],
    '--color-background-purple': ['#d3c4de', '#b29bc4'],
    '--color-background-red': ['#e4cfcb', '#c6a6a2'],
    '--color-background-teal': ['#c6dbd3', '#a3c2b6'],
    '--color-background-yellow': ['#e8deb8', '#d3c490'],

    '--shadow-low': `0 2px 4px light-dark(${ink}14, #00000033), 0 4px 8px light-dark(${ink}1a, #00000040)`,
    '--shadow-med': `0 2px 4px light-dark(${ink}14, #00000033), 0 4px 12px light-dark(${ink}1f, #00000040)`,
    '--shadow-high': `0 4px 6px light-dark(${ink}1a, #00000040), 0 12px 24px light-dark(${ink}29, #0000004d)`,
    '--shadow-inset-hover': `inset 0 0 0 1px light-dark(${ink}30, #96a0ab30)`,
    '--shadow-inset-selected': `inset 0 0 0 2px light-dark(${ink}50, #96a0ab50)`,
    '--shadow-inset-success': `inset 0 0 0 1px light-dark(#4a703880, #869b7250)`,
    '--shadow-inset-warning': `inset 0 0 0 1px light-dark(#86660f80, #d3c49050)`,
    '--shadow-inset-error': `inset 0 0 0 1px light-dark(#9c4a4180, #c6a6a250)`,
  },
  components: {
    button: {
      // Gothic は地に --color-error を使う。ライトの --color-error は線と印のための濃い色なので、同じ値 (ダーク) の分類の赤に替える
      'variant:destructive': { backgroundColor: 'var(--color-background-red)' },
    },
  },
});
