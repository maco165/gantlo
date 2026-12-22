// 検索してサイトが開くまで。手元のパソコン・ルーター・DNS・サーバーの行き来を追う
import { box, cell, label, line, move, src, step, type Animation, type Part, type Point, type Tone } from '../../lib/animation';

// 地図の場所はどの章でも同じにする (同じ物が同じ所にあると、道を覚えやすい)
const PC: Point = [44, 135];
const RT: Point = [130, 135];
const ISP: Point = [220, 135];
const DNS: Point = [220, 40];
const GOO: Point = [314, 78];
const SITE: Point = [314, 200];
const NODES = { pc: [PC, 'パソコン'], rt: [RT, 'ルーター'], isp: [ISP, '回線の会社'], dns: [DNS, 'DNS'], goo: [GOO, 'Google'], site: [SITE, 'サイト'] } as const;
type NodeId = keyof typeof NODES;
const WIRES: [string, Point[]][] = [['a', [PC, RT]], ['b', [RT, ISP]], ['c', [ISP, DNS]], ['d', [ISP, GOO]], ['e', [ISP, SITE]]];
/** 地図。on の物を目立たせ、hide の物は出さない */
const map = (on: NodeId[] = [], hide: NodeId[] = []): Part[] => [
  ...WIRES.filter(([id]) => !hide.some((h) => ({ pc: 'a', rt: 'a', isp: 'b', dns: 'c', goo: 'd', site: 'e' })[h] === id)).map(([id, p]) => line(`w${id}`, p, 'dim')),
  ...(Object.keys(NODES) as NodeId[]).filter((n) => !hide.includes(n)).map((n) => {
    const [[x, y], t] = NODES[n];
    const w = n === 'isp' ? 78 : 70;
    return box(n, x - w / 2, y - 19, w, 38, t, on.includes(n) ? 'accent' : 'plain');
  }),
];
const back = (p: readonly Point[]) => [...p].reverse();
const TO_DNS: Point[] = [PC, RT, ISP, DNS];
const TO_GOO: Point[] = [PC, RT, ISP, GOO];
const TO_SITE: Point[] = [PC, RT, ISP, SITE];
/** 包みの道。着いた先の名前を隠さないよう、箱の下を通す */
const ride = (p: readonly Point[]) => p.map(([x, y]): Point => [Math.max(56, Math.min(304, x)), y + 31]);

/** ブラウザの窓。url は上の欄の字 */
const win = (url: string, ...inner: (Part | readonly Part[])[]): Part[] => [box('win', 14, 10, 332, 250, '', 'plain'), box('bar', 26, 20, 308, 30, '', 'dim'), label('url', 36, 36, url, 'plain', 13, 'start', true), ...(inner.flat() as Part[])];

/** 2 者のやり取り。i 番目まで済んだ */
const talk = (right: string, msgs: readonly (readonly [string, boolean])[]): Part[] => [
  box('l', 10, 10, 90, 34, 'パソコン', 'accent'),
  box('r', 260, 10, 90, 34, right, 'accent'),
  line('ll', [[55, 44], [55, 258]], 'dim'),
  line('rl', [[305, 44], [305, 258]], 'dim'),
  ...msgs.flatMap(([t, toRight], i): Part[] => {
    const y = 84 + i * 44;
    const now = i === msgs.length - 1;
    return [label(`m${i}`, 180, y - 13, t, now ? 'accent' : 'plain'), line(`a${i}`, toRight ? [[57, y], [303, y]] : [[303, y], [57, y]], now ? 'accent' : 'ok', { arrow: true, flow: now })];
  }),
];
const SHAKE = [['つないでいい? (SYN)', true], ['いいよ。こっちも? (SYN・ACK)', false], ['いいよ (ACK)', true]] as const;

/** 封筒 (パケット) の表書き */
const envelope = (from: string, to: string, t: Tone): Part[] => [box('env', 60, 176, 240, 76, '', t), label('ef', 74, 198, '差出', 'plain', 13, 'start'), cell('from', 118, 184, 168, 28, from, t), label('et', 74, 232, '宛先', 'plain', 13, 'start'), cell('to', 118, 218, 168, 28, to, 'plain')];
const road: Part[] = map([], ['dns', 'site']).map((p) => (p.k === 'box' ? { ...p, y: p.id === 'goo' ? 60 : 60 } : p.k === 'line' ? { ...p, points: p.points.map(([x]): Point => [x, 79]) } : p));

/** DOM の木 */
const TREE: [string, number, number, string, string?][] = [['html', 140, 60, 'html'], ['body', 140, 112, 'body', 'html'], ['h1', 60, 172, 'h1', 'body'], ['form', 140, 172, 'form', 'body'], ['img', 220, 172, 'img', 'body']];
const tree = (x0: number, t: Tone): Part[] => [...TREE.filter((n) => n[4]).map(([id, x, y, , p]) => ((q) => line(`t${id}`, [[x + x0, q[2] + 30], [x + x0, y]].map(([a, b], i): Point => (i ? [a, b] : [q[1] + x0, b])), t))(TREE.find((n) => n[0] === p)!)), ...TREE.map(([id, x, y, name]) => cell(`n${id}`, x + x0 - 30, y, 60, 30, name, t))];

const PAGE: Part[] = [box('img', 120, 78, 120, 46, '絵', 'ok'), box('q', 60, 142, 240, 32, '検索の言葉', 'plain'), box('btn', 140, 190, 80, 30, '検索', 'accent')];
const RESULTS = ['ねこの飼い方', 'ねこの病気', 'ねこの写真'];
const results = (on: number): Part[] => RESULTS.map((t, i) => box(`r${i}`, 34, 68 + i * 62, 292, 50, t, i === on ? 'accent' : 'plain', `www.example.${['com', 'net', 'org'][i]}`));

const TIMES: [string, number][] = [['DNS に聞く', 11], ['TCP でつなぐ', 9], ['TLS で鍵を決める', 63], ['頼んで待つ', 101], ['HTML をもらう', 19]];
const SECOND = [3, 9, 31, 88, 22];
const bars = (ms: number[], t: Tone): Part[] => {
  let sum = 0;
  return TIMES.flatMap(([name], i): Part[] => {
    const x = 130 + sum;
    sum += ms[i];
    return [label(`n${i}`, 8, 36 + i * 40, name, 'plain', 13, 'start'), box(`b${i}`, x, 24 + i * 40, Math.max(3, ms[i]), 24, '', t), label(`v${i}`, x + (i > 2 ? -6 : ms[i] + 6), 37 + i * 40, String(ms[i]), 'plain', 13, i > 2 ? 'end' : 'start', true)];
  });
};

const animation: Animation = {
  id: 'search-to-page',
  chapters: [
    {
      title: '登場するもの',
      sources: [src('MDN How browsers work', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work')],
      steps: [
        step('出発点は、手元のパソコン', 'ブラウザで Google を開き、検索して、見つけたサイトを開きます。この間に、何がどこを通るのかを追いかけます。', map(['pc'], ['rt', 'isp', 'dns', 'goo', 'site'])),
        step('家の出口が、ルーター', '家の中の機械は、まずルーターにつながります。ルーターは、回線の会社を通して、外のインターネットへつなぎます。', map(['rt', 'isp'], ['dns', 'goo', 'site'])),
        step('外には、役目の違うコンピューターがいる', 'DNS は、名前から住所を教えます。Google は検索の答えを返します。開きたいサイトも、別の場所のコンピューターが持っています。頼みに答える側を、サーバーと呼びます。', map(['dns', 'goo', 'site'])),
        step('運ばれるのは、小さな包み', 'データは、小さな包み (パケット) に分けて送ります。包みが何台もの機械を渡っていき、返事も包みで戻ります。', map(), move('go', ride(TO_GOO), '頼み', 'accent', 4), move('re', ride(back(TO_SITE)), '返事', 'ok', 5)),
      ],
    },
    {
      title: 'URL を打つ',
      sources: [src('RFC 3986 3', 'https://www.rfc-editor.org/rfc/rfc3986#section-3'), src('RFC 9110 4.2.2', 'https://www.rfc-editor.org/rfc/rfc9110#section-4.2.2')],
      steps: [
        step('ブラウザに、行き先を書く', '上の欄に URL を打って、Enter を押します。言葉を打った時は、ブラウザが検索の URL を作ってくれます。', win('https://www.google.com/', label('c', 180, 150, 'まだ、何も届いていない', 'dim'))),
        step('URL は、3 つの部分でできている', '「どう話すか」「どのサーバーか」「その中のどれか」です。最後の / は、いちばん初めのページを指します。', cell('u0', 10, 50, 76, 40, 'https', 'accent'), label('s', 98, 70, '://', 'plain', 13, 'middle', true), cell('u1', 110, 50, 170, 40, 'www.google.com', 'ok'), cell('u2', 290, 50, 50, 40, '/', 'warn'), ...([[48, 'どう話すか', 'accent'], [195, 'どのサーバーか', 'ok'], [308, 'どれか', 'warn']] as const).flatMap(([x, t, c], i): Part[] => [line(`l${i}`, [[x, 90], [x, 150]], c, { arrow: true }), label(`t${i}`, i === 2 ? 315 : x, 168, t, c)])),
        step('名前だけでは、届かない', 'インターネットの包みに書く宛先は、IP アドレスという番号です。www.google.com という名前のままでは送れません。まず、番号を調べます。', cell('n', 20, 60, 150, 40, 'www.google.com', 'accent'), line('l', [[95, 100], [95, 160]], 'accent', { flow: true, arrow: true }), box('q', 30, 162, 130, 44, '番号は?', 'warn'), box('e', 210, 100, 130, 80, '包み', 'plain', '宛先: 空'), line('x', [[162, 184], [190, 184], [190, 140], [208, 140]], 'dim', { arrow: true })),
      ],
    },
    {
      title: 'DNS に、住所を聞く',
      sources: [src('RFC 1034 3.6', 'https://www.rfc-editor.org/rfc/rfc1034#section-3.6'), src('RFC 1034 5.3.1', 'https://www.rfc-editor.org/rfc/rfc1034#section-5.3.1'), src('RFC 1034 5.3.3', 'https://www.rfc-editor.org/rfc/rfc1034#section-5.3.3'), src('MDN How browsers work', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work')],
      code: { text: 'dig +noall +answer www.google.com A', output: 'www.google.com.\t\t84\tIN\tA\t142.251.152.119\nwww.google.com.\t\t84\tIN\tA\t142.251.153.119\n(ほか 6 行)', note: '左の 84 は、覚えておいてよい残りの秒数です。番号と秒数は、試す時と場所で変わります。' },
      steps: [
        step('まず、手元のメモを見る', 'ブラウザと OS は、前に調べた番号をしばらく覚えています (キャッシュ)。あれば、外へ聞かずに済みます。今日は、まだ無いとします。', map(['pc'], ['goo', 'site']), box('memo', 10, 190, 110, 50, 'メモ', 'warn', '載っていない'), line('l', [[44, 154], [44, 188]], 'warn', { flow: true, arrow: true })),
        step('DNS のサーバーに聞く', '「www.google.com の番号は?」という包みが、ルーターと回線の会社を通って、DNS のサーバーへ行きます。多くの家では、回線の会社が用意したサーバーに聞きます。', map(['dns'], ['goo', 'site']), move('q', ride(TO_DNS), '番号は?', 'accent', 3.5)),
        step('知らなければ、上から順に聞いて回る', 'このサーバーも知らなければ、代わりに聞いて回ります。大もとが「.com の係」を、.com の係が「google.com の係」を教え、最後の係が番号を答えます。', box('me', 10, 110, 90, 48, 'DNS', 'accent', '代わりに聞く'), ...([['大もと', '.com の係は、あちら'], ['.com の係', 'google.com は、あちら'], ['google.com の係', '192.0.2.10 です']] as const).flatMap(([t, s], i): Part[] => [box(`s${i}`, 184, 18 + i * 84, 168, 56, t, i === 2 ? 'ok' : 'plain', s), line(`l${i}`, [[100, 134], [140, 134], [140, 46 + i * 84], [182, 46 + i * 84]], i === 2 ? 'ok' : 'accent', { flow: true, arrow: true })])),
        step('番号が返ってくる', 'ここでは見本の番号 192.0.2.10 とします。本物の Google の番号は、聞く場所や時で変わります。', map(['pc'], ['goo', 'site']), move('r', ride(back(TO_DNS)), '192.0.2.10', 'ok', 3.5)),
        step('しばらく、覚えておく', '番号には「何秒覚えてよいか」が付いています。その間に同じ名前を使うなら、もう聞きません。ある日に www.google.com を調べた時は、残り 84 秒でした。', map(['pc'], ['goo', 'site']), box('memo', 10, 184, 210, 64, 'www.google.com', 'ok', '192.0.2.10 (残り 84 秒)'), line('l', [[44, 154], [44, 182]], 'ok', { flow: true, arrow: true })),
      ],
    },
    {
      title: '包みが、ルーターを渡っていく',
      sources: [src('RFC 1918 3', 'https://www.rfc-editor.org/rfc/rfc1918#section-3'), src('RFC 3022 2.2', 'https://www.rfc-editor.org/rfc/rfc3022#section-2.2'), src('RFC 1812 5.2', 'https://www.rfc-editor.org/rfc/rfc1812#section-5.2')],
      steps: [
        step('包みに、差出人と宛先を書く', '宛先が分かったので、包みを作れます。差出人は、このパソコンの番号です。192.168 で始まる番号は家の中だけで使うもので、外では通じません。', road, envelope('192.168.1.10', '192.0.2.10', 'accent'), line('p', [[44, 98], [44, 214], [58, 214]], 'accent')),
        step('ルーターが、差出人を書き換える', 'ルーターは、差出人を家の外向きの番号に替えます。だれの包みだったかは、手元の表に書いておきます。この書き換えを NAT と呼びます。', road.map((p) => (p.id === 'rt' && p.k === 'box' ? { ...p, tone: 'accent' as Tone } : p)), envelope('203.0.113.5', '192.0.2.10', 'warn'), line('p', [[130, 98], [130, 174]], 'warn', { flow: true, arrow: true }), label('n', 142, 136, '書き換える', 'warn', 13, 'start')),
        step('外のルーターが、次の人へ渡す', '途中のルーターは、宛先を見て「次はあちら」と渡します。全体の道を知っている機械はいません。1 台ごとに次だけを決めて、何台も渡っていきます。', line('l0', [[76, 130], [141, 58], [231, 128], [290, 130]], 'dim'), line('l1', [[76, 130], [141, 198], [200, 198]], 'dim'), line('l2', [[172, 58], [200, 58]], 'dim'), line('l3', [[262, 198], [290, 150]], 'dim'), box('a', 10, 110, 66, 40, 'ルーター', 'ok'), ...([[110, 40], [110, 180], [200, 40], [200, 110], [200, 180]] as const).map(([x, y], i) => box(`r${i}`, x, y, 62, 36, '中継', i === 0 || i === 3 ? 'ok' : 'dim')), box('g', 290, 110, 62, 40, 'Google', 'ok'), move('m', [[43, 130], [141, 58], [231, 128], [321, 130]], '包み', 'accent', 4)),
        step('帰りは、表を見て元に戻す', '返事は、家の外向きの番号に届きます。ルーターが表を見て、宛先を 192.168.1.10 に戻します。だから、家の中の何台もが、外向きの番号 1 つを分け合えます。', road.map((p) => (p.id === 'rt' && p.k === 'box' ? { ...p, tone: 'accent' as Tone } : p)), envelope('192.0.2.10', '192.168.1.10', 'ok'), move('m', [[314, 40], [130, 40], [44, 40]], '返事', 'ok', 4)),
      ],
    },
    {
      title: 'つないで、鍵を決める',
      sources: [src('RFC 9293 3.5', 'https://www.rfc-editor.org/rfc/rfc9293#section-3.5'), src('RFC 8446 2', 'https://www.rfc-editor.org/rfc/rfc8446#section-2'), src('RFC 9000 1', 'https://www.rfc-editor.org/rfc/rfc9000#section-1')],
      steps: [
        step('「つないでいい?」と声をかける', 'いきなり用件は送りません。まず、相手がいて、話せるかを確かめます。', talk('Google', SHAKE.slice(0, 1))),
        step('互いに、聞こえるか確かめる', '相手が「いいよ、こっちも?」と返し、こちらも「いいよ」と返します。この 3 回で、行きと帰りの両方が通ると分かります。包みに番号を付けて届け直す、TCP という約束です。', talk('Google', SHAKE)),
        step('本人かを確かめ、鍵を決める', '次に TLS です。サーバーは証明書を見せて、本物の www.google.com だと示します。同時に、2 人だけの鍵を決めます。', talk('Google', [...SHAKE, ['暗号で話そう', true], ['証明書と、鍵の材料', false]].slice(-3) as [string, boolean][])),
        step('ここからは、途中の人に読めない', '用件は、鍵をかけて送ります。途中のルーターに見えるのは宛先などだけで、何を検索したかは読めません。', line('t', TO_GOO, 'ok', { thick: true, flow: true }), map(['pc', 'goo'], ['dns', 'site']), move('m', ride(TO_GOO), '鍵つき', 'ok', 4), label('n', 180, 230, '中身は、両端だけが読める', 'ok')),
        step('手順を減らした、新しいつなぎ方もある', 'QUIC は、「つなぐ」と「鍵を決める」を一度に済ませます。Google のサーバーも対応を知らせているので、実際はこちらでつながることもあります。やっていることの意味は、ここまでと同じです。', label('a', 20, 40, 'TCP と TLS', 'plain', 13, 'start'), box('a1', 20, 54, 100, 40, 'つなぐ'), box('a2', 126, 54, 110, 40, '鍵を決める'), box('a3', 242, 54, 80, 40, '用件', 'ok'), label('b', 20, 150, 'QUIC', 'plain', 13, 'start'), box('b1', 20, 164, 140, 40, 'つなぐ + 鍵', 'accent'), box('b3', 166, 164, 80, 40, '用件', 'ok'), line('t', [[20, 236], [330, 236]], 'plain', { arrow: true }), label('tt', 180, 252, '時間')),
      ],
    },
    {
      title: 'HTML を、もらってくる',
      sources: [src('RFC 9110 9.3.1', 'https://www.rfc-editor.org/rfc/rfc9110#section-9.3.1'), src('RFC 9110 15.3.1', 'https://www.rfc-editor.org/rfc/rfc9110#section-15.3.1'), src('RFC 9293 3.4', 'https://www.rfc-editor.org/rfc/rfc9293#section-3.4')],
      steps: [
        step('「初めのページをください」', 'ブラウザが、HTTP という決まった形で頼みます。GET は「ください」、/ は「初めのページ」です。', map(['pc'], ['dns', 'site']), move('m', ride(TO_GOO), 'GET /', 'accent', 3.5), box('q', 40, 196, 180, 50, 'GET /', 'accent', 'www.google.com')),
        step('サーバーが、ページを用意する', 'サーバーは、頼まれたページを組み立てます。前もって作った物を返すことも、その場で作ることもあります。', map(['goo'], ['dns', 'site']), box('h', 230, 150, 120, 90, 'HTML', 'ok', 'を組み立てる'), line('l', [[314, 98], [314, 148]], 'ok', { flow: true, arrow: true })),
        step('「200 OK」と一緒に、HTML が届く', '200 は「うまくいった」の番号です。HTML は、ページの中身を書いた文字のファイルです。', map(['pc'], ['dns', 'site']), move('m', ride(back(TO_GOO)), '200 HTML', 'ok', 3.5)),
        step('分かれて届き、順に並べ直す', 'HTML は、いくつもの包みに分かれて届きます。順番が入れ替わったり、なくなったりすることもあります。番号を見て並べ直し、足りなければ送り直してもらいます。', ...[2, 1, 4, 3].flatMap((n, i): Part[] => [box(`p${n}`, 30 + i * 78, 40, 66, 40, `包み ${n}`, 'accent'), line(`l${n}`, [[63 + i * 78, 80], [63 + (n - 1) * 78, 168]], 'plain', { arrow: true })]), ...[1, 2, 3, 4].map((n) => box(`q${n}`, 30 + (n - 1) * 78, 172, 66, 40, `包み ${n}`, 'ok')), label('a', 180, 22, '届いた順'), label('b', 180, 236, '並べ直した順', 'ok')),
      ],
    },
    {
      title: 'ブラウザが、画面に描く',
      sources: [src('MDN How browsers work', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work'), src('MDN Critical rendering path', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/Critical_rendering_path')],
      steps: [
        step('届いたのは、ただの文字', 'HTML は、< と > の印で「ここは見出し」「ここは絵」と書いた文字です。まだ、絵にも色にもなっていません。', ...['<html>', ' <body>', '  <h1>ようこそ</h1>', '  <form>…</form>', '  <img src="…">', ' </body>', '</html>'].map((t, i) => label(`t${i}`, 60, 36 + i * 33, t, 'plain', 15, 'start', true))),
        step('読みながら、木を作る', 'ブラウザは、印の入れ子を木の形にします。DOM と呼びます。全部が届くのを待たず、来た分から作り始めます。', tree(40, 'accent'), label('n', 180, 34, 'DOM', 'accent', 15)),
        step('足りない物を、追加で取りに行く', '途中で、見た目の決まり (CSS)、絵、動き (JavaScript) の URL が見つかります。それぞれを、また頼んで取ってきます。1 ページで何十回も行き来することも、よくあります。', map(['pc'], ['dns', 'site']), move('m1', ride(back(TO_GOO)), 'CSS', 'ok', 3), move('m2', ride(back(TO_GOO)), '絵', 'warn', 4.3), move('m3', ride(back(TO_GOO)), 'JavaScript', 'accent', 5.4)),
        step('木に、見た目の決まりを合わせる', 'CSS も木にして、HTML の木と合わせます。「この見出しは大きく」「これは出さない」が、部品ごとに決まります。', box('a', 14, 50, 110, 54, 'HTML の木', 'accent', '何があるか'), box('b', 14, 160, 110, 54, 'CSS の木', 'warn', 'どう見せるか'), box('c', 220, 100, 126, 60, '描く木', 'ok', '見える物だけ'), line('l1', [[124, 77], [170, 77], [170, 118], [218, 118]], 'accent', { flow: true, arrow: true }), line('l2', [[124, 187], [170, 187], [170, 142], [218, 142]], 'warn', { flow: true, arrow: true })),
        step('大きさと場所を決める', '窓の幅に合わせて、どの部品をどこに、どの大きさで置くかを計算します。窓の幅を変えると、ここからやり直します。', win('https://www.google.com/', box('img', 120, 78, 120, 46, '120 × 46', 'dim'), box('q', 60, 142, 240, 32, '240 × 32', 'dim'), box('btn', 140, 190, 80, 30, '80 × 30', 'dim'))),
        step('点に塗って、画面に出す', '最後に、色の付いた点に塗ります。検索の画面が見えました。', win('https://www.google.com/', PAGE)),
      ],
    },
    {
      title: '検索する',
      sources: [src('Google In-depth guide to how Google Search works', 'https://developers.google.com/search/docs/fundamentals/how-search-works'), src('RFC 3986 3.4', 'https://www.rfc-editor.org/rfc/rfc3986#section-3.4'), src('RFC 3986 2.1', 'https://www.rfc-editor.org/rfc/rfc3986#section-2.1')],
      steps: [
        step('言葉が、URL に入る', '「ねこ」と打って検索を押すと、言葉は URL の ? の後ろに入ります。日本語は % の付いた記号に直して送ります。つなぎ先は同じなので、多くの場合、つないだ道をそのまま使えます。', win('/search?q=ねこ', box('q', 60, 80, 240, 34, 'ねこ', 'accent'), line('l', [[180, 114], [180, 160]], 'accent', { flow: true, arrow: true }), cell('e', 40, 164, 280, 34, 'q=%E3%81%AD%E3%81%93', 'ok'))),
        step('実は、前もって集めてある', '頼まれてから世界中のページを読むのでは、間に合いません。Google のプログラム (クローラー) が、ふだんからリンクをたどってページを集めています。', line('l', [[110, 133], [207, 38], [307, 78], [217, 128], [317, 178], [207, 224]], 'dim'), box('c', 14, 108, 96, 50, 'クローラー', 'accent'), ...([[170, 20], [270, 60], [180, 110], [280, 160], [170, 206]] as const).map(([x, y], i) => box(`p${i}`, x, y, 74, 36, `ページ ${i + 1}`, 'plain')), move('m', [[110, 133], [207, 38], [307, 78], [217, 128], [317, 178], [207, 224]], '読む', 'accent', 7)),
        step('言葉から引ける、索引にする', '集めたページを調べ、どんな内容で、どの言葉が出てくるかを整理しておきます。本の後ろの索引と同じ考え方です。', ...([['ねこ', '1・4・5'], ['いぬ', '2・4'], ['写真', '3・5']] as const).flatMap(([w, p], i): Part[] => [box(`w${i}`, 30, 46 + i * 68, 100, 44, w, i === 0 ? 'accent' : 'plain'), line(`l${i}`, [[130, 68 + i * 68], [186, 68 + i * 68]], i === 0 ? 'accent' : 'plain', { flow: i === 0, arrow: true }), box(`p${i}`, 190, 46 + i * 68, 140, 44, `ページ ${p}`, i === 0 ? 'ok' : 'plain')]), label('t', 180, 22, '索引')),
        step('合うページを、役に立ちそうな順に', '索引から「ねこ」に合うページを選び、言葉との合い方、質、使う人の場所や言語など、多くの手がかりで並べます。お金を払っても、この順位は上げられないと Google は書いています。', ...([['ページ 4', 220], ['ページ 1', 170], ['ページ 5', 110]] as const).flatMap(([t, w], i): Part[] => [label(`n${i}`, 24, 62 + i * 68, String(i + 1), 'accent', 20, 'middle', true), box(`b${i}`, 48, 40 + i * 68, w, 44, t, i === 0 ? 'ok' : 'plain')]), label('h', 180, 20, '「ねこ」に合う順')),
        step('結果の HTML が届いて、描かれる', '答えも、やはり HTML です。前と同じように、木にして、並べて、塗ります。結果の 1 つずつに、別のサイトの URL が付いています。', win('/search?q=ねこ', results(-1))),
      ],
    },
    {
      title: '結果を押して、サイトを開く',
      sources: [src('RFC 9110 3.6', 'https://www.rfc-editor.org/rfc/rfc9110#section-3.6'), src('RFC 9110 3.7', 'https://www.rfc-editor.org/rfc/rfc9110#section-3.7'), src('MDN How browsers work', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work')],
      steps: [
        step('相手が、変わる', 'いちばん上の結果を押しました。行き先は www.example.com です。ここからは、Google ではなく、そのサイトのサーバーと話します。', win('/search?q=ねこ', results(0))),
        step('また、住所を聞く', '名前が違うので、番号も違います。DNS に、もう一度聞きます。見本の番号は 198.51.100.7 とします。', map(['dns']), move('q', ride(TO_DNS), '番号は?', 'accent', 3), move('r', ride(back(TO_DNS)), '198.51.100.7', 'ok', 4.4)),
        step('また、つないで頼む', '新しい相手なので、つないで、鍵を決めて、GET で頼みます。覚えた手順が、そのままくり返されます。', line('t', TO_SITE, 'ok', { flow: true, thick: true }), map(['pc', 'site']), move('m', ride(TO_SITE), 'GET', 'accent', 3.5)),
        step('サーバーの中でも、分担している', '人の多いサイトでは、入口が頼みを何台かに振り分けます。プログラムがデータベースに中身を聞き、HTML を組み立てます。小さなサイトなら、1 台で全部をこなすこともあります。', box('i', 8, 108, 70, 48, '入口', 'accent', '振り分け'), ...[0, 1, 2].map((i) => box(`a${i}`, 128, 30 + i * 80, 104, 44, 'プログラム', i === 1 ? 'accent' : 'plain')), box('d', 278, 100, 74, 64, 'データ', 'ok', 'ベース'), ...[0, 1, 2].map((i) => line(`l${i}`, [[78, 132], [100, 132], [100, 52 + i * 80], [126, 52 + i * 80]], i === 1 ? 'accent' : 'dim', { arrow: true, flow: i === 1 })), line('x', [[232, 124], [276, 124]], 'accent', { flow: true, arrow: true }), line('y', [[276, 142], [234, 142]], 'ok', { flow: true, arrow: true })),
        step('HTML が返り、サイトが開く', '届いた HTML を、ブラウザがまた画面にします。検索から、読みたいページにたどり着きました。', win('https://www.example.com/', box('h', 40, 66, 280, 40, 'ねこの飼い方', 'accent'), box('p', 40, 118, 130, 110, '絵', 'ok'), ...[0, 1, 2, 3].map((i) => line(`l${i}`, [[186, 130 + i * 28], [i === 3 ? 270 : 320, 130 + i * 28]], 'plain')))),
      ],
    },
    {
      title: 'これだけやって、どのくらい?',
      sources: [src('MDN How browsers work', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work'), src('RFC 9111 4', 'https://www.rfc-editor.org/rfc/rfc9111#section-4')],
      code: {
        text: `curl -s -o /dev/null -w '%{time_namelookup} %{time_connect} %{time_appconnect} %{time_starttransfer} %{time_total} %{size_download} %{http_code}\\n' https://www.google.com/ |\n  awk '{ printf "DNS で住所を聞く   %4.0f ミリ秒\\nTCP でつなぐ       %4.0f\\nTLS で鍵を決める   %4.0f\\n頼んで待つ         %4.0f\\nHTML を受け取る    %4.0f\\n全部で             %4.0f ミリ秒 (%d バイト、応答 %d)\\n", $1*1000, ($2-$1)*1000, ($3-$2)*1000, ($4-$3)*1000, ($5-$4)*1000, $5*1000, $6, $7 }'`,
        output: 'DNS で住所を聞く     11 ミリ秒\nTCP でつなぐ          9\nTLS で鍵を決める     63\n頼んで待つ          101\nHTML を受け取る      19\n全部で              202 ミリ秒 (91206 バイト、応答 200)',
        note: '日本の家の回線から、1 回だけ測った値です。場所・回線・時間で大きく変わります。HTML だけの時間で、絵を取ったり描いたりする時間は入っていません。',
      },
      steps: [
        step('HTML が届くまで、約 0.2 秒', '家の回線で 1 回測ると、Google の初めのページの HTML が届くまで 202 ミリ秒でした。いちばん長いのは、頼んでから最初の返事が来るまでの 101 です。', bars(TIMES.map((t) => t[1]), 'accent'), label('s', 180, 240, '合わせて 202 ミリ秒', 'accent', 15)),
        step('すぐ 2 回目は、152 ミリ秒', 'いちばん縮んだのは TLS の 32 ですが、1 回ずつの値なので、理由までは分かりません。DNS の 8 は、近くのサーバーが答えを覚えていたためと考えられます。四捨五入のため、図の数字を足すと 1 ずれます。', bars(SECOND, 'ok'), label('s', 180, 240, '合わせて 152 ミリ秒', 'ok', 15)),
        step('手元の写しがあれば、もっと速い', 'ブラウザは、絵や CSS の写しも手元に残します。期限の内なら、取りに行かずに使います。2 度目に開いたページが速い、大きな理由の 1 つです。', map(['pc'], ['dns', 'site']), box('memo', 10, 190, 130, 50, '手元の写し', 'ok', '絵・CSS'), line('l', [[44, 188], [44, 156]], 'ok', { flow: true, arrow: true }), label('n', 240, 214, '取りに行かない', 'ok')),
      ],
    },
    {
      title: '全部を、つなげて見る',
      sources: [src('MDN How browsers work', 'https://developer.mozilla.org/en-US/docs/Web/Performance/Guides/How_browsers_work')],
      steps: [
        step('聞く・つなぐ・頼む・描く', 'DNS で番号を聞く。つないで鍵を決める。頼んで HTML をもらう。木にして描く。新しい相手なら、この 4 つを初めから。同じ相手なら、頼む・描くだけで済むことが多くあります。', ...(['聞く', 'つなぐ', '頼む', '描く'] as const).flatMap((t, i): Part[] => [box(`s${i}`, 12 + i * 88, 96, 72, 60, t, 'accent', ['DNS', 'TCP・TLS', 'HTTP', '木 → 点'][i]), ...(i ? [line(`l${i}`, [[-4 + i * 88, 126], [10 + i * 88, 126]], 'accent', { arrow: true })] : [])]), line('b', [[312, 156], [312, 210], [48, 210], [48, 158]], 'ok', { flow: true, arrow: true }), label('n', 180, 228, '次のサイトへ', 'ok')),
        step('地図の上を、もう一度', 'DNS へ行って戻る。Google へ行って戻る。もう一度 DNS へ、そしてサイトへ。次に検索する時は、この包みの動きを思い浮かべてみてください。', map(['pc', 'dns', 'goo', 'site']), move('m', ride([...TO_DNS, ...back(TO_DNS), ...TO_GOO, ...back(TO_GOO), ...TO_DNS, ...back(TO_DNS), ...TO_SITE, ...back(TO_SITE)]), '包み', 'accent', 14)),
      ],
    },
  ],
};
export default animation;
