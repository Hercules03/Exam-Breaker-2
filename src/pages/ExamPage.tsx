import { useState, useEffect, useMemo } from 'react';
import { Play, Flag, ChevronDown, X } from 'lucide-react';
import { useExam } from '../hooks/useExam';
import { useDomains } from '../hooks/useQuestions';
import { useExamHistory } from '../hooks/useExamHistory';
import { useFlag, useFlaggedIds } from '../hooks/useFlag';
import { ExamConfig, StudySessionConfig } from '../types/index';
import { PageType } from '../App';
import LatexText from '../components/LatexText';
import QuestionExplanation from '../components/QuestionExplanation';
import { Sparkline } from '../components/Sparkline';
import { ExportService } from '../services/ExportService';
import { ReadinessService } from '../services/ReadinessService';
import { formatTime, safePercent } from '../utils/formatting';

/** A domain is only counted as passed at or above this share. */
const DOMAIN_PASS_MARK = 70;
const SCALED_PASS_MARK = 700;

interface ExamPageProps {
  onNavigate: (page: PageType, questionId?: number, domain?: string) => void;
  onSessionActiveChange?: (active: boolean) => void;
  onStartStudySession?: (config: StudySessionConfig) => void;
}

export default function ExamPage({ onNavigate, onSessionActiveChange, onStartStudySession }: ExamPageProps) {
  const exam = useExam();

  const inProgress = Boolean(exam.session && !exam.result);
  useEffect(() => {
    onSessionActiveChange?.(inProgress);
    return () => onSessionActiveChange?.(false);
  }, [inProgress, onSessionActiveChange]);

  if (exam.result) {
    return <ExamResults exam={exam} onNavigate={onNavigate} onStartStudySession={onStartStudySession} />;
  }
  if (exam.session) {
    return <ExamInProgress exam={exam} />;
  }
  return <ExamSetup exam={exam} />;
}

function computeQuestionRange(timeLimitMinutes: number): { min: number; max: number } {
  const min = Math.max(5, Math.round((timeLimitMinutes / 180) * 100));
  const max = Math.max(min + 2, Math.round((timeLimitMinutes / 180) * 150));
  return { min, max };
}

// --------------------------------------------------------------------------
// Setup
// --------------------------------------------------------------------------

function ExamSetup({ exam }: { exam: ReturnType<typeof useExam> }) {
  const { domains } = useDomains();
  const { results } = useExamHistory();
  const [timeLimit, setTimeLimit] = useState(180);
  const [domain, setDomain] = useState<string | undefined>();
  const [explanationsAtEnd, setExplanationsAtEnd] = useState(true);

  const { min, max } = computeQuestionRange(timeLimit);
  const lastResult = results[0];

  const handleStart = () => {
    const config: ExamConfig = { timeLimitMinutes: timeLimit, minQuestions: min, maxQuestions: max, domain };
    exam.startExam(config);
  };

  return (
    <div className="mx-auto max-w-2xl">
      <div className="rounded-card border border-line bg-card p-7">
        <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
          New mock exam
        </div>
        <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-ink">
          Adaptive simulation
        </h2>
        <p className="mt-3 max-w-[58ch] text-[14.5px] leading-[1.65] text-muted">
          Questions adjust to your ability as you go. The exam ends once the estimate is confident or
          the maximum is reached. You cannot return to a previous question. Pass mark is{' '}
          {SCALED_PASS_MARK} of 1000, scaled.
        </p>

        <div className="my-7 h-px bg-line-hair" />

        <div className="flex flex-col gap-7">
          <div>
            <div className="mb-3.5 flex items-baseline justify-between">
              <span className="text-sm font-semibold text-ink">Time limit</span>
              <span className="text-[13px] text-faint">
                {min}–{max} questions
              </span>
            </div>
            <div className="grid grid-cols-5 gap-2">
              {[15, 30, 60, 90, 180].map((n) => (
                <button
                  key={n}
                  onClick={() => setTimeLimit(n)}
                  className={`rounded-ctl py-2.5 text-sm font-medium transition-colors ${
                    timeLimit === n
                      ? 'border-[1.5px] border-accent-border bg-accent-wash text-accent'
                      : 'border border-line bg-card text-muted hover:border-chip-border'
                  }`}
                >
                  {n}
                </button>
              ))}
            </div>
          </div>

          {domains.length > 0 && (
            <div>
              <div className="mb-3 text-sm font-semibold text-ink">Scope</div>
              <div className="flex flex-wrap gap-2">
                <ScopeChip label="All domains" active={!domain} onClick={() => setDomain(undefined)} />
                {domains.map((d) => (
                  <ScopeChip key={d} label={d} active={domain === d} onClick={() => setDomain(d)} />
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-6 rounded-card border border-line bg-paper px-4 py-3.5">
            <div>
              <div className="text-[14px] font-medium text-ink">Show explanations at the end only</div>
              <div className="mt-0.5 text-[12.5px] text-faint">Matches real exam conditions</div>
            </div>
            <Toggle checked={explanationsAtEnd} onChange={setExplanationsAtEnd} label="Show explanations at the end only" />
          </div>
        </div>

        <div className="mt-8 flex items-center gap-4">
          <button
            onClick={handleStart}
            disabled={exam.loading}
            className="flex items-center gap-2 rounded-ctl bg-accent px-5 py-3 text-[15px] font-semibold text-white hover:bg-accent-hover disabled:bg-chip disabled:text-faint"
          >
            <Play className="h-[15px] w-[15px] fill-current" />
            {exam.loading ? 'Preparing…' : 'Begin exam'}
          </button>
          {lastResult && (
            <span className="text-[13px] text-faint">
              Last: {lastResult.catData?.scaledScore ?? `${lastResult.percentage}%`},{' '}
              {relativeDay(new Date(lastResult.completedAt))}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function ScopeChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      onClick={onClick}
      className={`rounded-ctl px-3.5 py-2 text-[13px] font-medium transition-colors ${
        active
          ? 'bg-ink-surface text-ink-inverse'
          : 'border border-line bg-card text-muted hover:border-chip-border'
      }`}
    >
      {label}
    </button>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label: string;
}) {
  return (
    <button
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={() => onChange(!checked)}
      className={`relative inline-flex h-[26px] w-[44px] flex-shrink-0 items-center rounded-full transition-colors ${
        checked ? 'bg-accent' : 'bg-chip-border'
      }`}
    >
      <span
        className={`inline-block h-[20px] w-[20px] transform rounded-full bg-white transition-transform ${
          checked ? 'translate-x-[21px]' : 'translate-x-[3px]'
        }`}
      />
    </button>
  );
}

// --------------------------------------------------------------------------
// In progress — full bleed, no navigation
// --------------------------------------------------------------------------

function ExamInProgress({ exam }: { exam: ReturnType<typeof useExam> }) {
  const {
    session,
    currentQuestion,
    timeRemaining,
    questionsAnswered,
    minQuestions,
    maxQuestions,
    selectedAnswer,
    setSelectedAnswer,
  } = exam;
  const [showQuitConfirm, setShowQuitConfirm] = useState(false);
  const flagContext = session ? `exam-${session.id}` : 'exam';
  const { isFlagged, toggle: toggleFlag } = useFlag(currentQuestion?.id ?? 0, flagContext);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if (['A', 'B', 'C', 'D'].includes(key)) {
        setSelectedAnswer(key);
      } else if (e.key === 'Enter' && selectedAnswer) {
        exam.submitAnswer(selectedAnswer);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [selectedAnswer, setSelectedAnswer, exam]);

  if (!session || !currentQuestion) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-card border border-line bg-card p-8 text-center">
        <p className="mb-6 text-muted">No questions available for this configuration.</p>
        <button
          onClick={exam.resetExam}
          className="rounded-ctl bg-accent px-5 py-2.5 text-sm font-semibold text-white"
        >
          Go back
        </button>
      </div>
    );
  }

  const questionNumber = questionsAnswered + 1;
  const progress = Math.min(100, (questionsAnswered / minQuestions) * 100);
  const options = ['A', 'B', 'C', 'D'] as const;

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="flex flex-shrink-0 items-center justify-between px-5 py-4 lg:px-9">
        <div className="flex items-baseline gap-2">
          <span className="text-[15px] font-semibold text-ink">Question {questionNumber}</span>
          <span className="text-[13px] text-faint">
            of {minQuestions}–{maxQuestions}
          </span>
        </div>
        <div className="flex items-center gap-4">
          <button
            onClick={toggleFlag}
            className={`flex items-center gap-1.5 text-[13px] ${isFlagged ? 'font-semibold text-ink' : 'text-muted'}`}
          >
            <Flag className={`h-[15px] w-[15px] ${isFlagged ? 'fill-current' : ''}`} />
            Flag
          </button>
          <span
            className={`text-[15px] font-semibold ${timeRemaining <= 120 ? 'text-alert' : 'text-ink'}`}
          >
            {formatTime(timeRemaining)}
          </span>
        </div>
      </header>

      <div className="h-[3px] flex-shrink-0 bg-line-soft">
        <div className="h-[3px] bg-ink-surface transition-[width]" style={{ width: `${progress}%` }} />
      </div>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-5 pb-8 pt-8 lg:px-9">
        <h2 className="mb-[26px] text-[19px] font-semibold leading-[1.5] text-ink lg:text-[21px]">
          <LatexText>{currentQuestion.stem}</LatexText>
        </h2>

        <div className="flex flex-col gap-2.5">
          {options.map((option) => {
            const active = selectedAnswer === option;
            return (
              <button
                key={option}
                onClick={() => setSelectedAnswer(option)}
                className={`flex w-full items-start gap-3.5 rounded-card px-4 py-[15px] text-left transition-colors ${
                  active
                    ? 'border-[1.5px] border-accent-border bg-accent-wash'
                    : 'border border-line bg-card hover:border-chip-border'
                }`}
              >
                <span
                  className={`flex h-[26px] w-[26px] flex-shrink-0 items-center justify-center rounded-[7px] text-[13px] font-semibold ${
                    active ? 'bg-accent text-white' : 'border border-chip-border bg-chip text-dim'
                  }`}
                >
                  {option}
                </span>
                <span className="flex-1 text-[15px] leading-[1.5] text-ink">
                  <LatexText>{currentQuestion[`option${option}`] as string}</LatexText>
                </span>
              </button>
            );
          })}
        </div>
      </main>

      <footer className="flex flex-shrink-0 items-center justify-between gap-4 border-t border-line-soft px-5 py-4 lg:px-9">
        <span className="hidden text-xs text-faint lg:inline">A–D to answer · Enter to submit</span>
        <div className="flex flex-1 items-center justify-end gap-3">
          <button
            onClick={() => setShowQuitConfirm(true)}
            className="rounded-ctl border border-chip-border bg-card px-4 py-2.5 text-[13px] font-medium text-muted"
          >
            End exam
          </button>
          <button
            onClick={() => selectedAnswer && exam.submitAnswer(selectedAnswer)}
            disabled={!selectedAnswer}
            className="rounded-ctl bg-accent px-5 py-2.5 text-[14px] font-semibold text-white disabled:bg-chip disabled:text-faint"
          >
            Submit and continue
          </button>
        </div>
      </footer>

      {showQuitConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-ink/40 px-5">
          <div className="w-full max-w-sm rounded-card border border-line bg-card p-6">
            <h3 className="text-[17px] font-semibold text-ink">End the exam now?</h3>
            <p className="mt-2 text-[14px] leading-[1.6] text-muted">
              You have answered {questionsAnswered} question{questionsAnswered === 1 ? '' : 's'}. The
              result will be scored on those alone.
            </p>
            <div className="mt-6 flex gap-2.5">
              <button
                onClick={() => setShowQuitConfirm(false)}
                className="flex-1 rounded-ctl border border-chip-border bg-card py-2.5 text-sm font-semibold text-ink"
              >
                Keep going
              </button>
              <button
                onClick={() => exam.finishExam('timeUp')}
                className="flex-1 rounded-ctl bg-alert py-2.5 text-sm font-semibold text-white"
              >
                End exam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// --------------------------------------------------------------------------
// Result
// --------------------------------------------------------------------------

function ExamResults({
  exam,
  onNavigate,
  onStartStudySession,
}: {
  exam: ReturnType<typeof useExam>;
  onNavigate: (page: PageType, questionId?: number, domain?: string) => void;
  onStartStudySession?: (config: StudySessionConfig) => void;
}) {
  const { result } = exam;
  const flagContext = result?.session ? `exam-${result.session.id}` : 'exam';
  const { ids: flaggedIds } = useFlaggedIds(flagContext);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [showLog, setShowLog] = useState(false);
  const [readinessDelta, setReadinessDelta] = useState<{ before: number; after: number } | null>(null);

  useEffect(() => {
    ReadinessService.snapshotWithPrevious().then(setReadinessDelta).catch(() => setReadinessDelta(null));
  }, []);

  const missedIds = useMemo(
    () => (result ? result.questionResults.filter((q) => !q.isCorrect).map((q) => q.questionId) : []),
    [result]
  );

  if (!result) return null;

  const { catData } = result;
  const flaggedCount = flaggedIds.size;
  const correctButFlagged = result.questionResults.filter(
    (qr) => qr.isCorrect && flaggedIds.has(qr.questionId)
  ).length;
  const failingDomains = result.domainBreakdown.filter(
    (d) => safePercent(d.correct, d.total) < DOMAIN_PASS_MARK
  );

  const terminationLabel = {
    confidence: 'Confident estimate',
    maxQuestions: 'Maximum reached',
    timeUp: 'Time expired',
  }[catData.terminationReason];

  const avgSeconds =
    catData.questionsAttempted > 0
      ? Math.round(
          (result.session.config.timeLimitMinutes * 60) / Math.max(1, catData.questionsAttempted)
        )
      : 0;

  const handleExport = () => {
    ExportService.downloadAsFile(buildReport(result, catData, flaggedCount, correctButFlagged), 'exam-result.md');
  };

  const handleDrillMissed = () => {
    if (missedIds.length === 0 || !onStartStudySession) return;
    onStartStudySession({ mode: 'incorrect', questionIds: missedIds, label: 'Missed in the mock' });
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            Adaptive mock · {formatDate(new Date())} · {result.session.config.timeLimitMinutes} minutes
          </div>
          <h2 className="mt-2 text-[24px] font-semibold tracking-[-0.02em] text-ink">Exam result</h2>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          <button
            onClick={handleExport}
            className="rounded-ctl border border-chip-border bg-card px-4 py-2.5 text-[13px] font-medium text-ink hover:bg-chip"
          >
            Export report
          </button>
          {missedIds.length > 0 && onStartStudySession && (
            <button
              onClick={handleDrillMissed}
              className="rounded-ctl bg-accent px-4 py-2.5 text-[13px] font-semibold text-white hover:bg-accent-hover"
            >
              Drill the {missedIds.length} you missed
            </button>
          )}
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[320px_1fr]">
        <div className="flex flex-col gap-5">
          <div className="rounded-card border border-line bg-card p-6">
            <span
              className={`inline-flex rounded-[6px] px-2.5 py-1 text-[11px] font-bold uppercase tracking-[0.06em] ${
                catData.passed ? 'bg-accent text-white' : 'bg-alert text-white'
              }`}
            >
              {catData.passed ? 'Passed' : 'Below the line'}
            </span>
            <div className="mt-3.5 flex items-end gap-1.5">
              <span className="text-[56px] font-normal leading-[0.9] tracking-[-0.04em] text-ink">
                {catData.scaledScore}
              </span>
              <span className="pb-2 text-[15px] text-faint">/ 1000</span>
            </div>
            <div className="mt-2 text-[13px] text-muted">
              {result.score} of {result.totalQuestions} correct · {result.percentage}%
            </div>

            <div className="relative mt-5 h-[5px] rounded-[3px] bg-line-soft">
              <div
                className="absolute inset-y-0 left-0 rounded-[3px] bg-ink-surface"
                style={{ width: `${Math.min(100, catData.scaledScore / 10)}%` }}
              />
              <div
                className="absolute -top-1 -bottom-1 w-[1.5px] bg-accent"
                style={{ left: `${SCALED_PASS_MARK / 10}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between text-[11px] text-faint">
              <span>0</span>
              <span className="font-semibold text-accent">{SCALED_PASS_MARK} pass</span>
              <span>1000</span>
            </div>
          </div>

          <div className="overflow-hidden rounded-card border border-line bg-card">
            <Fact label="Ended because" value={terminationLabel} />
            <Fact
              label="Questions delivered"
              value={`${catData.questionsAttempted} of ${catData.maxQuestions}`}
            />
            <Fact label="Average per question" value={`${avgSeconds}s`} />
            <Fact label="Flagged" value={String(flaggedCount)} />
            <Fact label="Correct but flagged" value={String(correctButFlagged)} last />
          </div>
        </div>

        <div className="flex flex-col gap-5">
          {catData.abilityHistory.length >= 2 && (
            <div className="rounded-card border border-line bg-card p-6">
              <div className="mb-4 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
                Ability estimate over the exam
              </div>
              <Sparkline
                values={catData.abilityHistory.map((h) => h.ability)}
                threshold={0}
                height={90}
                ariaLabel="Ability estimate across the exam"
              />
              <div className="mt-3 flex justify-between text-[11px] text-faint">
                <span>Q1</span>
                <span>dashed line = pass threshold</span>
                <span>Q{catData.abilityHistory.length}</span>
              </div>
            </div>
          )}

          {result.domainBreakdown.length > 0 && (
            <div className="overflow-hidden rounded-card border border-line bg-card">
              <div className="flex items-center justify-between border-b border-line-hair px-5 py-3.5">
                <span className="text-[14px] font-semibold text-ink">By domain</span>
                <span className="text-[12px] text-faint">pass mark {DOMAIN_PASS_MARK}% per domain</span>
              </div>
              {result.domainBreakdown.map((d) => {
                const percent = safePercent(d.correct, d.total);
                const passed = percent >= DOMAIN_PASS_MARK;
                return (
                  <div
                    key={d.domain}
                    className="grid grid-cols-[1fr_64px_52px_100px] items-center gap-2 border-b border-line-hair px-5 py-3 text-[13.5px] last:border-b-0"
                  >
                    <span className="truncate text-ink">{d.domainName || d.domain}</span>
                    <span className="text-right text-muted">
                      {d.correct}/{d.total}
                    </span>
                    <span className={`text-right ${passed ? 'text-ink' : 'text-alert font-medium'}`}>
                      {percent}%
                    </span>
                    <span className="relative h-1 justify-self-end rounded-[2px] bg-line-soft" style={{ width: 80 }}>
                      <span
                        className={`absolute inset-y-0 left-0 rounded-[2px] ${passed ? 'bg-ink-surface' : 'bg-alert'}`}
                        style={{ width: `${percent}%` }}
                      />
                      <span
                        className="absolute -top-0.5 -bottom-0.5 w-px bg-accent"
                        style={{ left: `${DOMAIN_PASS_MARK}%` }}
                      />
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          <div className="rounded-card border border-line bg-card p-5">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              What this changes
            </div>
            <p className="text-[14px] leading-[1.6] text-ink">
              {failingDomains.length > 0
                ? `${numberWord(failingDomains.length)} domain${failingDomains.length === 1 ? '' : 's'} fell below the per-domain pass mark — ${failingDomains.map((d) => d.domainName || d.domain).join(', ')}. `
                : 'Every domain cleared its pass mark. '}
              {correctButFlagged > 0 &&
                `${correctButFlagged} correct answer${correctButFlagged === 1 ? ' was' : 's were'} flagged as a guess, so the true score is likely lower. `}
              {readinessDelta &&
                (readinessDelta.after === readinessDelta.before
                  ? `Readiness holds at ${readinessDelta.after}.`
                  : `Readiness updated ${readinessDelta.before} → ${readinessDelta.after}.`)}
            </p>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-card border border-line bg-card">
        <button
          onClick={() => setShowLog(!showLog)}
          className="flex w-full items-center justify-between px-5 py-4 text-left"
          aria-expanded={showLog}
        >
          <span className="text-[14px] font-semibold text-ink">
            Question by question · {result.questionResults.length}
          </span>
          <ChevronDown
            className={`h-[17px] w-[17px] text-faint transition-transform ${showLog ? 'rotate-180' : ''}`}
          />
        </button>

        {showLog &&
          result.questionResults.map((qr, idx) => {
            const isExpanded = expanded === qr.questionId;
            return (
              <div key={qr.questionId} className="border-t border-line-hair">
                <button
                  onClick={() => setExpanded(isExpanded ? null : qr.questionId)}
                  className="flex w-full items-center justify-between gap-3 px-5 py-3 text-left"
                >
                  <span className="flex min-w-0 items-center gap-3">
                    <span
                      className={`h-[5px] w-[5px] flex-shrink-0 rounded-full ${qr.isCorrect ? 'bg-accent' : 'bg-alert'}`}
                    />
                    <span className="truncate text-[13.5px] text-ink">
                      Question {idx + 1}
                      {flaggedIds.has(qr.questionId) && (
                        <Flag className="ml-1.5 inline h-3 w-3 fill-current text-faint" />
                      )}
                    </span>
                  </span>
                  <span className="flex-shrink-0 text-[12px] text-faint">
                    {qr.selectedAnswer || 'Skipped'}
                    {!qr.isCorrect && ` · answer ${qr.correctAnswer}`}
                  </span>
                </button>
                {isExpanded && (
                  <div className="border-t border-line-hair bg-paper px-5 py-4">
                    <QuestionExplanation
                      questionId={qr.questionId}
                      selectedAnswer={qr.selectedAnswer}
                      correctAnswer={qr.correctAnswer}
                      isCorrect={qr.isCorrect}
                      showQuestion
                    />
                    <button
                      onClick={() => onNavigate('detail', qr.questionId)}
                      className="mt-3 text-[13px] font-semibold text-accent"
                    >
                      Open in the bank
                    </button>
                  </div>
                )}
              </div>
            );
          })}
      </div>

      <div className="flex justify-end">
        <button
          onClick={exam.resetExam}
          className="flex items-center gap-2 rounded-ctl border border-chip-border bg-card px-4 py-2.5 text-[13px] font-medium text-ink hover:bg-chip"
        >
          <X className="h-4 w-4" />
          Close result
        </button>
      </div>
    </div>
  );
}

function Fact({ label, value, last = false }: { label: string; value: string; last?: boolean }) {
  return (
    <div
      className={`flex items-center justify-between px-5 py-3 text-[13px] ${last ? '' : 'border-b border-line-hair'}`}
    >
      <span className="text-muted">{label}</span>
      <span className="font-medium text-ink">{value}</span>
    </div>
  );
}

function buildReport(
  result: ReturnType<typeof useExam>['result'],
  catData: NonNullable<ReturnType<typeof useExam>['result']>['catData'],
  flagged: number,
  correctButFlagged: number
): string {
  if (!result) return '';
  const lines = [
    `# Mock exam result`,
    ``,
    `Scaled score: ${catData.scaledScore} / 1000 (${catData.passed ? 'passed' : 'below the pass mark'})`,
    `Raw: ${result.score} of ${result.totalQuestions} correct (${result.percentage}%)`,
    `Questions delivered: ${catData.questionsAttempted} of ${catData.maxQuestions}`,
    `Ended because: ${catData.terminationReason}`,
    `Flagged: ${flagged} · correct but flagged: ${correctButFlagged}`,
    ``,
    `## By domain`,
    ...result.domainBreakdown.map(
      (d) => `- ${d.domainName || d.domain}: ${d.correct}/${d.total} (${safePercent(d.correct, d.total)}%)`
    ),
  ];
  return lines.join('\n');
}

function formatDate(date: Date): string {
  return date.toLocaleDateString(undefined, { day: 'numeric', month: 'long' });
}

function relativeDay(date: Date): string {
  const days = Math.round((Date.now() - date.getTime()) / (24 * 60 * 60 * 1000));
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  return `${days} days ago`;
}

function numberWord(n: number): string {
  const words = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];
  return words[n] ?? String(n);
}
