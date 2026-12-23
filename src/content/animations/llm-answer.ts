// LLM が答えを書くまで。「日本の首都は」の続きを、区切り・数・注意・確率・くり返しと追う。
// 区切り方・番号・確率・近さは、Qwen2.5-0.5B と Qwen2.5-0.5B-Instruct を手元で動かして取った値 (2026-12-23)
import { box, cell, label, line, move, src, step, type Animation, type Part, type Tone } from '../../lib/animation';

const TOKENS = [['日本の', '131888'], ['首都', '106114'], ['は', '15322']] as const;
const X = [30, 140, 250];
/** 3 つのトークンの箱 */
const tokens = (y: number, t: Tone = 'accent'): Part[] => TOKENS.map(([w], i) => box(`t${i}`, X[i], y, 80, 34, w, t));
const ids = (y: number, t: Tone = 'plain'): Part[] => TOKENS.map(([, n], i) => cell(`i${i}`, X[i], y, 80, 30, n, t));

/** 数の並び 1 本。h は棒の高さ (見た目だけの値) */
const vec = (id: string, x: number, y: number, hs: readonly number[], t: Tone = 'ok'): Part[] => hs.map((h, i) => box(`${id}${i}`, x + i * 13, y - h, 10, h, '', t));
const H0 = [[14, 30, 8, 22, 36, 12], [28, 10, 34, 16, 8, 24], [10, 18, 12, 32, 20, 8]];
const H1 = [[18, 26, 16, 24, 30, 18], [34, 30, 38, 12, 26, 32], [30, 28, 36, 34, 24, 30]];
const H2 = [[24, 20, 26, 30, 22, 28], [38, 34, 30, 20, 36, 28], [40, 14, 38, 30, 34, 12]];
const vecs = (hs: readonly (readonly number[])[], y: number, t: Tone): Part[] => hs.flatMap((h, i) => vec(`v${i}`, X[i] + 1, y, h, t));

/** 次の語の候補。横の棒の長さは確率 */
const chances = (rows: readonly (readonly [string, number])[], top: number, unit: number, y0 = 44, gap = 42): Part[] => rows.flatMap(([w, p], i): Part[] => [box(`w${i}`, 20, y0 + i * gap, 74, 30, w, i === top ? 'accent' : 'plain'), box(`b${i}`, 104, y0 + 4 + i * gap, Math.max(2, p * unit), 22, '', i === top ? 'ok' : 'dim'), label(`p${i}`, 112 + Math.max(2, p * unit), y0 + 15 + i * gap, `${p}%`, 'plain', 13, 'start', true)]);
const NEXT: [string, number][] = [['、', 15.8], ['東', 2.9], ['「', 1.9], ['どこ', 1.5], ['＿＿', 1.5]];

/** 入口から出口までの流れ */
const FLOW = ['区切る', '数にする', '見比べる', '選ぶ'];
const flow = (at: number, y = 116): Part[] => FLOW.flatMap((t, i): Part[] => [box(`f${i}`, 10 + i * 89, y, 72, 44, t, i === at ? 'accent' : i < at ? 'ok' : 'plain'), ...(i ? [line(`fl${i}`, [[-7 + i * 89, y + 22], [8 + i * 89, y + 22]], i <= at ? 'ok' : 'plain', { arrow: true })] : [])]);

const animation: Animation = {
  id: 'llm-answer',
  chapters: [
    {
      title: 'これから見る道',
      sources: [src('GPT-3 Language Models are Few-Shot Learners', 'https://arxiv.org/abs/2005.14165'), src('Qwen2.5 Technical Report', 'https://arxiv.org/abs/2412.15115')],
      steps: [
        step('質問すると、文が返ってくる', 'ChatGPT や Claude の中で働くのが、大規模言語モデル (LLM) です。質問を理解して、答えを思い出しているように見えます。中では何が起きているのでしょうか。', box('q', 130, 40, 200, 50, '日本の首都は?', 'accent'), box('a', 30, 140, 200, 50, '日本の首都は東京都です', 'ok'), label('u', 330, 26, 'あなた', 'plain', 13, 'end'), label('m', 30, 126, 'LLM', 'plain', 13, 'start')),
        step('していることは、続きを当てること', '渡された文の「次に来そうなもの」を 1 つ選びます。選んだものを文に足して、また次を当てます。これをくり返すと、文になります。', box('s', 40, 60, 190, 44, '日本の首都は', 'accent'), box('n', 240, 60, 70, 44, '?', 'warn'), box('m', 110, 170, 140, 50, 'LLM', 'accent', '次を当てる'), line('a', [[135, 104], [135, 168]], 'accent', { flow: true, arrow: true }), line('b', [[250, 195], [275, 195], [275, 106]], 'ok', { flow: true, arrow: true })),
        step('1 回分の中身を、4 つに分けて追う', '文を区切り、数にし、互いに見比べ、次を選びます。ここでは、手元の PC で動く小さなモデル (Qwen2.5-0.5B) の、本物の値を使います。', flow(-1), move('go', [[46, 190], [314, 190]], '文', 'accent', 4)),
      ],
    },
    {
      title: '文を、小さく区切る',
      sources: [src('Neural Machine Translation of Rare Words with Subword Units', 'https://arxiv.org/abs/1508.07909'), src('Qwen2.5 Technical Report', 'https://arxiv.org/abs/2412.15115')],
      steps: [
        step('文を、トークンに切る', 'LLM は、文を切れ端に分けて扱います。1 文字のことも、1 つの単語のことも、その途中のこともあります。これがトークンです。「日本の首都は」は、このモデルでは 3 つに切れました。', box('s', 60, 40, 240, 44, '日本の首都は'), line('l0', [[70, 84], [70, 128]], 'accent', { flow: true, arrow: true }), line('l1', [[180, 84], [180, 128]], 'accent', { flow: true, arrow: true }), line('l2', [[290, 84], [290, 128]], 'accent', { flow: true, arrow: true }), tokens(132)),
        step('よく出る並びほど、大きくまとまる', '切り方は、たくさんの文を数えて前もって決めます。よく一緒に出る文字を、くり返しまとめていく方法が広く使われます。だから「東京都」が「東」と「京都」に切れることもあります。', box('a', 30, 40, 110, 40, 'こんにちは', 'ok'), label('an', 160, 60, '1 つ', 'ok', 13, 'start'), box('b0', 30, 112, 50, 40, '東', 'accent'), box('b1', 86, 112, 70, 40, '京都', 'accent'), label('bn', 176, 132, '2 つ', 'accent', 13, 'start'), box('c0', 30, 184, 56, 40, 'str', 'accent'), box('c1', 92, 184, 46, 40, 'aw', 'accent'), box('c2', 144, 184, 66, 40, 'berry', 'accent'), label('cn', 228, 204, '3 つ (strawberry)', 'accent', 13, 'start')),
        step('切れ端に、番号を付ける', 'トークンには 1 つずつ番号があります。このモデルの一覧には、約 15 万個が載っています。LLM が受け取るのは文字ではなく、この番号です。だから strawberry の中の r の数は、番号を見ただけでは分かりません。', tokens(70), ...X.map((x, i) => line(`l${i}`, [[x + 40, 104], [x + 40, 148]], 'accent', { flow: true, arrow: true })), ids(152, 'ok')),
      ],
    },
    {
      title: '番号を、意味のある数の並びへ',
      sources: [src('Efficient Estimation of Word Representations in Vector Space', 'https://arxiv.org/abs/1301.3781'), src('Attention Is All You Need', 'https://arxiv.org/abs/1706.03762')],
      steps: [
        step('番号から、数の並びを引く', '番号そのものに意味はありません。番号ごとに、決まった数の並びを表から引きます。このモデルでは、1 つのトークンが 896 個の数になります。図の棒は、そのうちの数個のつもりです。', ids(30), ...X.map((x, i) => line(`l${i}`, [[x + 40, 60], [x + 40, 110]], 'accent', { flow: true, arrow: true })), vecs(H0, 170, 'ok'), label('n', 180, 214, '1 つにつき 896 個の数')),
        step('似た使われ方なら、近くに来る', 'この並びを、場所と考えます。学習を終えると、似た使われ方の言葉が近くに集まります。このモデルでは「犬と猫」が 0.33、「犬と大阪」が 0.12 でした。1 に近いほど、向きがそろっています。', line('x', [[30, 240], [330, 240]], 'dim', { arrow: true }), line('y', [[30, 240], [30, 20]], 'dim', { arrow: true }), box('d', 60, 60, 60, 32, '犬', 'ok'), box('c', 110, 110, 60, 32, '猫', 'ok'), box('o', 240, 180, 70, 32, '大阪', 'accent'), line('l', [[120, 76], [275, 76], [275, 178]], 'dim'), label('dc', 186, 122, '0.33', 'ok', 13, 'start', true), label('dt', 200, 62, '0.12', 'plain', 13, 'middle', true)),
        step('順番も、一緒に伝える', '「犬が人を追う」と「人が犬を追う」は、同じ言葉でも意味が違います。そこで、何番目かの情報も計算に混ぜます。', ...['犬', 'が', '人', 'を', '追う'].flatMap((w, i): Part[] => [box(`a${i}`, 20 + i * 65, 46, 58, 34, w, i === 0 || i === 2 ? 'accent' : 'plain'), label(`n${i}`, 49 + i * 65, 94, `${i + 1} 番目`, 'dim')]), ...['人', 'が', '犬', 'を', '追う'].flatMap((w, i): Part[] => [box(`b${i}`, 20 + i * 65, 156, 58, 34, w, i === 0 || i === 2 ? 'warn' : 'plain'), label(`m${i}`, 49 + i * 65, 204, `${i + 1} 番目`, 'dim')])),
      ],
    },
    {
      title: '互いに見比べる: 注意',
      sources: [src('Attention Is All You Need', 'https://arxiv.org/abs/1706.03762')],
      code: {
        text: `python3 - <<'PY'\nimport math\nwords = ["彼女は", "本を", "買って", "それを"]\nscore = [0.2, 2.6, 0.4, 1.0]                 # 「それを」と、各語の合い具合 (見本の値)\ntotal = sum(math.exp(s) for s in score)\nfor w, s in zip(words, score):\n    print(w, f"{math.exp(s) / total:.0%}")    # 合わせて 100% の割合に直す\nPY`,
        output: '彼女は 6%\n本を 71%\n買って 8%\nそれを 14%',
        note: '合い具合は、説明のために決めた値です。四捨五入のため、足すと 100% から少しずれます。',
      },
      steps: [
        step('言葉は、周りを見ないと決まらない', '「それを」だけでは、何のことか分かりません。前の「本を」を見て、初めて意味が決まります。数の並びも、周りを見て直す必要があります。', ...['彼女は', '本を', '買って', 'それを'].map((w, i) => box(`w${i}`, 12 + i * 86, 110, 78, 38, w, i === 3 ? 'warn' : 'plain')), label('q', 309, 84, 'どれのこと?', 'warn')),
        step('どれを、どのくらい見るかを決める', '「それを」と、ほかの言葉の合い具合を計算し、合わせて 100% になる割合に直します。ここでは見本の値です。「本を」がいちばん大きくなりました。この割合を、注意と呼びます。', ...([['彼女は', 6], ['本を', 71], ['買って', 8], ['それを', 14]] as const).flatMap(([w, p], i): Part[] => [line(`l${i}`, i === 3 ? [[309, 62], [309, 108]] : [[309, 62], [309, 84], [51 + i * 86, 84], [51 + i * 86, 108]], i === 1 ? 'accent' : 'dim', { flow: i === 1, thick: i === 1, arrow: true }), box(`w${i}`, 12 + i * 86, 110, 78, 38, w, i === 1 ? 'accent' : i === 3 ? 'warn' : 'plain'), label(`p${i}`, 51 + i * 86, 172, `${p}%`, i === 1 ? 'accent' : 'plain', 16, 'middle', true)]), box('me', 270, 26, 78, 36, 'それを', 'warn')),
        step('割合に応じて、中身を混ぜる', '「本を」の並びを多めに、ほかは少しだけ混ぜます。すると「それを」の並びに、本の意味が入ります。言葉が、文の中での意味に変わっていきます。', box('a', 20, 40, 78, 36, '本を', 'accent'), vec('va', 22, 126, [30, 12, 34, 20, 10, 28], 'accent'), box('b', 20, 160, 78, 36, 'それを', 'warn'), vec('vb', 22, 246, [10, 14, 8, 12, 16, 10], 'warn'), line('l1', [[110, 100], [170, 100], [170, 134], [218, 134]], 'accent', { flow: true, thick: true, arrow: true }), line('l2', [[110, 224], [170, 224], [170, 150], [218, 150]], 'warn', { flow: true, arrow: true }), vec('vc', 230, 166, [28, 14, 32, 20, 12, 26], 'ok'), label('n', 268, 194, '本の意味が入った', 'ok')),
        step('前のほうだけを見る', '「日本の首都は」では、「は」が「日本の」と「首都」を見ます。まだ書いていない先は、見られません。だから最後の言葉に、それまでの全部の意味が集まります。', tokens(110), line('a', [[290, 108], [290, 60], [70, 60], [70, 108]], 'accent', { flow: true, arrow: true }), line('b', [[280, 108], [280, 84], [180, 84], [180, 108]], 'accent', { flow: true, arrow: true }), label('n', 180, 200, '「は」に、日本と首都の意味が集まる', 'ok')),
      ],
    },
    {
      title: '同じ形を、何段も重ねる',
      sources: [src('Attention Is All You Need', 'https://arxiv.org/abs/1706.03762'), src('Qwen2.5 Technical Report', 'https://arxiv.org/abs/2412.15115'), src('Hugging Face Qwen2.5-0.5B', 'https://huggingface.co/Qwen/Qwen2.5-0.5B'), src('GPT-3 Language Models are Few-Shot Learners', 'https://arxiv.org/abs/2005.14165')],
      steps: [
        step('見比べて、1 つずつ考え直す', '1 段は 2 つの部分でできています。まず言葉どうしで見比べ、次に、言葉ごとに並びを計算し直します。もとの並びに足していくので、前の段の情報も残ります。', vecs(H0, 60, 'plain'), box('at', 24, 86, 312, 40, '見比べる (注意)', 'accent'), box('ff', 24, 146, 312, 40, '言葉ごとに計算し直す', 'warn'), line('l', [[180, 126], [180, 144]], 'plain', { arrow: true }), H1.flatMap((h, i) => vec(`o${i}`, X[i] + 1, 246, h, 'ok')), line('l2', [[180, 186], [180, 200]], 'plain')),
        step('これを、24 段くり返す', 'このモデルは、同じ形を 24 段重ねています。段ごとに数は違い、並びは少しずつ、次の言葉を当てるのに役立つ形へ変わっていきます。もっと大きなモデルは、段を増やしたり、並びを長くしたりします。', ...[0, 1, 2, 3, 4].map((i) => box(`s${i}`, 70, 214 - i * 44, 220, 34, ['1 段目', '2 段目', '3 段目', '…', '24 段目'][i], i === 4 ? 'ok' : 'accent')), move('m', [[40, 240], [40, 40]], '文', 'accent', 4)),
        step('中身は、約 4 億 9,400 万個の数', '表の数も、計算に使う数も、全部合わせると 494,032,768 個でした。これがパラメータです。2020 年の GPT-3 は 1,750 億個。この数の決め方が、LLM の賢さを決めます。', label('a', 20, 50, 'このモデル: 約 4.9 億', 'plain', 14, 'start'), box('ab', 20, 66, 1, 30, '', 'accent'), label('b', 20, 140, 'GPT-3: 1,750 億', 'plain', 14, 'start'), box('bb', 20, 156, 320, 30, '', 'ok'), label('n', 180, 226, '約 350 倍', 'ok', 18)),
      ],
    },
    {
      title: '次に来るものを、確率で出す',
      sources: [src('The Curious Case of Neural Text Degeneration', 'https://arxiv.org/abs/1904.09751'), src('Attention Is All You Need', 'https://arxiv.org/abs/1706.03762')],
      code: {
        text: `mkdir -p gantlo-llm && cat > gantlo-llm/next.py <<'P'\nimport torch\nfrom transformers import AutoModelForCausalLM, AutoTokenizer\nname = "Qwen/Qwen2.5-0.5B"\ntok, model = AutoTokenizer.from_pretrained(name), AutoModelForCausalLM.from_pretrained(name)\nids = tok("日本の首都は").input_ids\nprint([tok.decode(i) for i in ids], ids)\nwith torch.no_grad():\n    logits = model(torch.tensor([ids])).logits[0, -1]\nfor t in (1.0, 0.5, 2.0):\n    p, top = torch.softmax(logits / t, -1).topk(5)\n    print(f"温度 {t}:", "、".join(f"{tok.decode(int(i))} {x:.1%}" for x, i in zip(p, top)))\nfor _ in range(8):\n    with torch.no_grad():\n        nxt = int(model(torch.tensor([ids])).logits[0, -1].argmax())\n    ids.append(nxt)\n    print(tok.decode(ids))\nP\ndocker run --rm -e HF_HUB_DISABLE_PROGRESS_BARS=1 -v "$PWD/gantlo-llm":/w python:3.13-slim sh -c '\n  pip -q install torch --index-url https://download.pytorch.org/whl/cpu 2>/dev/null\n  pip -q install transformers 2>/dev/null\n  python /w/next.py 2>/dev/null'`,
        output: "['日本の', '首都', 'は'] [131888, 106114, 15322]\n温度 1.0: 、 15.8%、東 2.9%、「 1.9%、どこ 1.5%、____ 1.5%\n温度 0.5: 、 89.5%、東 3.1%、「 1.3%、どこ 0.8%、____ 0.8%\n温度 2.0: 、 0.4%、東 0.2%、「 0.2%、どこ 0.1%、____ 0.1%\n日本の首都は、\n日本の首都は、東\n日本の首都は、東京\n日本の首都は、東京と\n日本の首都は、東京と大阪\n日本の首都は、東京と大阪の\n日本の首都は、東京と大阪の2\n日本の首都は、東京と大阪の2つの",
        note: 'モデルと部品を合わせて 1 GB を超える物を取り寄せるので、数分かかります。部品の版で、確率の細かい所は変わることがあります。',
      },
      steps: [
        step('約 15 万個の全部に、点を付ける', '最後の言葉の並びから、一覧の全部のトークンに「次に来そうか」の点を付け、合わせて 100% の確率に直します。', vec('v', 20, 150, H2[2], 'ok'), label('vn', 58, 176, '「は」の並び'), line('l', [[104, 134], [150, 134]], 'accent', { flow: true, arrow: true }), box('all', 154, 30, 90, 210, '全部に点', 'accent', '約 15 万個'), line('m', [[244, 134], [284, 134]], 'ok', { flow: true, arrow: true }), label('p', 322, 134, '確率', 'ok', 16)),
        step('いちばんは「、」だった', '本物の値です。「日本の首都は」の次は、読点が 15.8% で 1 位。「東」は 2.9% で 2 位でした。残りは、何千もの候補に薄く散らばっています。', chances(NEXT, 0, 12)),
        step('温度で、選び方の大胆さを変える', '確率をとがらせると、いつも同じような無難な文になります。ならすと、意外な言葉も出ます。この加減を温度と呼びます。0.5 にすると「、」は 89.5%、2 にすると 0.4% でした。', ...([['温度 0.5', 89.5, 'ok'], ['温度 1', 15.8, 'accent'], ['温度 2', 0.4, 'warn']] as const).flatMap(([t, p, c], i): Part[] => [label(`t${i}`, 20, 40 + i * 76, `${t} の時の「、」`, 'plain', 13, 'start'), box(`b${i}`, 20, 52 + i * 76, Math.max(2, p * 2.7), 26, '', c), label(`p${i}`, 30 + Math.max(2, p * 2.7), 66 + i * 76, `${p}%`, 'plain', 13, 'start', true)])),
        step('くじを引いて、1 つ選ぶ', 'いつも 1 位を選ぶとは限りません。確率に応じて、くじを引くように選ぶことが多くあります。同じ質問でも答えが毎回少し違うのは、主にこのためです。', ...([['、', 128, 'accent'], ['東', 24, 'ok'], ['「', 16, 'warn'], ['ほか', 152, 'dim']] as const).map(([w, n, c], i, a) => box(`s${i}`, 20 + a.slice(0, i).reduce((s, x) => s + x[1], 0), 120, n, 50, w, c)), move('m', [[24, 90], [336, 90], [150, 90], [166, 90]], '▼', 'accent', 4), label('n', 180, 200, '当たった所の言葉を選ぶ'), label('n2', 180, 224, '(幅は、見やすく変えてあります)', 'dim')),
      ],
    },
    {
      title: '足して、また当てる',
      sources: [src('GPT-3 Language Models are Few-Shot Learners', 'https://arxiv.org/abs/2005.14165'), src('Qwen2.5 Technical Report', 'https://arxiv.org/abs/2412.15115')],
      steps: [
        step('選んだ「、」を、文に足す', '「日本の首都は、」になりました。これをもう一度、入口から通します。', box('s', 40, 50, 190, 44, '日本の首都は', 'plain'), box('n0', 236, 50, 40, 44, '、', 'ok'), box('m', 110, 160, 140, 50, 'LLM', 'accent'), line('a', [[135, 94], [135, 158]], 'accent', { flow: true, arrow: true }), line('b', [[250, 185], [256, 185], [256, 96]], 'ok', { flow: true, arrow: true })),
        step('「東」「京」と続く', '1 位を選び続けると、「東」、「京」と続きました。1 回に出るのは、1 つのトークンだけです。画面に答えが少しずつ流れて出るのは、このためです。', box('s', 10, 50, 170, 44, '日本の首都は', 'plain'), ...['、', '東', '京'].map((w, i) => box(`n${i}`, 186 + i * 46, 50, 40, 44, w, 'ok')), box('m', 110, 160, 140, 50, 'LLM', 'accent'), line('a', [[135, 94], [135, 158]], 'accent', { flow: true, arrow: true }), line('b', [[250, 185], [298, 185], [298, 96]], 'ok', { flow: true, arrow: true })),
        step('計算し終えた分は、使い回す', '毎回全部を計算し直すと、長い文ほど遅くなります。そこで、前の言葉の計算の途中を取っておき、新しい 1 つの分だけを計算する工夫が広く使われます。', ...['日本の', '首都', 'は', '、'].map((w, i) => box(`t${i}`, 14 + i * 68, 60, 62, 36, w, 'dim', undefined)), box('t4', 286, 60, 60, 36, '東', 'accent'), box('k', 14, 140, 266, 44, '取っておいた途中の計算', 'ok'), box('n', 286, 140, 60, 44, '計算', 'accent'), line('l', [[316, 96], [316, 138]], 'accent', { flow: true, arrow: true })),
        step('「終わり」が出たら、止まる', '一覧には、文の終わりを表す特別なトークンもあります。それが選ばれるか、決めておいた長さに届くと、書くのをやめます。', box('s', 14, 90, 200, 44, '日本の首都は東京都です。', 'ok'), box('e', 222, 90, 124, 44, '<|im_end|>', 'warn'), label('n', 284, 160, '終わりの印', 'warn')),
      ],
    },
    {
      title: '数の決め方: 続きを当てる練習',
      sources: [src('GPT-3 Language Models are Few-Shot Learners', 'https://arxiv.org/abs/2005.14165'), src('Training Compute-Optimal Large Language Models', 'https://arxiv.org/abs/2203.15556'), src('Qwen2.5 Technical Report', 'https://arxiv.org/abs/2412.15115')],
      steps: [
        step('初めは、でたらめ', 'パラメータは、初めはでたらめな数です。続きも、でたらめです。ここから、大量の文章を使って直していきます。', box('s', 20, 60, 160, 44, '吾輩は猫で', 'plain'), box('m', 130, 150, 100, 44, 'LLM', 'warn', undefined), line('a', [[100, 104], [100, 172], [128, 172]], 'plain', { arrow: true }), box('o', 260, 60, 80, 44, '冷蔵庫', 'warn'), line('b', [[230, 172], [300, 172], [300, 106]], 'warn', { flow: true, arrow: true })),
        step('隠した続きと、答え合わせをする', '文章の途中までを見せ、次を当てさせます。正解は、もとの文章に書いてあります。人が答えを用意しなくてよいので、桁違いの量で練習できます。', box('s', 20, 60, 160, 44, '吾輩は猫で', 'plain'), box('h', 186, 60, 70, 44, 'ある', 'ok'), label('hn', 221, 44, '正解', 'ok'), box('o', 186, 150, 70, 44, '冷蔵庫', 'warn'), label('on', 221, 212, '当てた答え', 'warn'), line('d', [[221, 106], [221, 148]], 'warn', { flow: true }), label('dn', 236, 128, 'ずれ', 'warn', 13, 'start')),
        step('ずれが減る向きに、少しだけ直す', '正解の確率が少し上がるように、全部のパラメータをほんの少しずつ動かします。どちらへ動かせばよいかは、ずれから計算できます。', line('c', [[30, 40], [80, 96], [130, 148], [190, 190], [250, 206], [320, 198]], 'plain', { thick: true }), label('y', 30, 24, 'ずれの大きさ', 'plain', 13, 'start'), move('m', [[56, 58], [105, 112], [160, 160], [250, 194]], '直す', 'accent', 5), label('n', 250, 232, 'ここを目指す', 'ok')),
        step('何兆トークン分も、くり返す', 'Qwen2.5 の報告では、事前の学習に 18 兆トークンを使いました。文法も、事実も、言い回しも、「続きを当てる」ために役立つので、数の中に染み込みます。', box('d', 14, 30, 120, 210, '大量の文章', 'plain', '18 兆トークン'), box('m', 214, 90, 132, 90, 'パラメータ', 'ok', '少しずつ変わる'), line('l', [[134, 135], [212, 135]], 'accent', { flow: true, thick: true, arrow: true }), move('w', [[134, 110], [206, 110]], '練習', 'accent', 1.6)),
      ],
    },
    {
      title: '会話できるように、仕上げる',
      sources: [src('Training language models to follow instructions with human feedback', 'https://arxiv.org/abs/2203.02155'), src('Direct Preference Optimization', 'https://arxiv.org/abs/2305.18290'), src('Constitutional AI', 'https://arxiv.org/abs/2212.08073')],
      steps: [
        step('続きを書くだけでは、相談相手にならない', '学んだだけのモデルに質問を渡すと、答えずに、似た質問を並べることもあります。文章の続きとしては、それも自然だからです。', box('q', 20, 40, 200, 44, '日本の首都は?', 'accent'), box('a', 60, 120, 260, 40, '韓国の首都は?', 'warn'), box('b', 60, 170, 260, 40, 'フランスの首都は?', 'warn'), line('l', [[40, 84], [40, 190], [58, 190]], 'warn', { arrow: true }), line('l1', [[40, 140], [58, 140]], 'warn', { arrow: true })),
        step('良い答えの手本を見せる', '人が書いた「質問と良い答え」の組で、もう一度練習します。頼まれたことに答える、という形を覚えます。', box('q', 20, 50, 150, 44, '質問', 'accent'), box('a', 20, 110, 150, 44, '良い答え', 'ok'), label('n', 95, 180, '人が書いた手本'), box('m', 240, 76, 106, 60, 'LLM', 'accent', 'まねる'), line('l', [[170, 104], [238, 104]], 'ok', { flow: true, thick: true, arrow: true })),
        step('どちらが良いかを、比べて教える', '同じ質問に 2 つ答えさせ、人が良いほうを選びます。良いとされた答えが出やすくなるように、また数を直します。人の代わりに、別の AI や規則が選ぶ方法もあります。', box('m', 14, 100, 80, 50, 'LLM', 'accent'), box('a', 150, 40, 110, 50, '答え A', 'ok'), box('b', 150, 160, 110, 50, '答え B', 'dim'), line('l1', [[94, 125], [120, 125], [120, 65], [148, 65]], 'plain', { arrow: true }), line('l2', [[94, 125], [120, 125], [120, 185], [148, 185]], 'plain', { arrow: true }), label('g', 310, 65, '良い', 'ok', 16), line('r', [[205, 40], [205, 16], [54, 16], [54, 98]], 'ok', { flow: true, arrow: true })),
        step('会話も、1 本の文にして渡す', '仕上げたモデルに渡しているのも、実は続きを当てる 1 本の文です。だれの発言かを、特別な印で区切ってあります。同じ大きさの仕上げ済みのモデルは「日本の首都は東京都です。」と答えました。', box('u', 20, 40, 320, 40, '<|im_start|>user', 'accent'), box('q', 20, 86, 320, 40, '日本の首都は?', 'accent'), box('a', 20, 142, 320, 40, '<|im_start|>assistant', 'ok'), box('n', 20, 188, 320, 40, 'ここから続きを当てる', 'warn')),
      ],
    },
    {
      title: 'なぜ、もっともらしく間違えるのか',
      sources: [src('Why Language Models Hallucinate', 'https://arxiv.org/abs/2509.04664'), src('Lost in the Middle', 'https://arxiv.org/abs/2307.03172')],
      steps: [
        step('小さなモデルは、大阪も足した', '仕上げる前の小さなモデルに、1 位だけを選ばせて続けると、「日本の首都は、東京と大阪の2つの」と書きました。文としては滑らかです。でも、事実ではありません。', box('s', 20, 60, 320, 40, '日本の首都は、東京', 'ok'), box('w', 20, 116, 320, 40, 'と大阪の2つの…', 'warn'), label('n', 180, 200, '滑らかさと、正しさは別', 'warn', 15)),
        step('選んでいるのは、ありそうな続き', 'モデルの中に「正しいか」を調べる係はいません。選ぶのは、ありそうな続きです。よく書かれた話は当たり、珍しい話や学んだ後の話は外れやすくなります。会話用の小さなモデルは、日付を聞くと「提供する能力はありません」と言いながら、「今日は2023年10月15日です」と続けました。', box('a', 20, 50, 150, 60, 'よく出る話', 'ok', '当たりやすい'), box('b', 190, 50, 150, 60, '珍しい話', 'warn', '外れやすい'), box('c', 190, 150, 150, 60, '学んだ後の話', 'warn', '今日は何日?'), box('d', 20, 150, 150, 60, '間違いの多い話', 'warn', '一緒に覚える')),
        step('「分からない」より、当てにいく', '2025 年の論文は、点の付け方にも原因があると論じます。白紙は 0 点で、当てずっぽうなら当たることもある。そういうテストで鍛えると、自信ありげに答えるようになります。', box('a', 30, 60, 140, 60, '分からない', 'dim', '0 点'), box('b', 190, 60, 140, 60, '当てずっぽう', 'accent', '当たれば 1 点'), line('l', [[260, 122], [260, 168]], 'accent', { flow: true, arrow: true }), label('n', 180, 190, 'こちらが、選ばれやすくなる', 'accent', 15)),
        step('一度に見られる長さにも、限りがある', '見渡せる量には上限があり、入りきらない分は見えません。収まっていても、長い文の真ん中の話は見落としやすい、という研究もあります。長い資料を渡す時は、要る所だけに絞ると見落としを減らせます。', ...[0, 1, 2, 3, 4, 5, 6].map((i) => box(`b${i}`, 14 + i * 48, 90, 44, 60, '', i === 0 || i === 6 ? 'ok' : i === 3 ? 'warn' : 'dim')), label('s', 36, 176, '初め', 'ok'), label('m', 180, 176, '真ん中は見落としやすい', 'warn'), label('e', 324, 176, '終わり', 'ok'), label('t', 180, 60, '一度に見渡せる長さ')),
      ],
    },
    {
      title: '外の助けを借りる',
      sources: [src('Retrieval-Augmented Generation', 'https://arxiv.org/abs/2005.11401'), src('ReAct', 'https://arxiv.org/abs/2210.03629')],
      steps: [
        step('資料を探して、一緒に渡す', '覚えていないことは、調べて渡す手があります。質問に近い資料を探し、質問と並べて渡します。モデルは、資料を見ながら続きを書きます。これを RAG と呼びます。探した資料が外れていれば、答えも外れます。', box('q', 14, 100, 80, 44, '質問', 'accent'), box('d', 140, 24, 90, 50, '資料', 'ok', '近い物を探す'), box('m', 270, 100, 76, 44, 'LLM', 'accent'), line('l1', [[54, 98], [54, 50], [138, 50]], 'accent', { flow: true, arrow: true }), line('l2', [[230, 50], [308, 50], [308, 98]], 'ok', { flow: true, arrow: true }), line('l3', [[94, 122], [268, 122]], 'accent', { flow: true, arrow: true }), label('n', 180, 200, '資料と質問を、1 本の文にして渡す', 'ok')),
        step('道具を使って、結果を足す', '計算や検索が要る時は、モデルが「この道具を、この値で使って」と書きます。実際に動かすのは、まわりのプログラムです。結果を文に足して、また続きを当てます。', box('m', 14, 100, 96, 50, 'LLM', 'accent'), box('p', 140, 100, 96, 50, 'プログラム', 'plain', '動かす役'), box('t', 266, 100, 80, 50, '道具', 'ok', '検索・計算'), line('a', [[110, 116], [138, 116]], 'accent', { flow: true, arrow: true }), line('b', [[236, 116], [264, 116]], 'accent', { flow: true, arrow: true }), line('c', [[306, 152], [306, 196], [62, 196], [62, 152]], 'ok', { flow: true, arrow: true }), label('n', 184, 214, '結果を、文に足す', 'ok')),
        step('くり返すと、仕事を進められる', '考える、道具を使う、結果を見る。次に何をするかをモデルが決めながら、この輪を回して仕事を進めるのが、AI エージェントです。中心で動いているのは、最初から最後まで「次を当てる」計算です。', box('a', 130, 24, 100, 44, '考える', 'accent'), box('b', 236, 160, 110, 44, '道具を使う', 'ok'), box('c', 14, 160, 110, 44, '結果を見る', 'warn'), line('x', [[230, 46], [291, 46], [291, 158]], 'accent', { flow: true, arrow: true }), line('y', [[236, 182], [126, 182]], 'accent', { flow: true, arrow: true }), line('z', [[69, 160], [69, 46], [128, 46]], 'accent', { flow: true, arrow: true })),
      ],
    },
    {
      title: '全部を、つなげて見る',
      sources: [src('Attention Is All You Need', 'https://arxiv.org/abs/1706.03762'), src('GPT-3 Language Models are Few-Shot Learners', 'https://arxiv.org/abs/2005.14165')],
      steps: [
        step('区切る・数にする・見比べる・選ぶ', '文をトークンに切る。数の並びにする。24 段かけて見比べ、意味を集める。次の確率を出して、1 つ選ぶ。選んだものを足して、また初めから。答えは、この輪で 1 つずつ書かれていきます。', flow(3, 90), line('b', [[313, 136], [313, 196], [46, 196], [46, 138]], 'ok', { flow: true, arrow: true }), move('m', [[46, 70], [313, 70], [313, 196], [46, 196], [46, 70]], '1 つ足す', 'accent', 6)),
        step('しくみを知って、使う', '滑らかな文が、正しいとは限りません。大事な数字や名前は、もとの資料で確かめます。資料を渡し、頼みをはっきり書けば、「ありそうな続き」は、欲しい答えに近づきます。', box('a', 30, 40, 300, 44, '資料と、はっきりした頼み', 'accent'), line('l', [[180, 84], [180, 108]], 'accent', { flow: true, arrow: true }), box('b', 110, 112, 140, 44, 'LLM', 'ok'), line('m', [[180, 156], [180, 180]], 'ok', { flow: true, arrow: true }), box('c', 30, 184, 300, 44, '人が、もとの資料で確かめる', 'warn')),
      ],
    },
  ],
};
export default animation;
