import { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Flag, Bookmark, Timer as TimerIcon, Layers } from 'lucide-react';
import { useStudySession, SessionMiss } from '../hooks/useStudySession';
import { useQuestion } from '../hooks/useQuestions';
import { useSubmitAnswer, useAnswerHistory } from '../hooks/useAnswers';
import { useBookmark } from '../hooks/useBookmarks';
import { useFlag } from '../hooks/useFlag';
import { StudySessionConfig } from '../types/index';
import LatexText from '../components/LatexText';
import { OptionCard } from '../components/OptionCard';
import { MobileActionBar } from '../components/MobileActionBar';
import { ResultBanner } from '../components/ResultBanner';
import QuestionExplanation from '../components/QuestionExplanation';
import { EmptyState } from '../components/EmptyState';
import { safePercent, formatTime } from '../utils/formatting';
import { ReviewService } from '../services/ReviewService';
import { ReadinessService } from '../services/ReadinessService';

interface StudySessionPageProps {
  config: StudySessionConfig;
  onBack: () => void;
}

export default function StudySessionPage({ config, onBack }: StudySessionPageProps) {
  const session = useStudySession(config);

  if (config.questionIds.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 py-10">
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="Nothing in this queue"
          description="There are no questions matching this study mode right now."
          actionLabel="Go back"
          onAction={onBack}
        />
      </div>
    );
  }

  if (session.completed) {
    return (
      <SessionComplete
        stats={session.stats}
        misses={session.misses}
        label={config.label}
        domain={config.domain}
        onBack={onBack}
        onRestart={session.reset}
      />
    );
  }

  return (
    <SessionQuestion
      key={session.currentQuestionId!}
      questionId={session.currentQuestionId!}
      currentIndex={session.currentIndex}
      total={session.total}
      label={config.label}
      onAnswer={session.recordAnswer}
      onNext={session.goNext}
      onClose={onBack}
    />
  );
}

function SessionQuestion({
  questionId,
  currentIndex,
  total,
  label,
  onAnswer,
  onNext,
  onClose,
}: {
  questionId: number;
  currentIndex: number;
  total: number;
  label: string;
  onAnswer: (isCorrect: boolean, miss?: SessionMiss) => void;
  onNext: () => void;
  onClose: () => void;
}) {
  const { question, loading } = useQuestion(questionId);
  const { submitAnswer, submitting } = useSubmitAnswer();
  const { isBookmarked, toggle: toggleBookmark } = useBookmark(questionId);
  const { isFlagged, toggle: toggleFlag } = useFlag(questionId, 'study');
  const { history, refresh: refreshHistory } = useAnswerHistory(questionId);
  const [selectedAnswers, setSelectedAnswers] = useState<Set<string>>(new Set());
  const [showExplanation, setShowExplanation] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ isCorrect: boolean } | null>(null);
  const [elapsed, setElapsed] = useState(0);
  const [nextDue, setNextDue] = useState<string | null>(null);

  const isMultiAnswer = question?.correctAnswer?.includes(',') ?? false;

  useEffect(() => {
    if (showExplanation) return;
    const id = setInterval(() => setElapsed((prev) => prev + 1), 1000);
    return () => clearInterval(id);
  }, [showExplanation]);

  const toggleAnswer = useCallback(
    (option: string) => {
      if (showExplanation) return;
      setSelectedAnswers((prev) => {
        const next = new Set(prev);
        if (isMultiAnswer) {
          if (next.has(option)) next.delete(option);
          else next.add(option);
        } else {
          next.clear();
          next.add(option);
        }
        return next;
      });
    },
    [isMultiAnswer, showExplanation]
  );

  const handleSubmit = useCallback(async () => {
    if (selectedAnswers.size === 0 || !question) return;
    const answerStr = Array.from(selectedAnswers).sort().join(',');
    const result = await submitAnswer(questionId, answerStr);
    if (!result) return;

    setSubmitResult(result);
    setShowExplanation(true);
    onAnswer(
      result.isCorrect,
      result.isCorrect
        ? undefined
        : {
            questionId,
            stem: question.stem,
            selectedAnswer: answerStr,
            correctAnswer: question.correctAnswer,
            attemptNumber: history.length + 1,
          }
    );
    refreshHistory();
    ReviewService.getSchedule(questionId).then((schedule) =>
      setNextDue(schedule ? ReviewService.formatDue(schedule.dueAt) : null)
    );
  }, [selectedAnswers, question, questionId, submitAnswer, onAnswer, history.length, refreshHistory]);

  const handleRetry = useCallback(() => {
    setSelectedAnswers(new Set());
    setShowExplanation(false);
    setSubmitResult(null);
    setNextDue(null);
  }, []);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if (['A', 'B', 'C', 'D'].includes(key) && !showExplanation) {
        toggleAnswer(key);
      } else if (e.key === 'Enter') {
        if (e.target instanceof HTMLButtonElement) return;
        if (!showExplanation && selectedAnswers.size > 0) handleSubmit();
        else if (showExplanation) onNext();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [showExplanation, selectedAnswers, toggleAnswer, handleSubmit, onNext]);

  if (loading || !question) {
    return <div className="py-24 text-center text-sm text-faint">Loading…</div>;
  }

  const options = ['A', 'B', 'C', 'D'] as const;
  const correctSet = new Set(question.correctAnswer.split(','));
  const priorAttempts = history.length;
  const priorWrong = history.filter((h) => !h.isCorrect).length;
  const statusLabel =
    priorAttempts === 0
      ? 'Never attempted'
      : history[0]?.isCorrect
        ? 'Correct last time'
        : 'Wrong last time';

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <div className="h-[3px] flex-shrink-0 bg-line-soft">
        <div
          className="h-[3px] bg-ink-surface transition-[width] duration-300"
          style={{ width: `${((currentIndex + 1) / total) * 100}%` }}
        />
      </div>

      <header className="flex flex-shrink-0 items-center justify-between px-[18px] py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={onClose} aria-label="Leave session" className="text-muted">
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-ink">{label}</div>
            <div className="truncate text-[11.5px] text-faint">
              {currentIndex + 1} of {total}
              {question.domainName ? ` · ${question.domainName}` : ''}
            </div>
          </div>
        </div>
        <div className="flex flex-shrink-0 items-center gap-3.5">
          <button onClick={toggleFlag} aria-label="Flag this question" aria-pressed={isFlagged}>
            <Flag className={`h-[19px] w-[19px] ${isFlagged ? 'fill-current text-ink' : 'text-faint'}`} />
          </button>
          <button onClick={toggleBookmark} aria-label="Bookmark this question" aria-pressed={isBookmarked}>
            <Bookmark
              className={`h-[19px] w-[19px] ${isBookmarked ? 'fill-current text-ink' : 'text-faint'}`}
            />
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-2xl flex-1 px-[18px] pb-40 pt-2">
        {showExplanation && submitResult ? (
          <div className="flex flex-col gap-3.5">
            <ResultBanner
              isCorrect={submitResult.isCorrect}
              correctAnswer={question.correctAnswer}
              action={
                !submitResult.isCorrect ? (
                  <button onClick={handleRetry} className="text-xs font-semibold text-alert">
                    Retry
                  </button>
                ) : undefined
              }
            />

            <div className="flex flex-col gap-2.5">
              {options.map((option) => (
                <OptionCard
                  key={option}
                  compact
                  letter={option}
                  text={question[`option${option}`] as string}
                  isSelected={selectedAnswers.has(option)}
                  status={correctSet.has(option) ? 'correct' : 'incorrect'}
                  showFeedback
                  onClick={() => undefined}
                />
              ))}
            </div>

            <QuestionExplanation
              questionId={questionId}
              selectedAnswer={Array.from(selectedAnswers).sort().join(',')}
              correctAnswer={question.correctAnswer}
              isCorrect={submitResult.isCorrect}
            />

            <div className="flex items-center justify-between pb-1 text-xs text-faint">
              <span>
                {ordinal(priorAttempts)} attempt
                {priorWrong > 0 ? ` · ${priorWrong} wrong before` : ''}
              </span>
              {nextDue && <span>Next review {nextDue.toLowerCase()}</span>}
            </div>
          </div>
        ) : (
          <>
            <div className="mb-3.5 flex items-center gap-2">
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
                Q {question.id}
              </span>
              <span className="h-[3px] w-[3px] rounded-full bg-chip-border" />
              <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">
                {statusLabel}
              </span>
            </div>

            <h2 className="mb-[22px] text-[21px] font-semibold leading-[1.4] tracking-[-0.012em] text-ink">
              <LatexText>{question.stem}</LatexText>
            </h2>

            <div className="flex flex-col gap-2.5">
              {options.map((option) => (
                <OptionCard
                  key={option}
                  letter={option}
                  text={question[`option${option}`] as string}
                  isSelected={selectedAnswers.has(option)}
                  status="default"
                  onClick={() => toggleAnswer(option)}
                  showFeedback={false}
                />
              ))}
            </div>

            <div className="mt-[18px] flex items-center justify-between text-xs text-faint">
              <span className="flex items-center gap-1.5">
                <TimerIcon className="h-3.5 w-3.5" />
                {formatTime(elapsed)}
              </span>
              <span>{isMultiAnswer ? 'Select all that apply' : 'Single answer'}</span>
            </div>
          </>
        )}
      </main>

      <MobileActionBar
        onCheck={handleSubmit}
        onNext={onNext}
        onRetry={submitResult && !submitResult.isCorrect ? handleRetry : undefined}
        canCheck={selectedAnswers.size > 0}
        isAnswered={showExplanation}
        isSubmitting={submitting}
        nextLabel={currentIndex + 1 === total ? 'Finish drill' : 'Next question'}
      />
    </div>
  );
}

function ordinal(previousAttempts: number): string {
  const n = previousAttempts + 1;
  const suffix = n % 10 === 1 && n % 100 !== 11 ? 'st' : n % 10 === 2 && n % 100 !== 12 ? 'nd' : n % 10 === 3 && n % 100 !== 13 ? 'rd' : 'th';
  return `${n}${suffix}`;
}

function SessionComplete({
  stats,
  misses,
  label,
  domain,
  onBack,
  onRestart,
}: {
  stats: { total: number; answered: number; correct: number; elapsedMs: number };
  misses: SessionMiss[];
  label: string;
  domain?: string;
  onBack: () => void;
  onRestart: () => void;
}) {
  const percentage = safePercent(stats.correct, stats.answered);
  const [delta, setDelta] = useState<{ before: number; after: number } | null>(null);

  useEffect(() => {
    // The readiness figure is recomputed once the session's answers have landed.
    ReadinessService.snapshotWithPrevious().then(setDelta).catch(() => setDelta(null));
  }, []);

  const seconds = Math.round(stats.elapsedMs / 1000);
  const perQuestion = stats.answered > 0 ? Math.round(seconds / stats.answered) : 0;

  const summary = useMemo(() => {
    if (!delta) return `${percentage}% correct in this session.`;
    if (delta.after === delta.before) return `${percentage}% correct. Readiness holds at ${delta.after}.`;
    const direction = delta.after > delta.before ? 'moved' : 'slipped';
    return `${percentage}% correct. Readiness ${direction} ${delta.before} → ${delta.after}.`;
  }, [delta, percentage]);

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <header className="flex flex-shrink-0 items-center justify-between px-5 pb-4 pt-[22px]">
        <span className="text-[13px] font-semibold text-ink">{label}</span>
        <button onClick={onBack} aria-label="Close">
          <X className="h-5 w-5 text-muted" />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-2xl flex-1 flex-col gap-5 px-5 pb-32">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            Session result
          </div>
          <div className="mt-2.5 flex items-end gap-2">
            <span className="text-[56px] font-normal leading-[0.9] tracking-[-0.04em] text-ink">
              {stats.correct}
            </span>
            <span className="pb-2 text-[15px] text-faint">of {stats.answered} correct</span>
          </div>
          <p className="mt-3.5 text-[14.5px] leading-[1.6] text-muted">
            {summary}
            {domain ? ` Focused on ${domain}.` : ''}
          </p>
        </div>

        {delta && (
          <div className="rounded-card border border-line bg-card p-[18px]">
            <div className="mb-3.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              Readiness
            </div>
            <div className="relative h-[5px] rounded-[3px] bg-line-soft">
              <div
                className="absolute inset-y-0 left-0 rounded-[3px] bg-chip-border"
                style={{ width: `${delta.before}%` }}
              />
              <div
                className="absolute inset-y-0 left-0 rounded-[3px] bg-ink-surface"
                style={{ width: `${delta.after}%` }}
              />
              <div className="absolute -top-1 -bottom-1 w-[1.5px] bg-accent" style={{ left: '70%' }} />
            </div>
            <div className="mt-2.5 flex justify-between text-xs text-faint">
              <span>was {delta.before}</span>
              <span className="font-semibold text-accent">now {delta.after} · pass line 70</span>
            </div>
          </div>
        )}

        {misses.length > 0 && (
          <div className="overflow-hidden rounded-card border border-line bg-card">
            <div className="flex items-center justify-between border-b border-line-hair px-4 py-3.5">
              <span className="text-[13.5px] font-semibold text-ink">
                {misses.length === 1 ? 'The one you missed' : `The ${numberWord(misses.length)} you missed`}
              </span>
            </div>
            {misses.map((miss) => (
              <div
                key={miss.questionId}
                className="flex items-start gap-3 border-b border-line-hair px-4 py-3 last:border-b-0"
              >
                <span className="mt-[7px] h-[5px] w-[5px] flex-shrink-0 rounded-full bg-alert" />
                <div className="min-w-0">
                  <div className="text-[13.5px] leading-[1.45] text-ink">{miss.stem}</div>
                  <div className="mt-1 text-[11.5px] text-faint">
                    Chose {miss.selectedAnswer} · answer {miss.correctAnswer} · attempt{' '}
                    {miss.attemptNumber}
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}

        <div className="flex gap-3">
          <Tile label="Time" value={formatTime(seconds)} />
          <Tile label="Avg / q" value={`${perQuestion}s`} />
          <Tile label="Accuracy" value={`${percentage}%`} />
        </div>
      </main>

      <div
        className="fixed bottom-0 left-0 right-0 flex gap-2.5 border-t border-line-soft bg-paper px-5 pt-3.5"
        style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
      >
        <div className="mx-auto flex w-full max-w-2xl gap-2.5">
          <button
            onClick={onRestart}
            className="h-14 flex-1 rounded-[10px] border border-chip-border bg-card text-[15.5px] font-semibold text-ink active:scale-[0.99]"
          >
            Run it again
          </button>
          <button
            onClick={onBack}
            className="h-14 flex-1 rounded-[10px] bg-accent text-[15.5px] font-semibold text-white active:scale-[0.99]"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

function Tile({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex-1 rounded-card border border-line bg-card p-3.5">
      <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-faint">{label}</div>
      <div className="mt-1.5 text-[21px] font-semibold text-ink">{value}</div>
    </div>
  );
}

function numberWord(n: number): string {
  const words = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
  return words[n] ?? String(n);
}
