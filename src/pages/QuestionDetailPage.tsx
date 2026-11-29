import { useState, useEffect, useRef, useCallback } from 'react';
import { X, Flag, Bookmark, Timer as TimerIcon } from 'lucide-react';
import { useQuestion } from '../hooks/useQuestions';
import { useSubmitAnswer, useAnswerHistory } from '../hooks/useAnswers';
import { useBookmark } from '../hooks/useBookmarks';
import { useFlag } from '../hooks/useFlag';
import { PageType, NavigationMode } from '../App';
import { QuestionService } from '../services/QuestionService';
import { AnswerService } from '../services/AnswerService';
import { ReviewService } from '../services/ReviewService';
import { formatTime } from '../utils/formatting';
import LatexText from '../components/LatexText';
import { OptionCard } from '../components/OptionCard';
import { MobileActionBar } from '../components/MobileActionBar';
import { ResultBanner } from '../components/ResultBanner';
import QuestionExplanation from '../components/QuestionExplanation';

interface QuestionDetailPageProps {
  questionId: number;
  onBack: () => void;
  onNavigate: (
    page: PageType,
    questionId?: number,
    domain?: string,
    navigationMode?: NavigationMode
  ) => void;
  navigationMode: NavigationMode;
  selectedDomain?: string;
}

export default function QuestionDetailPage({
  questionId,
  onBack,
  onNavigate,
  navigationMode,
  selectedDomain,
}: QuestionDetailPageProps) {
  const { question, loading: questionLoading } = useQuestion(questionId);
  const { submitAnswer, submitting } = useSubmitAnswer();
  const { history, refresh: refreshHistory } = useAnswerHistory(questionId);
  const { isBookmarked, toggle: toggleBookmark } = useBookmark(questionId);
  const { isFlagged, toggle: toggleFlag } = useFlag(questionId, 'study');

  const [selectedAnswers, setSelectedAnswers] = useState<Set<string>>(new Set());
  const [showExplanation, setShowExplanation] = useState(false);
  const [submitResult, setSubmitResult] = useState<{ isCorrect: boolean } | null>(null);
  const [secondsSpent, setSecondsSpent] = useState(0);
  const [position, setPosition] = useState<{ index: number; total: number } | null>(null);
  const [nextDue, setNextDue] = useState<string | null>(null);
  const prevQuestionIdRef = useRef(questionId);
  const isNavigatingRef = useRef(false);

  const isMultiAnswer = question?.correctAnswer?.includes(',') ?? false;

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

  const resetQuestionState = useCallback(() => {
    setSelectedAnswers(new Set());
    setShowExplanation(false);
    setSubmitResult(null);
    setSecondsSpent(0);
    setNextDue(null);
  }, []);

  useEffect(() => {
    let cancelled = false;
    QuestionService.getFilteredQuestions(selectedDomain).then((all) => {
      if (cancelled) return;
      const idx = all.findIndex((q) => q.id === questionId);
      setPosition(idx === -1 ? null : { index: idx + 1, total: all.length });
    });
    return () => {
      cancelled = true;
    };
  }, [questionId, selectedDomain]);

  useEffect(() => {
    if (showExplanation) return;
    const id = setInterval(() => setSecondsSpent((s) => s + 1), 1000);
    return () => clearInterval(id);
  }, [showExplanation, questionId]);

  useEffect(() => {
    if (prevQuestionIdRef.current !== questionId) {
      prevQuestionIdRef.current = questionId;
      resetQuestionState();
    }
  }, [questionId, resetQuestionState]);

  // A question answered previously opens straight onto its explanation.
  useEffect(() => {
    if (isNavigatingRef.current) {
      isNavigatingRef.current = false;
      return;
    }
    if (history.length > 0 && question && selectedAnswers.size === 0) {
      const lastAnswer = history[0];
      setSelectedAnswers(new Set(lastAnswer.selectedAnswer.split(',')));
      setSubmitResult({ isCorrect: lastAnswer.isCorrect });
      setShowExplanation(true);
    }
  }, [history, question, selectedAnswers.size]);

  useEffect(() => {
    if (!showExplanation) return;
    ReviewService.getSchedule(questionId).then((schedule) =>
      setNextDue(schedule ? ReviewService.formatDue(schedule.dueAt) : null)
    );
  }, [showExplanation, questionId]);

  const handleNextQuestion = useCallback(async () => {
    isNavigatingRef.current = true;
    if (navigationMode === 'random') {
      const next = await QuestionService.getRandomQuestion(selectedDomain, 'unanswered');
      if (next) onNavigate('detail', next.id, selectedDomain, 'random');
      else onBack();
      return;
    }
    const all = await QuestionService.getFilteredQuestions(selectedDomain);
    const idx = all.findIndex((q) => q.id === questionId);
    if (idx !== -1 && idx < all.length - 1) {
      onNavigate('detail', all[idx + 1].id, selectedDomain, 'direct');
    } else {
      onBack();
    }
  }, [navigationMode, selectedDomain, questionId, onNavigate, onBack]);

  const handleAnswerSubmit = useCallback(async () => {
    if (selectedAnswers.size === 0) return;
    const answerString = Array.from(selectedAnswers).sort().join(',');
    const result = await submitAnswer(questionId, answerString);
    setSubmitResult(result);
    await refreshHistory();
    setShowExplanation(true);
  }, [selectedAnswers, questionId, submitAnswer, refreshHistory]);

  const handleRetry = useCallback(async () => {
    await AnswerService.clearAnswersForQuestion(questionId);
    await ReviewService.clearForQuestion(questionId);
    await refreshHistory();
    isNavigatingRef.current = true;
    resetQuestionState();
  }, [questionId, refreshHistory, resetQuestionState]);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const key = e.key.toUpperCase();
      if (!showExplanation && !submitting && ['A', 'B', 'C', 'D'].includes(key)) {
        toggleAnswer(key);
        return;
      }
      if (e.key === 'Enter') {
        if (e.target instanceof HTMLButtonElement) return;
        if (showExplanation) handleNextQuestion();
        else if (selectedAnswers.size > 0) handleAnswerSubmit();
        return;
      }
      if (e.key === 'Escape') onBack();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [
    showExplanation,
    submitting,
    selectedAnswers,
    handleNextQuestion,
    handleAnswerSubmit,
    onBack,
    toggleAnswer,
  ]);

  if (questionLoading) {
    return <div className="py-24 text-center text-sm text-faint">Loading…</div>;
  }

  if (!question) {
    return (
      <div className="mx-auto mt-16 max-w-md rounded-card border border-line bg-card p-8 text-center">
        <p className="mb-6 text-muted">That question is no longer in the bank.</p>
        <button
          onClick={onBack}
          className="rounded-ctl bg-accent px-5 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
        >
          Go back
        </button>
      </div>
    );
  }

  const options = ['A', 'B', 'C', 'D'] as const;
  const correctSet = new Set(question.correctAnswer.split(','));
  const priorWrong = history.filter((h) => !h.isCorrect).length;

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      {position && (
        <div className="h-[3px] flex-shrink-0 bg-line-soft">
          <div
            className="h-[3px] bg-ink-surface transition-[width] duration-300"
            style={{ width: `${(position.index / position.total) * 100}%` }}
          />
        </div>
      )}

      <header className="flex flex-shrink-0 items-center justify-between px-[18px] py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <button onClick={onBack} aria-label="Back to the bank" className="text-muted">
            <X className="h-5 w-5" />
          </button>
          <div className="min-w-0">
            <div className="truncate text-[13px] font-semibold text-ink">
              {question.domainName || question.domain || 'Question bank'}
            </div>
            {position && (
              <div className="truncate text-[11.5px] text-faint">
                {position.index} of {position.total}
              </div>
            )}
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
                <button
                  onClick={handleRetry}
                  className={`text-xs font-semibold ${submitResult.isCorrect ? 'text-accent' : 'text-alert'}`}
                >
                  Retry
                </button>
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
                {history.length} attempt{history.length === 1 ? '' : 's'}
                {priorWrong > 0 ? ` · ${priorWrong} wrong` : ''}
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
                {history.length === 0 ? 'Never attempted' : `${history.length} attempts`}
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
                {formatTime(secondsSpent)}
              </span>
              <span>{isMultiAnswer ? 'Select all that apply' : 'Single answer'}</span>
            </div>
          </>
        )}
      </main>

      <MobileActionBar
        onCheck={handleAnswerSubmit}
        onNext={handleNextQuestion}
        onRetry={showExplanation ? handleRetry : undefined}
        canCheck={selectedAnswers.size > 0}
        isAnswered={showExplanation}
        isSubmitting={submitting}
      />
    </div>
  );
}
