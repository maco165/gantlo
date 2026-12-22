// 0 と 1 からソフトが動くまで。「2 + 3 = 5」を、電気から画面まで追う
import { box, cell, label, line, move, src, step, type Animation, type Part, type Point, type Tone } from '../../lib/animation';

const bits = (n: number, w = 4) => [...n.toString(2).padStart(w, '0')];
const tone = (b: string): Tone => (b === '1' ? 'ok' : 'dim');
/** 0 と 1 の並び。1 は色を付ける */
const row = (id: string, x: number, y: number, n: number, w = 4, size = 30): Part[] => bits(n, w).map((b, i) => cell(`${id}${i}`, x + i * size, y, size - 4, size - 4, b, tone(b)));

/** 1. 層の地図。at は今いる層 (下から 0) */
const LAYERS = ['0 と 1 (電気)', '回路', 'CPU とメモリー', 'OS', 'ソフト'];
const layers = (at: number, x = 80, w = 200): Part[] => LAYERS.map((t, i) => box(`l${i}`, x, 212 - i * 46, w, 36, t, i === at ? 'accent' : i < at ? 'ok' : 'plain'));

/** 2. 電圧の波。上ほど高い */
const wave = (id: string, ys: number[], t: Tone, thick = false): Part => line(id, ys.map((y, i): Point => [40 + i * (290 / (ys.length - 1)), y]), t, { thick });
const zones: Part[] = [box('hi', 40, 40, 290, 50, '', 'ok'), box('mid', 40, 90, 290, 70, '', 'dim'), box('lo', 40, 160, 290, 50, '', 'plain'), label('hit', 20, 65, '1', 'ok', 18, 'middle', true), label('lot', 20, 185, '0', 'plain', 18, 'middle', true)];

/** 4. スイッチ 1 つ。on なら縦につながる */
const sw = (id: string, x: number, y: number, on: boolean, name: string): Part[] => [
  line(`${id}a`, [[x, y - 26], [x, y - 12]], on ? 'ok' : 'plain', { flow: on }),
  line(`${id}s`, on ? [[x, y - 12], [x, y + 12]] : [[x, y - 12], [x + 15, y + 8]], on ? 'ok' : 'warn', { thick: true }),
  line(`${id}b`, [[x, y + 12], [x, y + 26]], on ? 'ok' : 'plain', { flow: on }),
  box(`${id}g`, x - 92, y - 14, 62, 28, `${name} = ${on ? 1 : 0}`, on ? 'ok' : 'dim'),
  line(`${id}w`, [[x - 30, y], [x - 8, y]], on ? 'ok' : 'dim'),
];
const nand = (a: boolean, b: boolean): Part[] => {
  const low = a && b;
  return [
    box('v', 120, 8, 120, 26, '電源 (高い)', 'plain'),
    line('r', [[180, 34], [180, 72]], low ? 'dim' : 'ok', { flow: !low }),
    label('rt', 252, 54, low ? '上は切れる' : '上からつながる', low ? 'dim' : 'ok'),
    line('o', [[180, 86], [270, 86]], low ? 'dim' : 'ok', { flow: !low }),
    box('out', 270, 70, 80, 32, `出口 = ${low ? 0 : 1}`, low ? 'dim' : 'ok'),
    line('j', [[180, 72], [180, 104]], low ? 'dim' : 'ok'),
    ...sw('s1', 180, 130, a, 'A'),
    ...sw('s2', 180, 182, b, 'B'),
    box('g', 120, 208, 120, 26, '地面 (低い)', 'plain'),
  ];
};

/** 5. 4 桁の足し算。done 桁まで済んだ。右端が 1 の桁 */
const A = [0, 1, 0, 0];
const B = [1, 1, 0, 0];
const SUM = [1, 0, 1, 0];
const CARRY = [0, 0, 1, 0, 0];
const adder = (done: number): Part[] => [
  label('la', 16, 41, 'A'),
  label('lb', 16, 79, 'B'),
  label('ls', 16, 221, '和'),
  ...[0, 1, 2, 3].flatMap((i): Part[] => {
    const x = 262 - i * 74;
    const ready = i < done;
    const now = i === done - 1;
    return [
      cell(`a${i}`, x + 14, 26, 32, 30, String(A[i]), tone(String(A[i]))),
      cell(`b${i}`, x + 14, 64, 32, 30, String(B[i]), tone(String(B[i]))),
      line(`w${i}`, [[x + 30, 94], [x + 30, 124]], now ? 'accent' : 'plain', { flow: now, arrow: true }),
      box(`f${i}`, x, 124, 60, 46, '足す', now ? 'accent' : ready ? 'ok' : 'plain', `${2 ** i} の桁`),
      line(`o${i}`, [[x + 30, 170], [x + 30, 205]], now ? 'accent' : 'plain', { flow: now, arrow: true }),
      cell(`s${i}`, x + 14, 206, 32, 30, ready ? String(SUM[i]) : '?', ready ? tone(String(SUM[i])) : 'dim'),
      ...(i < 3 ? [line(`c${i}`, [[x, 147], [x - 14, 147]], ready && CARRY[i + 1] ? 'ok' : 'plain', { arrow: true, thick: Boolean(ready && CARRY[i + 1]) }), ...(ready && CARRY[i + 1] ? [label(`ct${i}`, x - 7, 135, '1', 'ok', 13, 'middle', true)] : [])] : []),
    ];
  }),
];

/** 7. 小さな CPU。左が CPU、右が主メモリー */
const PROGRAM = [['0', 'LOAD 13'], ['1', 'ADD 14'], ['2', 'STORE 15'], ['3', 'HALT']];
const cpu = (pc: number, ins: string, a: string, last: string, now: string, ...more: Part[]): Part[] => [
  box('cpu', 6, 22, 176, 226, '', 'plain'),
  label('cput', 94, 12, 'CPU'),
  label('memt', 280, 12, '主メモリー'),
  label('pcl', 18, 48, '次の番地', 'plain', 13, 'start'),
  cell('pc', 104, 34, 66, 28, String(pc), now === 'pc' ? 'accent' : 'plain'),
  label('inl', 18, 88, '命令', 'plain', 13, 'start'),
  cell('ins', 78, 74, 92, 28, ins, now === 'ins' ? 'accent' : 'plain'),
  box('alu', 38, 118, 112, 38, '足し算の回路', now === 'alu' ? 'accent' : 'plain'),
  label('al', 18, 194, 'A', 'plain', 13, 'start'),
  ...(a === '' ? [cell('a', 50, 178, 120, 34, '', 'dim')] : [cell('a', 50, 178, 120, 34, a, now === 'a' || now === 'alu' ? 'ok' : 'plain')]),
  label('as', 94, 230, 'レジスター', 'dim'),
  ...PROGRAM.flatMap(([n, t], i): Part[] => [label(`n${i}`, 226, 39 + i * 30, n, 'dim', 13, 'middle', true), cell(`m${i}`, 240, 26 + i * 30, 112, 26, t, now === 'ins' && ins === t ? 'accent' : 'plain')]),
  ...[['13', '2'], ['14', '3'], ['15', last]].flatMap(([n, t], i): Part[] => [label(`dn${i}`, 224, 171 + i * 30, n, 'dim', 13, 'middle', true), cell(`d${i}`, 240, 158 + i * 30, 112, 26, t, i === 2 && last === '5' ? 'ok' : 'plain')]),
  ...more,
];

/** 9. 起動の段 */
const BOOT = ['電源', 'ファームウェア', 'ブートローダー', 'カーネル', '最初のプログラム', 'ログインの画面'];
const boot = (at: number): Part[] => BOOT.flatMap((t, i): Part[] => [box(`b${i}`, 16, 8 + i * 43, 150, 32, t, i === at ? 'accent' : i < at ? 'ok' : 'dim'), ...(i ? [line(`bl${i}`, [[91, 40 + (i - 1) * 43], [91, 51 + (i - 1) * 43]], i <= at ? 'ok' : 'dim')] : [])]);

/** 11. 時間の帯 */
const SLICES: [string, Tone][] = [['音楽', 'accent'], ['Web', 'ok'], ['計算', 'warn'], ['音楽', 'accent'], ['Web', 'ok'], ['計算', 'warn']];

/** 13. 5 の字の形 (横 5・縦 7 の点) */
const GLYPH = ['11110', '10000', '11110', '00001', '00001', '10001', '01110'];
const glyph = (x: number, y: number, s: number, lit: Tone = 'ok'): Part[] => GLYPH.flatMap((r, j) => [...r].map((b, i) => box(`p${j}${i}`, x + i * s, y + j * s, s - 3, s - 3, '', b === '1' ? lit : 'dim')));

/** 12〜14. キーから画面までの道 */
const path = (at: number): Part[] => {
  const t = (i: number): Tone => (i === at ? 'accent' : i < at ? 'ok' : 'plain');
  return [box('key', 8, 200, 84, 40, 'キーボード', t(0)), box('os', 134, 112, 92, 44, 'OS', t(1)), box('app', 134, 14, 92, 44, 'ソフト', t(2)), box('scr', 268, 200, 84, 40, '画面', t(3))];
};

const animation: Animation = {
  id: 'zero-to-app',
  chapters: [
    {
      title: 'これから通る道',
      sources: [src('Nand to Tetris', 'https://www.nand2tetris.org/course')],
      steps: [
        step('「2 + 3」と打つと、「5」と出る', '当たり前に見えます。けれども、打ってから出るまでに、パソコンの中のほとんどの部品が働いています。', box('win', 50, 30, 260, 200, '', 'plain'), line('bar', [[50, 60], [310, 60]]), label('wt', 180, 45, '計算のソフト'), label('in', 80, 110, '2 + 3', 'plain', 30, 'start', true), label('out', 80, 180, '5', 'ok', 44, 'start', true)),
        step('中は、層になっている', '上の層は、すぐ下の層に仕事を頼みます。いちばん下にあるのは、電気の「高い」と「低い」だけです。', layers(-1), line('down', [[310, 40], [310, 236]], 'accent', { flow: true, arrow: true }), label('dt', 322, 138, '頼む', 'accent', 13, 'start')),
        step('下から登って、最後に全部つなぐ', '初めに、0 と 1 だけで足し算をする回路を作ります。次に CPU、OS と登ります。最後に「2 + 3」を打って、上から下まで一気に通します。', layers(0), move('go', [[52, 230], [52, 46]], '5', 'accent', 4)),
      ],
    },
    {
      title: '電気の高い・低いを、0 と 1 と読む',
      sources: [src('MIT 6.004 The Digital Abstraction', 'https://computationstructures.org/notes/digitalabstraction/notes.html'), src('MIT 6.004 Basics of Information', 'https://computationstructures.org/notes/information/notes.html')],
      steps: [
        step('電線の電圧は、なめらかに変わる', '電線の中に 0 や 1 という物はありません。あるのは電圧だけで、高さは少しずつ変わります。', wave('w', [185, 180, 150, 90, 62, 66, 100, 150, 182, 186, 140, 80, 60], 'accent', true), label('vh', 40, 26, '高い', 'plain', 13, 'start'), label('vl', 40, 232, '低い', 'plain', 13, 'start')),
        step('境目を決めて、2 つに分ける', '十分に高ければ 1、十分に低ければ 0 と読む、と約束します。間は「どちらでもない」とし、読む時にはそこにいないように作ります。', zones, wave('w', [185, 180, 150, 90, 62, 66, 100, 150, 182, 186, 140, 80, 60], 'accent', true), label('mt', 185, 226, '間は、読まない', 'dim')),
        step('雑音が乗っても、読み違えない', '電圧は、いつも少し揺れます。それでも境目から離れていれば、同じ 0 と 1 に読めます。2 つにしか分けないのは、この強さのためです。', zones, wave('w', [178, 192, 172, 194, 60, 78, 52, 74, 58, 80, 176, 196, 182], 'accent', true), ...[0, 1, 1, 0].map((b, i) => cell(`r${i}`, [70, 150, 205, 285][i], 226, 28, 28, String(b), tone(String(b))))),
        step('電線を並べると、多くを表せる', '1 本で 2 通り。4 本なら 2 を 4 回かけて 16 通りです。1 本分の 0 か 1 を、ビットと呼びます。', ...[0, 1, 0, 1].flatMap((b, i): Part[] => [line(`l${i}`, [[40, 50 + i * 44], [230, 50 + i * 44]], b ? 'ok' : 'dim', { flow: b === 1, thick: b === 1 }), cell(`r${i}`, 236, 35 + i * 44, 30, 30, String(b), tone(String(b)))]), label('n', 180, 238, '2 × 2 × 2 × 2 = 16 通り', 'accent', 16)),
      ],
    },
    {
      title: '2 と 3 を、0 と 1 で書く',
      sources: [src('Linux man-pages ascii(7)', 'https://man7.org/linux/man-pages/man7/ascii.7.html'), src('MIT 6.004 Basics of Information', 'https://computationstructures.org/notes/information/notes.html')],
      code: { text: `python3 - <<'PY'\nfor n in (2, 3, 5):\n    print(n, "=", format(n, "04b"))\nprint("文字の 5 の番号:", ord("5"), "=", format(ord("5"), "08b"))\nPY`, output: '2 = 0010\n3 = 0011\n5 = 0101\n文字の 5 の番号: 53 = 00110101' },
      steps: [
        step('桁の重みが、2 倍ずつになる', 'ふだんの数は、右から 1、10、100 と、桁の重みが 10 倍になります。0 と 1 だけで書く 2 進数では、1、2、4、8 と 2 倍になります。', ...[8, 4, 2, 1].map((n, i) => box(`w${i}`, 48 + i * 68, 70, 60, 40, `${n} の桁`, 'accent')), label('h', 180, 40, '2 進数の桁'), ...['', '100', '10', '1'].flatMap((n, i): Part[] => (n ? [box(`d${i}`, 48 + i * 68, 180, 60, 40, `${n} の桁`)] : [])), label('h2', 214, 158, 'ふだんの数の桁')),
        step('2 は 0010', '2 の桁だけを 1 にします。「2 が 1 個」という意味です。', ...[8, 4, 2, 1].map((n, i) => box(`w${i}`, 48 + i * 68, 70, 60, 40, `${n} の桁`)), ...bits(2).map((b, i) => cell(`x${i}`, 58 + i * 68, 124, 40, 40, b, tone(b))), label('eq', 180, 210, '2 = 2', 'ok', 22, 'middle', true)),
        step('3 は 0011', '2 の桁と 1 の桁を 1 にします。2 と 1 を足して 3 です。', ...[8, 4, 2, 1].map((n, i) => box(`w${i}`, 48 + i * 68, 70, 60, 40, `${n} の桁`)), ...bits(3).map((b, i) => cell(`x${i}`, 58 + i * 68, 124, 40, 40, b, tone(b))), label('eq', 180, 210, '2 + 1 = 3', 'ok', 22, 'middle', true)),
        step('文字にも、番号を付ける', '文字は、番号を決めて 0 と 1 にします。文字の「2」の番号は 50 で、数の 2 とは別物です。この違いは、キーを打つ所と画面に出す所で効いてきます。', label('a', 100, 50, '数の 2', 'plain', 15), ...row('n', 40, 74, 2), label('b', 260, 50, '文字の「2」', 'plain', 15), cell('c', 230, 74, 60, 30, '50', 'accent'), ...row('m', 60, 160, 50, 8), line('l', [[260, 104], [260, 128], [180, 128], [180, 156]], 'accent', { arrow: true }), label('k', 180, 214, '0011 0010', 'accent', 16, 'middle', true)),
      ],
    },
    {
      title: 'スイッチで、考える回路を作る',
      sources: [src('MIT 6.004 CMOS Technology', 'https://computationstructures.org/notes/cmos/notes.html'), src('Nand to Tetris', 'https://www.nand2tetris.org/course'), src('The Nobel Prize in Physics 1956', 'https://www.nobelprize.org/prizes/physics/1956/summary/')],
      steps: [
        step('トランジスターは、電気で動くスイッチ', '指の代わりに、別の電線の電圧で開け閉めするスイッチです。この図の種類は、入口が 0 なら切れています。', box('v', 120, 30, 120, 28, '高い'), line('t', [[180, 58], [180, 104]]), ...sw('s1', 180, 130, false, '入口'), line('b', [[180, 156], [180, 200]]), box('g', 120, 200, 120, 28, '低い')),
        step('入口を 1 にすると、つながる', '電圧をかけると、電気が通ります。スイッチの出口を次のスイッチの入口につなげば、スイッチがスイッチを動かせます。', box('v', 120, 30, 120, 28, '高い'), line('t', [[180, 58], [180, 104]], 'ok', { flow: true }), ...sw('s1', 180, 130, true, '入口'), line('b', [[180, 156], [180, 200]], 'ok', { flow: true }), box('g', 120, 200, 120, 28, '低い')),
        step('2 つを縦に並べる', '下の 2 つのスイッチが両方つながらない限り、出口は上の電源につながって 1 のままです。今は A だけが 1 です。上側にも、逆に動くスイッチが入っています。', nand(true, false)),
        step('両方が 1 の時だけ、0 になる', 'A も B も 1 になると、下の道が通り、上の道は切れます。出口は 0 です。「両方 1 なら 0、ほかは 1」と答えるこの回路を、NAND と呼びます。', nand(true, true)),
        step('これ 1 種類で、どんな判断も作れる', 'NAND を組み合わせると、「逆にする」「両方とも」「どちらか」「違うなら 1」が作れます。小さな判断を積めば、計算になります。', box('n', 16, 112, 84, 44, 'NAND', 'accent'), ...([['逆にする', 'NOT'], ['両方とも', 'AND'], ['どちらか', 'OR'], ['違うなら 1', 'XOR']] as const).flatMap(([t, s], i): Part[] => [line(`e${i}`, [[100, 134], [150, 134], [150, 38 + i * 64], [196, 38 + i * 64]], 'accent', { flow: true, arrow: true }), box(`o${i}`, 198, 14 + i * 64, 120, 48, t, 'ok', s)])),
      ],
    },
    {
      title: '足し算をする回路',
      sources: [src('Nand to Tetris', 'https://www.nand2tetris.org/course'), src('MIT 6.004 Combinational Logic', 'https://computationstructures.org/notes/combinational_logic/notes.html')],
      code: {
        text: `python3 - <<'PY'\ndef nand(a, b): return 0 if a and b else 1      # これ 1 つだけを部品にする\ndef not_(a): return nand(a, a)\ndef and_(a, b): return not_(nand(a, b))\ndef or_(a, b): return nand(not_(a), not_(b))\ndef xor(a, b): return and_(or_(a, b), nand(a, b))\n\ndef full(a, b, c):                              # 1 桁の足し算 (c は下の桁からの繰り上がり)\n    s = xor(a, b)\n    return xor(s, c), or_(and_(a, b), and_(s, c))\n\ndef add(x, y):                                  # 4 桁分をつなぐ\n    c, out = 0, 0\n    for i in range(4):\n        a, b = x >> i & 1, y >> i & 1\n        s, nc = full(a, b, c)\n        print(f"{2**i} の桁: {a} + {b} + 繰り上がり {c} = {s}、次へ {nc}")\n        out, c = out | s << i, nc\n    return out\n\nr = add(2, 3)\nprint("答え:", format(r, "04b"), "=", r)\nPY`,
        output: '1 の桁: 0 + 1 + 繰り上がり 0 = 1、次へ 0\n2 の桁: 1 + 1 + 繰り上がり 0 = 0、次へ 1\n4 の桁: 0 + 0 + 繰り上がり 1 = 1、次へ 0\n8 の桁: 0 + 0 + 繰り上がり 0 = 0、次へ 0\n答え: 0101 = 5',
      },
      steps: [
        step('1 桁の足し算は、4 通りしかない', '0 と 1 だけなら、足し算の表はこれで全部です。1 + 1 は 2 なので、2 進数では「10」。1 つ上の桁へ繰り上がります。', ...([['0 + 0', '00'], ['0 + 1', '01'], ['1 + 0', '01'], ['1 + 1', '10']] as const).flatMap(([q, r], i): Part[] => [cell(`q${i}`, 70, 24 + i * 56, 100, 40, q, i === 3 ? 'accent' : 'plain'), line(`e${i}`, [[170, 44 + i * 56], [222, 44 + i * 56]], i === 3 ? 'accent' : 'plain', { arrow: true }), cell(`r${i}`, 226, 24 + i * 56, 64, 40, r, i === 3 ? 'accent' : 'plain')])),
        step('桁ごとの回路を、横に並べる', '前の章の判断を組み合わせると、1 桁分の足し算の回路ができます。4 つ並べ、繰り上がりを左の桁へ渡します。A に 2 (0010)、B に 3 (0011) を入れました。', adder(0)),
        step('1 の桁: 0 + 1 = 1', '右端から決まります。繰り上がりはありません。', adder(1)),
        step('2 の桁: 1 + 1 で、繰り上がる', '答えは 0 で、左の桁へ 1 を渡します。箱の間の緑の 1 が、繰り上がりです。', adder(2)),
        step('4 の桁: もらった 1 が答えになる', '0 + 0 に、繰り上がりの 1 を足して 1 です。', adder(3)),
        step('答えは 0101、つまり 5', '4 と 1 で 5 です。電気の高い・低いとスイッチだけで、足し算ができました。本物の CPU では、繰り上がりを待つ時間を縮める工夫もします。', adder(4)),
      ],
    },
    {
      title: '答えを、覚えておく',
      sources: [src('MIT 6.004 Sequential Logic', 'https://computationstructures.org/notes/sequential_logic/notes.html')],
      steps: [
        step('計算の回路は、覚えていない', '入口の 0 と 1 が変わると、出口もすぐ変わります。答えを次の計算に使うには、取っておく仕組みが要ります。', box('f', 130, 100, 100, 60, '足す', 'accent'), line('i', [[30, 130], [128, 130]], 'accent', { flow: true, arrow: true }), line('o', [[230, 130], [326, 130]], 'accent', { flow: true, arrow: true }), label('it', 72, 112, '入口'), label('ot', 280, 112, '出口'), label('n', 180, 200, '入口が変われば、答えも消える', 'warn')),
        step('出口を入口へ戻すと、覚える', '「逆にする」回路を 2 つ輪につなぎます。1 を入れると、0、1、0、1 と回って、ずっと 1 を保ちます。電気がある限り、消えません。', box('a', 60, 60, 90, 44, '逆にする', 'accent'), box('b', 210, 60, 90, 44, '逆にする', 'accent'), line('l1', [[150, 82], [208, 82]], 'plain', { flow: true, arrow: true }), label('z', 179, 64, '0', 'plain', 16, 'middle', true), line('l2', [[300, 82], [330, 82], [330, 180], [30, 180], [30, 82], [58, 82]], 'ok', { flow: true, arrow: true }), label('o', 180, 162, '1', 'ok', 20, 'middle', true)),
        step('時計の合図で、取り込む', 'パソコンの中には、0 と 1 をくり返す時計 (クロック) があります。0 から 1 に変わる瞬間だけ入口の値を取り込み、次の合図まで変えません。', line('g1', [[110, 66], [110, 184]], 'accent', { flow: true, arrow: true }), line('g2', [[230, 66], [230, 184]], 'accent', { flow: true, arrow: true }), label('t1', 14, 40, '時計', 'plain', 13, 'start'), line('ck', [[70, 60], [110, 60], [110, 26], [170, 26], [170, 60], [230, 60], [230, 26], [290, 26], [290, 60], [340, 60]], 'accent', { thick: true }), label('t2', 14, 124, '入口', 'plain', 13, 'start'), cell('d0', 70, 108, 86, 32, '5', 'plain'), cell('d1', 160, 108, 100, 32, '9', 'plain'), cell('d2', 264, 108, 76, 32, '2', 'plain'), label('t3', 14, 204, '記憶', 'plain', 13, 'start'), cell('q0', 112, 188, 116, 32, '5', 'ok'), cell('q1', 232, 188, 108, 32, '9', 'ok')),
        step('並べると、レジスターになる', '4 つ並べれば、4 桁の数を覚えられます。CPU の中にあるこの小さな置き場所を、レジスターと呼びます。計算と記憶がそろったので、いよいよ CPU です。', box('f', 20, 100, 90, 60, '足す', 'accent'), line('o', [[110, 130], [166, 130]], 'ok', { flow: true, arrow: true }), box('reg', 170, 76, 176, 108, '', 'ok'), label('rt', 258, 96, 'レジスター'), ...row('q', 198, 118, 5), label('n', 258, 166, '5', 'ok', 16, 'middle', true)),
      ],
    },
    {
      title: 'CPU が、命令を 1 つずつこなす',
      sources: [src('Nand to Tetris', 'https://www.nand2tetris.org/course'), src('Intel SDM', 'https://www.intel.com/content/www/us/en/developer/articles/technical/intel-sdm.html')],
      code: {
        text: `python3 - <<'PY'\n# 命令は 8 桁。上の 4 桁が種類、下の 4 桁が番地\nLOAD, ADD, STORE, HALT = 0b0001, 0b0010, 0b0011, 0b1111\nmemory = [0] * 16\nmemory[0:4] = [LOAD << 4 | 13, ADD << 4 | 14, STORE << 4 | 15, HALT << 4]\nmemory[13], memory[14] = 2, 3\n\npc, a = 0, 0                                    # 次の番地と、計算に使うレジスター\nwhile True:\n    ins = memory[pc]                            # 1. 取り出す\n    kind, addr = ins >> 4, ins & 15             # 2. 読み解く\n    at, pc = pc, pc + 1\n    if kind == LOAD: a, name = memory[addr], "LOAD"      # 3. 実行する\n    elif kind == ADD: a, name = a + memory[addr], "ADD"\n    elif kind == STORE: memory[addr], name = a, "STORE"\n    else: name = "HALT"\n    print(f"{at} 番地 {ins:08b} {name:5} {addr:2}  A={a}  15 番地={memory[15]}")\n    if kind == HALT: break\nPY`,
        output: '0 番地 00011101 LOAD  13  A=2  15 番地=0\n1 番地 00101110 ADD   14  A=5  15 番地=0\n2 番地 00111111 STORE 15  A=5  15 番地=5\n3 番地 11110000 HALT   0  A=5  15 番地=5',
        note: '説明のために作った小さな CPU です。本物の命令の形は、CPU の種類ごとに違います。',
      },
      steps: [
        step('命令も、0 と 1 で置いてある', '主メモリーには番地が付いています。上に命令、下に数を置きました。命令も数も、中身は同じ 0 と 1 です。ここでは、説明のための小さな CPU を使います。', cpu(0, '', '', '0', '')),
        step('取り出す', 'CPU は「次の番地」を見て、そこの命令を読みます。今は 0 番地です。読んだら、次の番地を 1 つ進めます。', cpu(1, 'LOAD 13', '', '0', 'ins', move('m', [[240, 39], [205, 39], [205, 88], [192, 88]], '命令'))),
        step('LOAD: 数を手元へ持ってくる', '13 番地の 2 を、レジスターの A に写します。計算は、手元のレジスターの上で行います。', cpu(1, 'LOAD 13', '2', '0', 'a', move('m', [[296, 171], [205, 171], [205, 195], [152, 195]], '2', 'ok'))),
        step('ADD: 足し算の回路に通す', '次の命令は ADD です。A の 2 と、14 番地の 3 が、さっき作った足し算の回路に入ります。答えの 5 が A に入りました。', cpu(2, 'ADD 14', '5', '0', 'alu', move('m', [[296, 201], [196, 201], [196, 137], [160, 137]], '3', 'ok', 4))),
        step('STORE: 答えを置く', 'A の 5 を、15 番地へ書き戻します。', cpu(3, 'STORE 15', '5', '5', '', move('m', [[110, 195], [205, 195], [205, 231], [262, 231]], '5', 'ok'))),
        step('取り出す・読み解く・実行する、をくり返す', 'CPU がしているのは、これだけです。ゲームも動画も、この小さな命令の積み重ねです。今の CPU は 1 秒に数十億回の合図で進み、いくつもの命令を同時にこなす工夫もしています。', box('a', 120, 20, 120, 46, '取り出す', 'accent'), box('b', 220, 160, 120, 46, '読み解く', 'accent'), box('c', 20, 160, 120, 46, '実行する', 'accent'), line('x', [[240, 43], [290, 43], [290, 158]], 'accent', { flow: true, arrow: true }), line('y', [[220, 183], [142, 183]], 'accent', { flow: true, arrow: true }), line('z', [[70, 160], [70, 43], [118, 43]], 'accent', { flow: true, arrow: true }), label('n', 180, 112, '次の番地へ', 'dim')),
      ],
    },
    {
      title: '置き場所: 近くて小さい、遠くて大きい',
      sources: [src('Peter Norvig Teach Yourself Programming in Ten Years', 'https://norvig.com/21-days.html'), src('LWN What every programmer should know about memory, Part 2', 'https://lwn.net/Articles/252125/')],
      steps: [
        step('速い置き場所は、小さい', 'CPU に近いほど速く、入る量は少なくなります。だから 1 種類にせず、何段も重ねて使います。', ...([['レジスター', 90], ['キャッシュ', 160], ['主メモリー', 240], ['SSD', 330]] as const).map(([t, w], i) => box(`p${i}`, 180 - w / 2, 24 + i * 58, w, 44, t, i === 0 ? 'accent' : 'plain')), label('u', 24, 46, '速い', 'accent', 13, 'start'), label('v', 336, 46, '小さい', 'accent', 13, 'end')),
        step('どのくらい違うのか', 'よく引かれる目安では、いちばん近いキャッシュが 0.5 ナノ秒、次が 7、主メモリーが 100 です。0.5 ナノ秒を 1 秒に引き伸ばすと、主メモリーは 3 分 20 秒待ちます。', ...([['近いキャッシュ', 1, '1 秒'], ['次のキャッシュ', 14, '14 秒'], ['主メモリー', 200, '3 分 20 秒']] as const).flatMap(([t, w, s], i): Part[] => [label(`t${i}`, 20, 36 + i * 76, t, 'plain', 13, 'start'), box(`b${i}`, 20, 48 + i * 76, w, 26, '', i === 2 ? 'warn' : 'ok'), label(`s${i}`, w + 34, 62 + i * 76, s, 'plain', 15, 'start')])),
        step('よく使う物の写しを、近くに置く', '一度読んだ所とその隣は、すぐまた使うことが多くあります。まとめて近くに写しておくと、次は遠くまで行かずに済みます。これがキャッシュです。', box('c', 10, 104, 74, 48, 'CPU', 'accent'), box('k', 132, 104, 94, 48, 'キャッシュ', 'ok'), box('m', 274, 104, 78, 48, '主メモリー'), line('a', [[84, 128], [130, 128]], 'ok', { flow: true, arrow: true }), line('b', [[226, 128], [272, 128]], 'dim', { arrow: true }), move('w', [[313, 176], [180, 176]], '隣もまとめて', 'ok', 4), move('r', [[180, 80], [47, 80]], '2 度目は近い', 'accent', 2)),
        step('電源を切ると、残るのは SSD だけ', 'レジスター・キャッシュ・主メモリーは、電気が切れると忘れます。だからソフトも書類も、ふだんは SSD に寝ています。使う時に、主メモリーへ持ってきます。', ...([['レジスター', 90], ['キャッシュ', 160], ['主メモリー', 240]] as const).map(([t, w], i) => box(`p${i}`, 180 - w / 2, 24 + i * 58, w, 44, t, 'dim', '忘れる')), box('p3', 15, 198, 330, 44, 'SSD', 'ok', '残る')),
      ],
    },
    {
      title: '電源を入れてから、OS が動くまで',
      sources: [src('Linux man-pages boot(7)', 'https://man7.org/linux/man-pages/man7/boot.7.html'), src('Linux man-pages bootup(7)', 'https://man7.org/linux/man-pages/man7/bootup.7.html'), src('Linux kernel The Linux/x86 Boot Protocol', 'https://docs.kernel.org/arch/x86/boot.html')],
      steps: [
        step('起きた時、主メモリーは空っぽ', '電源を入れた直後は、主メモリーに命令がありません。CPU は、決まった番地から動き始めます。そこには、基板の部品に書き込まれた、消えないプログラムがあります。', boot(0), label('n', 262, 24, '主メモリーは空')),
        step('ファームウェアが、部品を起こす', 'この消えないプログラムが、ファームウェアです。今のパソコンでは UEFI が多く使われます。主メモリーや SSD を使えるようにし、次に動かすプログラムを SSD から探します。', boot(1), box('r', 200, 40, 146, 34, '主メモリーを準備', 'ok'), box('s', 200, 84, 146, 34, 'SSD を見つける', 'ok')),
        step('ブートローダーが、OS を運ぶ', '見つけた小さなプログラムが、OS の中心 (カーネル) のファイルを主メモリーへ運び、CPU をそこへ飛ばします。', boot(2), box('ssd', 216, 190, 130, 40, 'SSD'), box('ram', 216, 60, 130, 40, '主メモリー', 'ok'), line('l', [[281, 190], [281, 102]], 'accent', { flow: true, arrow: true }), move('m', [[281, 180], [281, 118]], 'カーネル')),
        step('カーネルが、全体を仕切る', '主メモリーの分け方、時計の合図、キーボードや画面の使い方を整えます。終わると、最初のプログラムを 1 つ動かします。', boot(3), ...['主メモリー', '時計', '入力と画面'].map((t, i) => box(`d${i}`, 216, 70 + i * 48, 130, 34, t, 'ok')), line('l', [[166, 153], [190, 153], [190, 135], [214, 135]], 'accent', { flow: true, arrow: true })),
        step('最初のプログラムが、残りを動かす', '最初のプログラムが、通信や音などの裏方を次々に起こし、ログインの画面も出します。ある Linux の PC で 1 回測る (systemd-analyze) と、裏方がそろうまで 38.9 秒。うち 24.7 秒がこの段でした。', boot(5), ...([['ファームウェア', 4.5], ['ブートローダー', 3.9], ['カーネル', 0.7], ['仮の環境で準備', 5.1], ['残り', 24.7]] as const).flatMap(([t, s], i): Part[] => [label(`t${i}`, 188, 24 + i * 50, `${t} ${s} 秒`, 'plain', 13, 'start'), box(`v${i}`, 188, 34 + i * 50, s * 6, 14, '', i === 4 ? 'warn' : 'ok')])),
      ],
    },
    {
      title: 'ソフトを開く',
      sources: [src('Linux man-pages execve(2)', 'https://man7.org/linux/man-pages/man2/execve.2.html'), src('Linux man-pages ld.so(8)', 'https://man7.org/linux/man-pages/man8/ld.so.8.html'), src('Linux kernel Memory Management Concepts', 'https://docs.kernel.org/admin-guide/mm/concepts.html')],
      steps: [
        step('ソフトの正体は、ファイル', '人が書いたプログラムを、CPU の命令に翻訳して入れたファイルです。命令と、初めに使うデータが入っています。開く前は、SSD で寝ているだけです。', box('ssd', 60, 30, 240, 210, '', 'plain'), label('t', 180, 50, 'SSD'), box('f', 100, 72, 160, 140, '', 'accent'), label('ft', 180, 92, '計算のソフト'), cell('c', 116, 110, 128, 34, 'ADD …', 'ok'), box('d', 116, 154, 128, 34, 'データ', 'ok')),
        step('開くと、OS がプロセスを作る', 'アイコンを押すと、OS に「これを動かして」と頼みが届きます。OS は、動いているソフト 1 つ分の入れ物を作ります。これがプロセスです。', box('ic', 14, 104, 86, 48, 'アイコン', 'accent'), box('os', 140, 104, 80, 48, 'OS', 'accent'), box('p', 258, 80, 94, 96, 'プロセス', 'ok', '入れ物'), line('a', [[100, 128], [138, 128]], 'accent', { flow: true, arrow: true }), line('b', [[220, 128], [256, 128]], 'ok', { flow: true, arrow: true })),
        step('ソフトごとに、自分だけの番地をもらう', 'どのソフトにも、自分だけの主メモリーがあるように見えます。本当の置き場所は OS が表で決め、CPU が使うたびに読み替えます。だから、ほかのソフトの中身には触れません。', box('a', 8, 30, 104, 84, '計算のソフト', 'accent', '100 番地'), box('b', 8, 150, 104, 84, 'ブラウザ', 'ok', '100 番地'), box('t', 144, 96, 72, 72, '読み替え', 'plain', 'の表'), box('m', 250, 14, 102, 240, '', 'plain'), label('mt', 301, 30, '主メモリー'), box('m1', 258, 166, 86, 36, '7300 番地', 'accent'), box('m2', 258, 66, 86, 36, '2100 番地', 'ok'), line('l1', [[112, 72], [142, 112]], 'accent', { flow: true, arrow: true }), line('l2', [[112, 192], [142, 152]], 'ok', { flow: true, arrow: true }), line('l3', [[216, 150], [256, 182]], 'accent', { flow: true, arrow: true }), line('l4', [[216, 114], [256, 86]], 'ok', { flow: true, arrow: true })),
        step('要る所だけ、SSD から運ぶ', '初めから全部は読みません。まだ運んでいない所を CPU が使おうとすると、OS に知らせが行き、OS がそこを SSD から持ってきます。大きなソフトでも、早く動き始められます。', box('s', 20, 60, 110, 160, '', 'plain'), label('st', 75, 40, 'SSD'), box('m', 230, 60, 110, 160, '', 'plain'), label('mt', 285, 40, '主メモリー'), ...[0, 1, 2, 3].flatMap((i): Part[] => [box(`a${i}`, 30, 70 + i * 36, 90, 30, `部分 ${i + 1}`, i === 0 || i === 2 ? 'accent' : 'dim'), box(`b${i}`, 240, 70 + i * 36, 90, 30, i === 0 || i === 2 ? `部分 ${i + 1}` : 'まだ', i === 0 || i === 2 ? 'ok' : 'dim')]), move('w', [[130, 157], [228, 157]], '運ぶ', 'accent', 2)),
        step('CPU を、ソフトの最初の命令へ', '入れ物ができたら、OS が「次の番地」をソフトの最初の命令に合わせます。ここから先は、前に見た「取り出す・読み解く・実行する」がソフトの中で回ります。', box('c', 20, 70, 130, 120, '', 'accent'), label('ct', 85, 90, 'CPU'), label('nl', 85, 122, '次の番地'), cell('pc', 40, 138, 90, 32, '最初', 'ok'), box('p', 210, 36, 136, 196, '', 'plain'), label('pt', 278, 54, 'ソフトの命令'), ...[0, 1, 2, 3].map((i) => cell(`i${i}`, 224, 72 + i * 38, 108, 30, ['最初の命令', '次の命令', 'その次', '…'][i], i === 0 ? 'accent' : 'plain')), line('l', [[130, 154], [180, 154], [180, 87], [222, 87]], 'ok', { flow: true, arrow: true })),
      ],
    },
    {
      title: 'いくつものソフトが、CPU を分け合う',
      sources: [src('OSTEP Limited Direct Execution', 'https://pages.cs.wisc.edu/~remzi/OSTEP/cpu-mechanisms.pdf'), src('Linux man-pages sched(7)', 'https://man7.org/linux/man-pages/man7/sched.7.html')],
      steps: [
        step('短い時間ずつ、順番に使う', '音楽を聞きながら Web を見られるのは、CPU がソフトを次々に切り替えるからです。1 回がとても短いので、同時に動いて見えます。今の CPU は、計算する所 (コア) もいくつか持っています。', label('t', 180, 40, 'CPU の 1 つのコアの時間'), ...SLICES.map(([t, c], i) => box(`s${i}`, 18 + i * 55, 90, 51, 56, t, c)), line('l', [[18, 176], [344, 176]], 'plain', { arrow: true }), label('n', 180, 200, '時間')),
        step('時計の合図で、OS に戻る', 'ソフトが CPU を放さなかったら困ります。そこで、時計が決まった間隔で CPU に割り込み、OS に番を戻します。OS が、次に動かすソフトを選びます。', box('a', 20, 100, 90, 50, '音楽', 'accent'), box('o', 135, 100, 90, 50, 'OS', 'warn', '次を選ぶ'), box('b', 250, 100, 90, 50, 'Web', 'ok'), line('l', [[110, 125], [133, 125]], 'warn', { flow: true, arrow: true }), line('m', [[225, 125], [248, 125]], 'ok', { flow: true, arrow: true }), box('c', 135, 20, 90, 34, '時計'), line('n', [[180, 54], [180, 98]], 'warn', { flow: true, arrow: true }), label('i', 190, 76, '割り込み', 'warn', 13, 'start')),
        step('途中の値を、しまって戻す', '切り替える時、OS はレジスターの中身と次の番地を主メモリーにしまいます。番が回ってきたら戻すので、ソフトは止められたことに気づきません。', box('c', 20, 90, 120, 80, '', 'accent'), label('ct', 80, 110, 'CPU'), cell('r', 40, 126, 80, 30, 'A = 5', 'ok'), box('m', 220, 34, 126, 200, '', 'plain'), label('mt', 283, 52, '主メモリー'), box('s1', 232, 72, 102, 44, '音楽の続き', 'accent'), box('s2', 232, 128, 102, 44, 'Web の続き', 'ok'), box('s3', 232, 184, 102, 40, '計算の続き', 'warn'), line('a', [[140, 112], [186, 112], [186, 94], [230, 94]], 'accent', { flow: true, arrow: true }), line('b', [[230, 150], [142, 150]], 'ok', { flow: true, arrow: true }), label('at', 180, 78, 'しまう', 'accent'), label('bt', 186, 168, '戻す', 'ok')),
        step('部品を使う時は、OS に頼む', 'ソフトは、画面や SSD にじかに触れません。CPU が、触る命令を断るからです。決まった窓口から OS に頼みます。この頼みごとをシステムコールと呼びます。', box('a', 40, 20, 280, 48, 'ソフト', 'accent'), line('w', [[20, 104], [340, 104]], 'warn', { thick: true }), box('g', 140, 88, 80, 32, '窓口', 'warn'), box('o', 40, 142, 280, 44, 'OS', 'ok'), ...['画面', 'SSD', '通信'].map((t, i) => box(`d${i}`, 40 + i * 98, 214, 84, 36, t)), move('m', [[180, 62], [180, 160]], '頼む', 'accent', 2.5)),
      ],
    },
    {
      title: '「2 + 3」と打つ',
      sources: [src('Linux kernel Linux Input Subsystem', 'https://docs.kernel.org/input/input.html'), src('Linux man-pages termios(3)', 'https://man7.org/linux/man-pages/man3/termios.3.html'), src('USB HID Usage Tables', 'https://www.usb.org/sites/default/files/hut1_5.pdf')],
      steps: [
        step('キーを押すと、キーの番号が送られる', 'さあ、本番です。計算のソフトは、文字を打つ画面 (端末) で動かします。「2」のキーを押すと、USB のキーボードは文字ではなく、キーの番号 1F を伝えます。0〜9 と A〜F で書く数で、ふだんの数なら 31 です。', path(0), cell('k', 24, 150, 52, 40, '2', 'accent'), label('n', 100, 186, 'キーの番号 1F', 'accent', 13, 'start')),
        step('CPU に、割り込みで知らせる', '届いた番号は、USB の部品が主メモリーに置き、CPU に「届いたよ」と知らせます。CPU は今の仕事を少し止めて、OS のキーボード係 (ドライバー) を動かします。', path(1), box('mem', 134, 200, 92, 40, '主メモリー', 'ok'), line('k', [[92, 220], [132, 220]], 'ok', { flow: true, arrow: true }), move('m', [[50, 254], [180, 254]], '1F', 'accent', 2.5), line('l', [[180, 200], [180, 158]], 'warn', { flow: true, arrow: true }), label('i', 190, 180, '割り込みで知らせる', 'warn', 13, 'start')),
        step('OS が、文字に直す', 'キーの並び方 (配列) の設定に合わせて、番号を文字に直します。「2」の文字の番号は 50 です。押したキーと出る文字の対応は、OS の側で変えられます。', path(1), cell('a', 14, 118, 44, 32, '1F', 'plain'), line('l', [[58, 134], [132, 134]], 'accent', { flow: true, arrow: true }), line('r', [[226, 134], [276, 134]], 'ok', { flow: true, arrow: true }), cell('b', 280, 118, 64, 32, '「2」 50', 'ok')),
        step('Enter で、1 行まとめて渡る', '「2」「+」「3」は、Enter を押すまで 1 行にためられます。打ち直しもできます。Enter で、待っていたソフトに「2 + 3」が渡ります。', path(2), line('l', [[180, 110], [180, 60]], 'ok', { flow: true, arrow: true }), move('m', [[180, 108], [180, 72]], '2 + 3', 'ok', 2.5), label('n', 236, 86, '読む', 'ok', 13, 'start')),
        step('文字の「2」を、数の 2 に直す', 'ソフトに届いたのは、文字の番号 50 です。「0」の番号 48 を引くと、数の 2 になります。同じように「3」も数の 3 にします。', cell('a', 30, 50, 90, 40, '「2」 50', 'accent'), label('m', 180, 70, '− 48 =', 'plain', 16), cell('b', 240, 50, 90, 40, '2', 'ok'), cell('c', 30, 140, 90, 40, '「3」 51', 'accent'), label('m2', 180, 160, '− 48 =', 'plain', 16), cell('d', 240, 140, 90, 40, '3', 'ok'), label('n', 180, 222, 'これで、足し算の回路に入れられる', 'ok')),
      ],
    },
    {
      title: '「5」を、画面に出す',
      sources: [src('Linux man-pages write(2)', 'https://man7.org/linux/man-pages/man2/write.2.html'), src('Linux man-pages pty(7)', 'https://man7.org/linux/man-pages/man7/pty.7.html'), src('Linux kernel Kernel Mode Setting', 'https://docs.kernel.org/gpu/drm-kms.html')],
      code: {
        text: `mkdir -p gantlo-pc && cat > gantlo-pc/add.c <<'C'\n#include <stdio.h>\nint main(void) {\n    int a, b;\n    scanf("%d + %d", &a, &b);\n    printf("%d\\n", a + b);\n}\nC\ndocker run --rm -v "$PWD/gantlo-pc":/w -w /w gcc:15 sh -c '\n  apt-get -qq update >/dev/null && apt-get -qq install -y strace >/dev/null 2>&1\n  gcc -O1 -o add add.c\n  echo "2 + 3" | strace -o log ./add\n  echo "--- OS への頼みごと"\n  grep -E "execve|libc.so.6|^read\\(0|^write\\(1|exit_group" log'`,
        output: '5\n--- OS への頼みごと\nexecve("./add", ["./add"], 0x7ffcf36ef280 /* 7 vars */) = 0\nopenat(AT_FDCWD, "/lib/x86_64-linux-gnu/libc.so.6", O_RDONLY|O_CLOEXEC) = 3\nread(0, "2 + 3\\n", 4096)                = 6\nwrite(1, "5\\n", 2)                      = 2\nexit_group(0)                           = ?',
        note: 'ソフトが OS に頼んだことだけを書き出しました。開く (execve)、読む (read)、書く (write)、終わる (exit_group) が見えます。',
      },
      steps: [
        step('足し算の回路が、5 を出す', 'ソフトの ADD の命令が動き、0010 と 0011 が足し算の回路を通ります。レジスターに 0101 が入りました。', ...row('a', 24, 50, 2), ...row('b', 24, 130, 3), box('f', 176, 70, 64, 76, '足す', 'accent'), line('l1', [[144, 63], [160, 63], [160, 92], [174, 92]], 'accent', { flow: true, arrow: true }), line('l2', [[144, 143], [160, 143], [160, 122], [174, 122]], 'accent', { flow: true, arrow: true }), line('l3', [[208, 146], [208, 206], [226, 206]], 'ok', { flow: true, arrow: true }), ...row('q', 230, 193, 5), label('n', 288, 238, '5', 'ok', 18, 'middle', true)),
        step('数の 5 を、文字の「5」に直す', '画面に出すのは文字です。今度は 48 を足して、文字の番号 53 にします。', cell('a', 30, 90, 90, 44, '5', 'ok'), label('m', 180, 112, '+ 48 =', 'plain', 16), cell('b', 240, 90, 90, 44, '「5」 53', 'accent'), label('x', 75, 158, '数'), label('y', 285, 158, '文字の番号')),
        step('OS に「書いて」と頼む', 'ソフトは画面にじかに触れません。システムコールで、文字の「5」を OS に渡します。OS は、文字を見せている端末のソフトへ届けます。', path(2), box('tm', 254, 112, 98, 44, '端末のソフト', 'plain'), line('l', [[180, 58], [180, 110]], 'accent', { flow: true, arrow: true }), line('r', [[226, 134], [252, 134]], 'ok', { flow: true, arrow: true }), move('m', [[180, 66], [180, 100]], '「5」', 'accent', 2)),
        step('字の形を引いて、点にする', '書体 (フォント) には、文字の番号ごとの形が入っています。形を引いて、どの点を光らせるかに直します。', cell('n', 20, 110, 70, 40, '53', 'accent'), line('l', [[90, 130], [148, 130]], 'accent', { flow: true, arrow: true }), glyph(170, 26, 31)),
        step('画面が、点の色を読んで光る', '画面の点の色は、主メモリーか、画面用のメモリーに並べて置かれます。画面の部品がそれを端から順に読み、よくある画面なら 1 秒に 60 回、描き直します。「5」が見えました。', box('fb', 14, 60, 118, 150, '点の色の表', 'plain', '0 と 1'), line('l', [[132, 135], [184, 135]], 'ok', { flow: true, arrow: true }), box('sc', 188, 30, 160, 200, '', 'accent'), label('in', 204, 58, '2 + 3', 'plain', 18, 'start', true), glyph(212, 82, 19)),
      ],
    },
    {
      title: '全部を、つなげて見る',
      sources: [src('Nand to Tetris', 'https://www.nand2tetris.org/course')],
      steps: [
        step('打ってから、出るまで', 'キーの番号が届き、割り込みで知らせが来る。OS が文字にしてソフトへ渡す。CPU が足す。OS に頼んで、画面の点が光る。いつも一瞬で終わる道です。', path(3), box('c', 268, 14, 84, 44, 'CPU で足す', 'ok'), line('x', [[226, 30], [266, 30]], 'ok', { arrow: true }), line('y', [[266, 44], [228, 44]], 'ok', { arrow: true }), line('l1', [[92, 214], [162, 214], [162, 158]], 'ok', { arrow: true }), line('l2', [[162, 112], [162, 60]], 'ok', { arrow: true }), line('l3', [[198, 58], [198, 110]], 'ok', { arrow: true }), line('l4', [[198, 156], [198, 214], [266, 214]], 'ok', { arrow: true }), move('m', [[50, 214], [162, 214], [162, 36], [198, 36], [198, 214], [300, 214]], '2 + 3', 'accent', 6)),
        step('どの層も、下の中身を知らなくてよい', '計算のソフトを書く人は、トランジスターを考えません。CPU を作る人は、何のソフトが動くかを知りません。層の間の約束だけを守るから、これほど複雑な物が動きます。', layers(4), ...[0, 1, 2, 3].map((i) => line(`c${i}`, [[180, 212 - i * 46], [180, 204 - i * 46]], 'ok', { thick: true })), label('n', 312, 138, '約束', 'ok')),
      ],
    },
  ],
};
export default animation;
