import { AlertDialog } from '@astryxdesign/core/AlertDialog';
import { Banner } from '@astryxdesign/core/Banner';
import { Button } from '@astryxdesign/core/Button';
import { Card } from '@astryxdesign/core/Card';
import { FileInput } from '@astryxdesign/core/FileInput';
import { SegmentedControl, SegmentedControlItem } from '@astryxdesign/core/SegmentedControl';
import { VStack } from '@astryxdesign/core/Stack';
import { Text } from '@astryxdesign/core/Text';
import { useCallback, useState } from 'react';
import StatusLine from '../components/StatusLine';
import { clearAllExamRuns } from '../lib/examSave';
import { downloadBlob, downloadProgress } from '../lib/download';
import { WEEKDAY_LABELS, isTime } from '../lib/icsFields';
import {
  COLOR_MODES,
  GOAL_CHOICES,
  MAX_IMPORT_BYTES,
  colorMode,
  goalXp,
  parseImport,
  progressSummary,
  replaceWithImported,
  resetProgress,
  saveProgress,
  setProfile,
  type ColorMode,
  type Progress,
} from '../lib/progress';
import { ICS_DONE, ICS_INVALID, IMPORT_DONE, IMPORT_INVALID, IMPORT_TOO_LARGE, RESET_DONE, SAVE_FAILED, colorModeSaved, goalSaved, weeklyGoalSaved, type Status } from '../lib/status';
import { SITE_NAME } from '../lib/site';
import { WIDE_QUERY, useMediaQuery } from '../lib/useMediaQuery';
import { pageHref } from '../lib/route';

type Props = { progress: Progress; updateProgress: (fn: (p: Progress) => Progress) => void };

const COLOR_MODE_LABEL: Record<ColorMode, string> = { system: '端末に合わせる', light: 'ライト', dark: 'ダーク' };

/** 結果を出すカード (学習の目標・カレンダー・画面の色・記録) */
type CardId = 'goal' | 'ics' | 'color' | 'records';

/** 操作の結果。出すカードと、ステータス行と、読めなかったときの理由 */
type Outcome = { card: CardId; status: Status; request: string; reason?: string };

/**
 * 設定の画面 (/gantlo/settings/)。クラネイと同じく、学習の目標・カレンダーに学ぶ予定を入れる・画面の色・記録の 4 つのカードに分ける。
 * 操作の結果 (ステータス行) は、操作したカードの中に出す。
 * 記録はこのブラウザ (localStorage) にだけあり、書き出しも読み込みも画面の中で済ませる (どこにも送らない)
 */
export default function Settings({ progress, updateProgress }: Props) {
  const isWide = useMediaQuery(WIDE_QUERY);
  const [file, setFile] = useState<File | null>(null);
  const [loaded, setLoaded] = useState<Progress | null>(null);
  const [outcome, setOutcome] = useState<Outcome | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  // 学ぶ予定の .ics (記録には残さない。書き出すたびに選ぶ)
  const [icsTime, setIcsTime] = useState('20:00');
  const [icsOpen, setIcsOpen] = useState(false);
  // 「予定を作る」で開いたら、押したボタンが消えるので時刻の入力欄へ移す (欄は開いたときにだけ置かれるので、置かれたときに 1 回だけ)
  const focusOnMount = useCallback((el: HTMLInputElement | null) => el?.focus(), []);
  const [icsDays, setIcsDays] = useState<number[]>([0, 1, 2, 3, 4, 5, 6]);
  const toggleDay = (d: number) => setIcsDays((ds) => (ds.includes(d) ? ds.filter((x) => x !== d) : [...ds, d].sort()));
  const exportIcs = async () => {
    if (!isTime(icsTime) || icsDays.length === 0) {
      setOutcome({ card: 'ics', status: ICS_INVALID, request: 'GET /me/calendar.ics' });
      return;
    }
    // .ics を作る処理 (時刻帯の切り替わりの計算) は押したときに読む (設定の画面を開いたときの JS に入れない)
    const { studyPlanIcs, icsFileName } = await import('../lib/ics');
    downloadBlob(new Blob([studyPlanIcs({ time: icsTime, days: icsDays, now: new Date() })], { type: 'text/calendar' }), icsFileName);
    setOutcome({ card: 'ics', status: ICS_DONE, request: 'GET /me/calendar.ics' });
  };
  const width = isWide ? undefined : '100%';
  const size = isWide ? 'md' : 'lg';

  const onFile = async (f: File | File[] | null) => {
    const one = Array.isArray(f) ? (f[0] ?? null) : f;
    setFile(one);
    setLoaded(null);
    setOutcome(null);
    if (!one) return;
    // 1 MB を超えるファイルは中身を読まずに断る
    let text = '';
    if (one.size <= MAX_IMPORT_BYTES) {
      try {
        text = await one.text();
      } catch {
        setOutcome({ card: 'records', status: IMPORT_INVALID, request: 'PUT /me', reason: 'ファイルを読めませんでした。' });
        return;
      }
    }
    const r = parseImport(text, one.size);
    if (!r.ok) {
      setOutcome({ card: 'records', status: r.code === 413 ? IMPORT_TOO_LARGE : IMPORT_INVALID, request: 'PUT /me', reason: r.reason });
      return;
    }
    setLoaded(r.progress);
  };

  const replace = () => {
    if (!loaded) return;
    const next = replaceWithImported(progress, loaded);
    // 保存できない環境では置き換えない (画面だけ変わって、読み直すと消える、を避ける)
    if (!saveProgress(next)) {
      setOutcome({ card: 'records', status: SAVE_FAILED, request: 'PUT /me' });
      setLoaded(null);
      return;
    }
    updateProgress(() => next);
    setFile(null);
    setLoaded(null);
    setOutcome({ card: 'records', status: IMPORT_DONE, request: 'PUT /me' });
  };

  /** 操作したカードの中に出すステータス行。読み上げのため、入れ物 (aria-live) は最初から置いておく */
  const outcomeIn = (card: CardId) => (
    <div aria-live="polite" className="settings__live">
      {outcome?.card === card && (
        <div className="settings__outcome" data-status={outcome.status.code}>
          <StatusLine status={outcome.status} request={outcome.request} />
          {outcome.reason && <Text>{outcome.reason}</Text>}
        </div>
      )}
    </div>
  );
  // 狭い画面はカードの余白を詰める (週の目標の「なし・1〜7」の 8 つを 1 列で 1 つ 40px 以上にするため)
  const pad = isWide ? 4 : 2;

  return (
    <div className="page settings">
      <VStack gap={1}>
        <Text type="supporting">{SITE_NAME}</Text>
        <h1 className="page__title">設定</h1>
      </VStack>

      <Card className="settings__card" padding={pad}>
        <section className="settings__section" aria-labelledby="settings-goal">
          <h2 id="settings-goal" className="settings__title">
            学習の目標
          </h2>
          <VStack gap={2}>
            <h3 className="settings__subtitle">1 日の目標</h3>
            <SegmentedControl
              label="1 日の目標 XP"
              layout="fill"
              value={String(goalXp(progress))}
              onChange={(v) => {
                updateProgress((p) => setProfile(p, { dailyGoalXp: Number(v) }));
                setOutcome({ card: 'goal', status: goalSaved(Number(v)), request: 'PATCH /me/profile' });
              }}
            >
              {GOAL_CHOICES.map((g) => (
                <SegmentedControlItem key={g} value={String(g)} label={`${g} XP`} />
              ))}
            </SegmentedControl>
            <Text type="supporting"><a href={pageHref('progress')}>進捗</a>の X-Today-XP に、今日の XP と目標が出ます。1 問正解で 3 XP、実習で 10 XP です。</Text>
          </VStack>
          <VStack gap={2}>
            <h3 className="settings__subtitle">週の目標</h3>
            {/* 「なし」を選ぶと目標を外す (既定は無し) */}
            <SegmentedControl
              className="settings__week"
              label="週に学ぶ日の数 (日)"
              layout="fill"
              value={String(progress.profile?.weeklyGoalDays ?? 0)}
              onChange={(v) => {
                const days = Number(v) || undefined;
                updateProgress((p) => setProfile(p, { weeklyGoalDays: days }));
                setOutcome({ card: 'goal', status: weeklyGoalSaved(days ?? null), request: 'PATCH /me/profile' });
              }}
            >
              <SegmentedControlItem value="0" label="なし" />
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <SegmentedControlItem key={d} value={String(d)} label={String(d)} />
              ))}
            </SegmentedControl>
            <Text type="supporting">
              週に何日学ぶかの目標です (週は月曜から)。<a href={pageHref('progress')}>進捗</a>の X-Weekly-Target に、今週学んだ日と目標が出ます。学んだ日は、レッスン・復習・模擬試験を終えた日です。
            </Text>
          </VStack>
          {outcomeIn('goal')}
        </section>
      </Card>

      <Card className="settings__card" padding={pad}>
        <section className="settings__section" aria-labelledby="settings-ics">
          <h2 id="settings-ics" className="settings__title">
            カレンダーに学ぶ予定を入れる
          </h2>
          <Text type="supporting">
            決まった時刻と曜日に 15 分の予定を繰り返す .ics のファイルを作ります。カレンダーのアプリで開くと予定に入ります。時刻はこの端末の時刻帯で書きます。中身はサイトの URL と短い文だけで、記録は入れません。
          </Text>
          {icsOpen ? (
            <>
              <p className="plan__field">
                <label htmlFor="settings-ics-time">時刻</label>
                <input id="settings-ics-time" ref={focusOnMount} type="time" value={icsTime} onChange={(e) => setIcsTime(e.target.value)} />
              </p>
              <fieldset className="settings__days">
                <legend>曜日 (全部なら毎日)</legend>
                {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                  <label key={d} className="settings__day">
                    <input type="checkbox" checked={icsDays.includes(d)} onChange={() => toggleDay(d)} />
                    {WEEKDAY_LABELS[d]}
                  </label>
                ))}
              </fieldset>
              <p className="settings__row">
                <Button label="GET 予定を書き出す (.ics)" onClick={exportIcs} width={width} size={size} />
              </p>
            </>
          ) : (
            <p className="settings__row">
              <Button label="予定を作る" onClick={() => setIcsOpen(true)} width={width} size={size} />
            </p>
          )}
          {outcomeIn('ics')}
        </section>
      </Card>

      <Card className="settings__card" padding={pad}>
        <section className="settings__section" aria-labelledby="settings-color">
          <h2 id="settings-color" className="settings__title">
            画面の色
          </h2>
          <SegmentedControl
            className="settings__color"
            label="画面の色"
            layout="fill"
            value={colorMode(progress)}
            onChange={(v) => {
              const mode = v as ColorMode;
              updateProgress((p) => setProfile(p, { colorMode: mode }));
              setOutcome({ card: 'color', status: colorModeSaved(COLOR_MODE_LABEL[mode]), request: 'PATCH /me/profile' });
            }}
          >
            {COLOR_MODES.map((m) => (
              <SegmentedControlItem key={m} value={m} label={COLOR_MODE_LABEL[m]} />
            ))}
          </SegmentedControl>
          <Text type="supporting">このブラウザの記録に残ります。端末に合わせると、OS のライト・ダークの設定に従います。</Text>
          {outcomeIn('color')}
        </section>
      </Card>

      <Card className="settings__card" padding={pad}>
        <section className="settings__section" aria-labelledby="settings-records">
          <h2 id="settings-records" className="settings__title">
            記録
          </h2>
          <Text type="supporting">{progressSummary(progress)}</Text>
          <Text type="supporting">
            記録はこのブラウザ (localStorage) にだけあります。端末を変えるときは、書き出したファイルを新しい端末で読み込みます。
          </Text>
          <p className="settings__row">
            <Button label="GET 記録を書き出す (JSON)" onClick={() => downloadProgress(progress, new Date())} width={width} size={size} />
          </p>
          <FileInput
            label="記録を読み込む"
            description="gantlo で書き出した JSON のファイル (1 MB まで)。読み込む前に中身を確かめます"
            mode="input"
            value={file}
            onChange={onFile}
            accept=".json,application/json"
            width="100%"
          />
          {loaded && (
            <Banner
              className="settings__confirm"
              status="warning"
              title="今の記録を、読み込んだ記録で置き換えますか?"
              description={`読み込んだ記録: ${progressSummary(loaded)}`}
              collapsible={false}
              endContent={
                <p className="settings__row">
                  <Button label="やめる" onClick={() => onFile(null)} width={width} size={size} />
                  <Button variant="primary" label="PUT 置き換える" onClick={replace} width={width} size={size} />
                </p>
              }
            />
          )}
          {outcomeIn('records')}
          <p className="settings__row">
            <Button variant="destructive" label="DELETE 記録を消す" onClick={() => setConfirmReset(true)} width={width} size={size} />
          </p>
        </section>
      </Card>

      <AlertDialog
        isOpen={confirmReset}
        onOpenChange={setConfirmReset}
        title="記録を消しますか?"
        description="完了したレッスン・XP・連続日数・問題ごとの正誤と復習の予定・模擬試験の回 (解いている途中の回も) を消します。1 日の目標と計画と画面の色は残ります。消す前に書き出しておくと、あとで読み込んで戻せます。"
        actionLabel="消す"
        actionVariant="destructive"
        cancelLabel="やめる"
        onAction={() => {
          updateProgress((p) => resetProgress(p));
          // 模擬試験の解いている途中の回 (別のキー。全部の試験) も消す
          clearAllExamRuns();
          setConfirmReset(false);
          setOutcome({ card: 'records', status: RESET_DONE, request: 'DELETE /me' });
        }}
      />
    </div>
  );
}
