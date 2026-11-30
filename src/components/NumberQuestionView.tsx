import { CodeBlock } from '@astryxdesign/core/CodeBlock';
import { HStack, VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { TextInput } from '@astryxdesign/core/TextInput';
import { useState } from 'react';
import type { NumberQuestion, WrongNumber } from '../content/types';
import { XP_PER_CORRECT, gradeNumber } from '../lib/grade';
import { NUMBER_INVALID, RETRY_AFTER_SECONDS, choiceStatus, type Status } from '../lib/status';
import AnswerResponse, { sourceHeaders } from './AnswerResponse';
import AskAi from './AskAi';
import ReportIssue from './ReportIssue';
import { ActionArea, EXAM_SUBMIT_LABEL, PrimaryAction, QuestionHead } from './QuestionFrame';
import { KIND_LABELS } from '../lib/questionKind';

/** 数値入力。整数 1 つを答える。整数として読めない答えは採点せず 422 を出して打ち直してもらう */
export default function NumberQuestionView({
  question,
  head,
  request,
  onChecked,
  nextLabel,
  onNext,
  isExam = false,
}: {
  question: NumberQuestion;
  head: string;
  request: string;
  onChecked: (correct: boolean, status: Status) => void;
  nextLabel: string;
  onNext: () => void;
  /**
   * 模擬試験の時は true: 答えを送っても正誤を見せず (onChecked だけ呼び、次へは呼ぶ側が進める)、AI に聞くリンクも出さない。
   * 整数として読めない答えは、模擬試験でも採点せずに 422 を出して打ち直してもらう
   */
  isExam?: boolean;
}) {
  const [value, setValue] = useState('');
  const [result, setResult] = useState<{ correct: boolean; wrong?: WrongNumber } | null>(null);
  const [invalid, setInvalid] = useState(false);
  const checked = result !== null;
  const expected = `${question.answer}${question.unit ?? ''}`;

  const check = () => {
    if (checked || value.trim() === '') return;
    const r = gradeNumber(question, value);
    if (r === null) {
      setInvalid(true);
      return;
    }
    setInvalid(false);
    if (isExam) {
      onChecked(r.correct, choiceStatus(r.correct));
      return;
    }
    setResult(r);
    onChecked(r.correct, choiceStatus(r.correct));
  };

  return (
    <VStack gap={5}>
      <QuestionHead kind={`${KIND_LABELS.number} · ${head}`} prompt={question.prompt} />

      {question.code && <CodeBlock code={question.code.text} language={question.code.format} width="100%" size="sm" hasCopyButton={false} />}

      <HStack gap={2} vAlign="center">
        <TextInput
          label="答え (整数)"
          isLabelHidden
          value={value}
          onChange={(v) => {
            setValue(v);
            if (invalid) setInvalid(false);
          }}
          onEnter={check}
          isReadOnly={checked}
          inputMode="numeric"
          enterKeyHint="send"
          autoComplete="off"
          placeholder="____"
          width="10rem"
          status={
            invalid
              ? { type: 'error', message: `${NUMBER_INVALID.code} ${NUMBER_INVALID.reason}: ${NUMBER_INVALID.ja}` }
              : checked
                ? { type: result.correct ? 'success' : 'error' }
                : undefined
          }
        />
        {question.unit && <Text>{question.unit}</Text>}
      </HStack>

      <ActionArea>
        {!checked ? (
          <>
            <PrimaryAction label={isExam ? EXAM_SUBMIT_LABEL : 'POST 答えを送る'} onClick={check} isDisabled={value.trim() === ''} />
            {!isExam && <AskAi question={question} />}
          </>
        ) : (
          <>
            <AnswerResponse
              status={choiceStatus(result.correct)}
              request={request}
              headers={[
                ...(result.correct
                  ? [{ name: 'X-XP', value: `+${XP_PER_CORRECT}`, ja: 'この問題で得た XP' }]
                  : [
                      { name: 'X-Expected', value: expected, ja: '正しい答え' },
                      { name: 'Retry-After', value: String(RETRY_AFTER_SECONDS), ja: '明日の復習に入ります (1 日 = 86400 秒)' },
                    ]),
                ...sourceHeaders(question.sources),
              ]}
            >
              {result.wrong && (
                <p className="wrong-note" data-testid="wrong-note">
                  <Text weight="bold">
                    <code>{`${result.wrong.answer}${question.unit ?? ''}`}</code> が違う理由
                  </Text>{' '}
                  <Text>{result.wrong.why}</Text>
                </p>
              )}
              <Text>{question.explanation}</Text>
            </AnswerResponse>
            <PrimaryAction label={nextLabel} onClick={onNext} />
            <AskAi question={question} answered={{ picked: value.trim(), correct: result.correct }} />
            <ReportIssue questionId={question.id} />
          </>
        )}
      </ActionArea>
    </VStack>
  );
}
