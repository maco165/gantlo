import { describe, expect, it } from 'vitest';
import { LESSONS } from '../src/content/index';
import { findWrong, gradeBlank, gradeChoice, gradeFill, gradeFree, gradeNumber, normalizeAnswer, normalizeMediaType, parseIntegerInput } from '../src/lib/grade';

describe('gradeBlank (text)', () => {
  const b = { answers: ['-I'] };

  it('前後の空白は無視する', () => {
    expect(gradeBlank(b, '  -I ')).toBe(true);
  });

  it('大文字と小文字は区別する', () => {
    expect(gradeBlank(b, '-i')).toBe(false);
    expect(gradeBlank({ answers: ['GET'] }, 'get')).toBe(false);
  });

  it('別解の配列のどれでも正解', () => {
    const multi = { answers: ['-I', '--head'] };
    expect(gradeBlank(multi, '-I')).toBe(true);
    expect(gradeBlank(multi, '--head')).toBe(true);
    expect(gradeBlank(multi, '-v')).toBe(false);
  });

  it('空は不正解', () => {
    expect(gradeBlank(b, '   ')).toBe(false);
  });

  it('間の空白の並びは 1 つとして比べる', () => {
    expect(normalizeAnswer(' -X   POST ')).toBe('-X POST');
    expect(gradeBlank({ answers: ['-X POST'] }, '-X  POST')).toBe(true);
  });
});

describe('gradeBlank (header-name と media-type)', () => {
  it('HTTP のヘッダー名は大文字と小文字を区別しない', () => {
    const b = { answers: ['Content-Type'], match: 'header-name' as const };
    expect(gradeBlank(b, 'content-type')).toBe(true);
    expect(gradeBlank(b, 'CONTENT-TYPE ')).toBe(true);
    expect(gradeBlank(b, 'Content-Length')).toBe(false);
  });

  it('メディアタイプは大文字と小文字を区別しない', () => {
    const b = { answers: ['application/json'], match: 'media-type' as const };
    expect(gradeBlank(b, 'Application/JSON')).toBe(true);
    expect(gradeBlank(b, 'text/json')).toBe(false);
  });

  it('メディアタイプの引数は名前と charset の値だけ大文字と小文字を区別しない', () => {
    const b = { answers: ['text/html; charset=utf-8'], match: 'media-type' as const };
    expect(gradeBlank(b, 'text/html;charset=UTF-8')).toBe(true);
    expect(gradeBlank(b, 'TEXT/HTML; Charset=utf-8')).toBe(true);
    expect(normalizeMediaType('multipart/form-data; Boundary=AbC')).toBe('multipart/form-data; boundary=AbC');
  });

  it('RFC 9110 8.3.1 が同じとする 4 つの形は、どれを模範にしても互いに正解', () => {
    const forms = ['text/html;charset=utf-8', 'Text/HTML;Charset="utf-8"', 'text/html; charset="utf-8"', 'text/html;charset=UTF-8'];
    for (const model of forms) {
      for (const input of forms) expect(gradeBlank({ answers: [model], match: 'media-type' }, input), `${model} / ${input}`).toBe(true);
    }
  });

  it('引用符付きの値は引用符を外し、\\ の escape を解いて比べる。引用符の中の ; では区切らない', () => {
    expect(normalizeMediaType('multipart/form-data; boundary="a\\"b"')).toBe('multipart/form-data; boundary=a"b');
    expect(normalizeMediaType('text/plain; x="a;b"; charset=UTF-8')).toBe('text/plain; x=a;b; charset=utf-8');
    // 引用符を外しても、boundary の大文字と小文字は区別する
    expect(gradeBlank({ answers: ['multipart/form-data; boundary=AbC'], match: 'media-type' }, 'multipart/form-data; boundary="abc"')).toBe(false);
  });

  it('match の無い空欄では、ヘッダー名でも区別する', () => {
    expect(gradeBlank({ answers: ['Content-Type'] }, 'content-type')).toBe(false);
  });
});

describe('gradeFill', () => {
  const q = { blanks: [{ answers: ['Content-Type'], match: 'header-name' as const }, { answers: ['application/json'], match: 'media-type' as const }] };

  it('空欄が全部合えば正解で、空欄ごとの正誤も返す', () => {
    expect(gradeFill(q, ['content-type', 'application/json'])).toEqual({ correct: true, blanks: [true, true] });
    expect(gradeFill(q, ['content-type', 'text/plain'])).toEqual({ correct: false, blanks: [true, false] });
  });

  it('答えが足りなければ、その空欄は不正解', () => {
    expect(gradeFill(q, ['Content-Type'])).toEqual({ correct: false, blanks: [true, false] });
  });
});

describe('gradeChoice', () => {
  it('正解の id だけを正解にする', () => {
    expect(gradeChoice({ answer: 'b' }, 'b')).toBe(true);
    expect(gradeChoice({ answer: 'b' }, 'a')).toBe(false);
  });
});

describe('findWrong (よくある誤答)', () => {
  const b = { answers: ['-X', '--request'], wrong: [{ answer: '-d', why: '本文を送るオプション。' }] };
  const h = { answers: ['Allow'], match: 'header-name' as const, wrong: [{ answer: 'Accept', why: '受け取れる形式のヘッダー。' }] };

  it('答えが誤答に当たれば、その誤答を返す (前後の空白は採点と同じく無視)', () => {
    expect(findWrong(b, ' -d ')?.why).toBe('本文を送るオプション。');
  });

  it('比べ方は空欄の match に従う (ヘッダー名は大文字と小文字を区別しない)', () => {
    expect(findWrong(h, 'accept')?.answer).toBe('Accept');
    expect(findWrong(b, '-D')).toBeUndefined();
  });

  it('正解・空・登録の無い答えには何も返さない', () => {
    expect(findWrong(b, '-X')).toBeUndefined();
    expect(findWrong(b, '')).toBeUndefined();
    expect(findWrong(b, '-H')).toBeUndefined();
    expect(findWrong({ answers: ['-X'] }, '-d')).toBeUndefined();
  });

  it('問題データのどの誤答も、本当の採点で不正解になり、その空欄の誤答として引ける (正解と同じ誤答が無い)', () => {
    let n = 0;
    for (const l of LESSONS)
      for (const q of l.questions) {
        if (q.kind !== 'command' && q.kind !== 'http') continue;
        q.blanks.forEach((bl, i) => {
          for (const w of bl.wrong ?? []) {
            n++;
            expect(gradeBlank(bl, w.answer), `${q.id} 空欄 ${i + 1}: ${w.answer}`).toBe(false);
            expect(findWrong(bl, w.answer), `${q.id} 空欄 ${i + 1}: ${w.answer}`).toBe(w);
          }
        });
      }
    expect(n).toBeGreaterThan(0);
  });
});

describe('parseIntegerInput と gradeNumber (数値入力)', () => {
  const q = { answer: 4, wrong: [{ answer: 2, why: '境界の値だけです。' }, { answer: 6, why: '3 値の数です。' }] };

  it('整数として読む。全角・前後の空白・符号も読み、数でないものは null', () => {
    expect(parseIntegerInput('4')).toBe(4);
    expect(parseIntegerInput(' ４ ')).toBe(4);
    expect(parseIntegerInput('-3')).toBe(-3);
    expect(parseIntegerInput('－３')).toBe(-3);
    expect(parseIntegerInput('−3')).toBe(-3); // U+2212 (数学の負の符号)
    for (const bad of ['', ' ', '4.0', '4個', 'four', '1e3', '0x4', '1 2']) expect(parseIntegerInput(bad), bad).toBeNull();
  });

  it('同じ整数なら正解。違えば不正解で、よくある誤答に当たればその why を添える', () => {
    expect(gradeNumber(q, '4')).toEqual({ correct: true });
    expect(gradeNumber(q, '０４')).toEqual({ correct: true });
    expect(gradeNumber(q, '6')).toEqual({ correct: false, wrong: q.wrong[1] });
    expect(gradeNumber(q, '5')).toEqual({ correct: false, wrong: undefined });
    expect(gradeNumber(q, 'よん')).toBeNull();
  });
});

describe('gradeFree (記述の自己採点)', () => {
  const q = {
    checklist: [
      { id: 'a', text: '観点 A', required: true },
      { id: 'b', text: '観点 B', required: true },
      { id: 'c', text: '観点 C' },
    ],
  };

  it('必須の観点を全部チェックしたときだけ正解。任意の観点は正誤に関わらない', () => {
    expect(gradeFree(q, ['a', 'b'])).toEqual({ correct: true, missing: [] });
    expect(gradeFree(q, ['a', 'b', 'c'])).toEqual({ correct: true, missing: [] });
    expect(gradeFree(q, ['a', 'c'])).toEqual({ correct: false, missing: ['観点 B'] });
    expect(gradeFree(q, [])).toEqual({ correct: false, missing: ['観点 A', '観点 B'] });
  });
});
