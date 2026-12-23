import { box, cell, label, line, move, type Part, type Tone } from '../lib/animation';
import { useMediaQuery } from '../lib/useMediaQuery';
import AnimationStage from './AnimationStage';

/** サムネイルの高さ (幅は図と同じ 360) */
export const THUMB_H = 180;

const bits = (id: string, x: number, y: number, s: string): Part[] => [...s].map((b, i) => cell(`${id}${i}`, x + i * 24, y, 21, 24, b, b === '1' ? 'ok' : 'dim'));
const GLYPH = ['11110', '10000', '11110', '00001', '00001', '10001', '01110'];

/** 一覧のカードの小さな絵。左から右へ、始まり → しくみ → 結果 の形にそろえる */
export const ANIMATION_THUMBS: Readonly<Record<string, readonly Part[]>> = {
  // 0010 と 0011 が CPU に入り、画面に 5 が光る
  'zero-to-app': [
    ...bits('a', 14, 50, '0010'),
    ...bits('b', 14, 106, '0011'),
    line('la', [[112, 62], [126, 62], [126, 78], [144, 78]], 'accent', { flow: true }),
    line('lb', [[112, 118], [126, 118], [126, 102], [144, 102]], 'accent', { flow: true }),
    ...[0, 1, 2].flatMap((i): Part[] => [line(`t${i}`, [[160 + i * 16, 48], [160 + i * 16, 58]]), line(`u${i}`, [[160 + i * 16, 122], [160 + i * 16, 132]])]),
    box('cpu', 144, 58, 64, 64, 'CPU', 'accent'),
    line('lo', [[208, 90], [242, 90]], 'ok', { flow: true, arrow: true }),
    box('scr', 246, 26, 102, 118, ''),
    line('foot', [[278, 158], [316, 158]], 'plain', { thick: true }),
    line('leg', [[297, 144], [297, 158]]),
    ...GLYPH.flatMap((r, j) => [...r].map((b, i) => box(`g${j}${i}`, 262 + i * 14.5, 35 + j * 14.5, 11.5, 11.5, '', (b === '1' ? 'ok' : 'dim') as Tone))),
  ],
  // パソコンから、ルーターを通って DNS と Google とサイトへ
  'search-to-page': [
    line('w1', [[70, 90], [160, 90]], 'dim'),
    line('w2', [[160, 90], [296, 34]], 'dim'),
    line('w3', [[160, 90], [296, 90]], 'dim'),
    line('w4', [[160, 90], [296, 146]], 'dim'),
    box('pc', 12, 52, 86, 62, ''),
    box('bar', 20, 60, 70, 16, '', 'accent'),
    box('i', 20, 82, 32, 24, '', 'ok'),
    line('x1', [[60, 87], [88, 87]]),
    line('x2', [[60, 95], [88, 95]]),
    line('x3', [[60, 103], [78, 103]]),
    line('foot', [[38, 128], [72, 128]], 'plain', { thick: true }),
    line('leg', [[55, 114], [55, 128]]),
    box('rt', 128, 74, 66, 32, 'ルーター', 'accent'),
    box('dns', 262, 18, 82, 32, 'DNS'),
    box('goo', 262, 74, 82, 32, 'Google'),
    box('site', 262, 130, 82, 32, 'サイト'),
    move('m1', [[104, 90], [160, 58], [236, 34], [160, 58], [104, 90]], '?', 'accent', 5),
    move('m2', [[236, 146], [160, 122], [104, 108]], 'HTML', 'ok', 5),
  ],
  // 言葉が入り、次に来るものの確率が出る
  'llm-answer': [
    ...['日本の', '首都', 'は'].map((w, i) => box(`t${i}`, 12, 26 + i * 46, 64, 34, w, 'accent')),
    ...[0, 1, 2].map((i) => line(`l${i}`, [[76, 43 + i * 46], [100, 43 + i * 46], [100, 89], [124, 89]], 'accent', { flow: true })),
    box('m', 124, 56, 72, 66, 'LLM', 'accent'),
    line('o', [[196, 89], [224, 89]], 'ok', { flow: true, arrow: true }),
    label('h', 288, 20, '次に来るもの'),
    ...([['、', 64, 'ok'], ['東', 24, 'plain'], ['「', 16, 'plain'], ['…', 10, 'dim']] as const).flatMap(([w, n, t], i): Part[] => [label(`w${i}`, 240, 52 + i * 32, w), box(`b${i}`, 256, 42 + i * 32, n * 1.4, 20, '', t)]),
  ],
};

/** カードの絵。意味は題と要約が伝えるので、読み上げない。動きを減らす設定では止まった絵 */
export default function AnimationThumb({ id }: { id: string }) {
  const still = useMediaQuery('(prefers-reduced-motion: reduce)');
  return (
    <div className="anim-thumb" aria-hidden="true">
      <AnimationStage parts={ANIMATION_THUMBS[id] ?? []} scope="thumb" name="" still={still} height={THUMB_H} />
    </div>
  );
}
