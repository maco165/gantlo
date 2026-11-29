import { CheckboxList, CheckboxListItem } from '@astryxdesign/core/CheckboxList';
import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextArea } from '@astryxdesign/core/TextArea';
import { useState } from 'react';
import type { FreeQuestion } from '../content/types';
import { XP_PER_CORRECT, gradeFree } from '../lib/grade';
import { RETRY_AFTER_SECONDS, choiceStatus, type Status } from '../lib/status';
import AnswerResponse, { sourceHeaders } from './AnswerResponse';
import AskAi from './AskAi';
import ReportIssue from './ReportIssue';
import { ActionArea, PrimaryAction, QuestionHead } from './QuestionFrame';
import { KIND_LABELS } from '../lib/questionKind';

/** AI に聞く文に入れる、自分の答えの字数 (コードポイント) の上限 */
export const FREE_PICKED_MAX = 300;

/**
 * 記述と自己採点。仕様を読んで書き (write)、模範解答を見て観点に印を付け (check)、送ると採点する (done)。
 * 必須の観点を全部チェックしたら正解で、記録と復習は 4 択と同じに入る。書いた文はどこにも残さない
 */
export default function FreeQuestionView({
  question,
  head,
  request,
  onChecked,
  nextLabel,
  onNext,
}: {
  question: FreeQuestion;
  head: string;
  request: string;
  onChecked: (correct: boolean, status: Status) => void;
  nextLabel: string;
  onNext: () => void;
}) {
  const [text, setText] = useState('');
  const [phase, setPhase] = useState<'write' | 'check' | 'done'>('write');
  const [checkedIds, setCheckedIds] = useState<string[]>([]);
  const [result, setResult] = useState<{ correct: boolean; missing: string[] } | null>(null);
  const written = text.trim() !== '';

  const reveal = () => {
    if (phase === 'write' && written) setPhase('check');
  };
  const submit = () => {
    if (phase !== 'check') return;
    const r = gradeFree(question, checkedIds);
    setResult(r);
    setPhase('done');
    onChecked(r.correct, choiceStatus(r.correct));
  };

  return (
    <VStack gap={5}>
      <QuestionHead kind={`${KIND_LABELS.free} · 自己採点 · ${head}`} prompt={question.prompt} />

      <div className="free-spec" data-testid="free-spec">
        <Text type="supporting">仕様</Text>
        <Text>{question.spec}</Text>
      </div>
      {question.code && <CodeBlock code={question.code.text} language={question.code.format} width="100%" size="sm" hasCopyButton={false} />}

      <TextArea
        label="自分の答え"
        description="観点やテストケースを書き出します。書いた文はこの画面の中だけで、記録には残りません"
        value={text}
        onChange={setText}
        rows={6}
        isReadOnly={phase !== 'write'}
        width="100%"
      />

      {phase !== 'write' && (
        <>
          <div className="free-model" data-testid="free-model">
            <Text weight="bold">模範解答</Text>
            <Text>{question.modelAnswer}</Text>
          </div>
          <CheckboxList
            label="自分の答えに入っていた観点"
            description="入っていた観点に印を付けます。必須の観点が全部入っていれば正解です"
            value={checkedIds}
            onChange={setCheckedIds}
            hasDividers
            isReadOnly={phase === 'done'}
          >
            {question.checklist.map((c) => (
              <CheckboxListItem
                key={c.id}
                value={c.id}
                align="first-line"
                label={<Text>{c.text}</Text>}
                description={c.required ? '必須' : '加点 (正誤には入らない)'}
              />
            ))}
          </CheckboxList>
        </>
      )}

      <ActionArea>
        {phase === 'write' && (
          <>
            <PrimaryAction label="GET 模範解答を見る" onClick={reveal} isDisabled={!written} />
            <AskAi question={question} />
          </>
        )}
        {phase === 'check' && <PrimaryAction label="POST 自己採点を送る" onClick={submit} />}
        {phase === 'done' && result && (
          <>
            <AnswerResponse
              status={choiceStatus(result.correct)}
              request={request}
              headers={[
                ...(result.correct
                  ? [{ name: 'X-XP', value: `+${XP_PER_CORRECT}`, ja: 'この問題で得た XP' }]
                  : [
                      { name: 'X-Missing', value: String(result.missing.length), ja: '入っていなかった必須の観点の数' },
                      { name: 'Retry-After', value: String(RETRY_AFTER_SECONDS), ja: '明日の復習に入ります (1 日 = 86400 秒)' },
                    ]),
                ...sourceHeaders(question.sources),
              ]}
            >
              {result.missing.length > 0 && (
                <div className="wrong-note" data-testid="free-missing">
                  <Text weight="bold">入っていなかった必須の観点</Text>
                  <ul>
                    {result.missing.map((m) => (
                      <li key={m}>
                        <Text>{m}</Text>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <Text>{question.explanation}</Text>
            </AnswerResponse>
            <PrimaryAction label={nextLabel} onClick={onNext} />
            {/* 書いた文が長いと AI に聞く文の模範解答と依頼が 1500 字で切れるので、自分の答えは頭の 300 字だけ渡す (絵文字が割れて URI にできなくならないよう、コードポイントで切る) */}
            <AskAi question={question} answered={{ picked: Array.from(text.trim()).slice(0, FREE_PICKED_MAX).join(''), correct: result.correct }} />
            <ReportIssue questionId={question.id} />
          </>
        )}
      </ActionArea>
    </VStack>
  );
}
