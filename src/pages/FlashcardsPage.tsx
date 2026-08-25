import { useState, useEffect, useCallback, useMemo } from 'react';
import { X, Shuffle, Bookmark } from 'lucide-react';
import { FlashcardService, Flashcard } from '../services/FlashcardService';
import { useDomains } from '../hooks/useQuestions';
import { ReviewService } from '../services/ReviewService';
import { ReviewGrade, ReviewSchedule } from '../types/index';
import { useBookmark } from '../hooks/useBookmarks';
import LatexText from '../components/LatexText';
import { EmptyState } from '../components/EmptyState';
import { Layers } from 'lucide-react';

interface FlashcardsPageProps {
  onBack: () => void;
}

type Scope = { kind: 'all' } | { kind: 'due' } | { kind: 'domain'; domain: string };

const GRADES: { grade: ReviewGrade; label: string; alert?: boolean; recommended?: boolean }[] = [
  { grade: 'again', label: 'Again', alert: true },
  { grade: 'hard', label: 'Hard' },
  { grade: 'good', label: 'Good', recommended: true },
  { grade: 'easy', label: 'Easy' },
];

export default function FlashcardsPage({ onBack }: FlashcardsPageProps) {
  const { domains } = useDomains();
  const [allCards, setAllCards] = useState<Flashcard[]>([]);
  const [cards, setCards] = useState<Flashcard[]>([]);
  const [dueIds, setDueIds] = useState<Set<number>>(new Set());
  const [currentIndex, setCurrentIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [loading, setLoading] = useState(true);
  const [scope, setScope] = useState<Scope>({ kind: 'all' });
  const [started, setStarted] = useState(false);
  const [schedules, setSchedules] = useState<Map<number, ReviewSchedule>>(new Map());

  useEffect(() => {
    setLoading(true);
    Promise.all([
      FlashcardService.getAllFlashcards(),
      ReviewService.getDueQuestionIds(),
      ReviewService.getScheduleMap(),
    ]).then(([result, due, scheduleMap]) => {
      setAllCards(result);
      setDueIds(new Set(due));
      setSchedules(scheduleMap);
      setLoading(false);
    });
  }, []);

  const scoped = useMemo(() => {
    if (scope.kind === 'due') return allCards.filter((c) => dueIds.has(c.questionId));
    if (scope.kind === 'domain') return allCards.filter((c) => c.domain === scope.domain);
    return allCards;
  }, [allCards, dueIds, scope]);

  const start = useCallback(() => {
    setCards(FlashcardService.shuffle(scoped));
    setCurrentIndex(0);
    setRevealed(false);
    setStarted(true);
  }, [scoped]);

  const handleShuffle = useCallback(() => {
    setCards((prev) => FlashcardService.shuffle(prev));
    setCurrentIndex(0);
    setRevealed(false);
  }, []);

  const advance = useCallback(() => {
    setRevealed(false);
    setCurrentIndex((i) => i + 1);
  }, []);

  const card = cards[currentIndex];

  const handleGrade = useCallback(
    async (grade: ReviewGrade) => {
      if (!card) return;
      const next = await ReviewService.recordReview(card.questionId, grade);
      setSchedules((prev) => new Map(prev).set(card.questionId, next));
      advance();
    },
    [card, advance]
  );

  useEffect(() => {
    if (!started) return;
    const handler = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        setRevealed((r) => !r);
      } else if (e.key === 'ArrowRight') {
        advance();
      } else if (e.key === 'ArrowLeft') {
        setCurrentIndex((i) => Math.max(0, i - 1));
        setRevealed(false);
      } else if (e.key === 'Escape') {
        onBack();
      } else if (revealed && ['1', '2', '3', '4'].includes(e.key)) {
        handleGrade(GRADES[Number(e.key) - 1].grade);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [started, advance, onBack, revealed, handleGrade]);

  if (loading) {
    return <div className="py-24 text-center text-sm text-faint">Loading…</div>;
  }

  if (allCards.length === 0) {
    return (
      <div className="mx-auto max-w-xl px-5 py-10">
        <EmptyState
          icon={<Layers className="h-6 w-6" />}
          title="No flashcards yet"
          description="Flashcards are built from the key terms in your imported questions. Import a bank whose Key words column holds Term: definition pairs."
          actionLabel="Go back"
          onAction={onBack}
        />
      </div>
    );
  }

  if (!started) {
    return (
      <div className="mx-auto max-w-xl px-5 py-8">
        <div className="rounded-card border border-line bg-card p-7">
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            Flashcards
          </div>
          <h2 className="mt-2 text-[26px] font-semibold tracking-[-0.02em] text-ink">Key terms</h2>
          <p className="mt-3 text-[14.5px] leading-[1.65] text-muted">
            Grade each term and it schedules itself. Grading feeds the same review queue as the
            questions it came from.
          </p>

          <div className="my-6 h-px bg-line-hair" />

          <div className="mb-3 text-sm font-semibold text-ink">Scope</div>
          <div className="flex flex-wrap gap-2">
            <ScopeChip
              label={`All · ${allCards.length}`}
              active={scope.kind === 'all'}
              onClick={() => setScope({ kind: 'all' })}
            />
            <ScopeChip
              label={`Due today · ${allCards.filter((c) => dueIds.has(c.questionId)).length}`}
              active={scope.kind === 'due'}
              onClick={() => setScope({ kind: 'due' })}
            />
            {domains.map((d) => (
              <ScopeChip
                key={d}
                label={d}
                active={scope.kind === 'domain' && scope.domain === d}
                onClick={() => setScope({ kind: 'domain', domain: d })}
              />
            ))}
          </div>

          <button
            onClick={start}
            disabled={scoped.length === 0}
            className="mt-7 flex h-14 w-full items-center justify-center gap-2 rounded-[10px] bg-accent text-[16px] font-semibold text-white disabled:bg-chip disabled:text-faint"
          >
            <Shuffle className="h-[17px] w-[17px]" />
            Review {scoped.length} card{scoped.length === 1 ? '' : 's'}
          </button>
          <button onClick={onBack} className="mt-3 w-full py-2 text-[13px] text-muted">
            Back
          </button>
        </div>
      </div>
    );
  }

  if (!card) {
    return (
      <SessionDone
        total={cards.length}
        onRestart={() => {
          handleShuffle();
        }}
        onBack={onBack}
      />
    );
  }

  const progress = ((currentIndex + 1) / cards.length) * 100;
  const schedule = schedules.get(card.questionId);
  const intervals = ReviewService.nextIntervals(schedule);

  return (
    <div className="flex min-h-screen flex-col bg-paper">
      <div className="h-[3px] flex-shrink-0 bg-line-soft">
        <div className="h-[3px] bg-ink-surface transition-[width]" style={{ width: `${progress}%` }} />
      </div>

      <header className="flex flex-shrink-0 items-center justify-between px-[18px] py-3.5">
        <button onClick={onBack} aria-label="Leave review" className="text-muted">
          <X className="h-5 w-5" />
        </button>
        <div className="text-center">
          <div className="text-[13px] font-semibold text-ink">
            {scope.kind === 'due' ? 'Due today' : scope.kind === 'domain' ? scope.domain : 'All terms'}
          </div>
          <div className="text-[11.5px] text-faint">
            {currentIndex + 1} of {cards.length}
          </div>
        </div>
        <button onClick={handleShuffle} aria-label="Shuffle" className="text-faint">
          <Shuffle className="h-[19px] w-[19px]" />
        </button>
      </header>

      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-3.5 px-[18px] pb-5 pt-3">
        <button
          onClick={() => setRevealed((r) => !r)}
          className="flex flex-1 flex-col rounded-[14px] border border-line bg-card px-6 py-7 text-left"
          aria-label={revealed ? 'Hide the definition' : 'Reveal the definition'}
        >
          <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">Term</div>
          <div className="mt-3 text-[27px] font-semibold leading-[1.25] tracking-[-0.015em] text-ink">
            <LatexText>{card.term}</LatexText>
          </div>

          {revealed ? (
            <>
              <div className="my-[22px] h-px bg-line-hair" />
              <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
                Definition
              </div>
              <div className="mt-2.5 text-[16px] leading-[1.6] text-ink">
                <LatexText>{card.definition}</LatexText>
              </div>
            </>
          ) : (
            <div className="mt-8 text-[13px] text-faint">Tap, or press space, to reveal</div>
          )}

          <div className="mt-auto flex items-center justify-between pt-5 text-[12px] text-faint">
            <span>{card.domainName || card.domain}</span>
            {schedule && <span>seen {schedule.repetitions + schedule.lapses}×</span>}
          </div>
        </button>

        {revealed && (
          <div className="flex flex-shrink-0 flex-col gap-2">
            <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              How well did you know it?
            </div>
            <div className="flex gap-2">
              {GRADES.map(({ grade, label, alert, recommended }) => (
                <button
                  key={grade}
                  onClick={() => handleGrade(grade)}
                  className={`flex h-[52px] flex-1 flex-col items-center justify-center gap-0.5 rounded-[10px] ${
                    recommended
                      ? 'border-[1.5px] border-accent-border bg-accent-wash'
                      : 'border border-chip-border bg-card'
                  }`}
                >
                  <span
                    className={`text-sm font-semibold ${
                      alert ? 'text-alert' : recommended ? 'text-accent' : 'text-ink'
                    }`}
                  >
                    {label}
                  </span>
                  <span className={`text-[11px] ${recommended ? 'text-accent' : 'text-faint'}`}>
                    {ReviewService.formatInterval(intervals[grade])}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </main>

      <FlashcardFooter questionId={card.questionId} />
    </div>
  );
}

function FlashcardFooter({ questionId }: { questionId: number }) {
  const { isBookmarked, toggle } = useBookmark(questionId);
  return (
    <div
      className="flex flex-shrink-0 items-center justify-between px-[18px] pt-1 text-[12px] text-faint"
      style={{ paddingBottom: 'calc(1.125rem + env(safe-area-inset-bottom))' }}
    >
      <span className="hidden sm:inline">Space to flip · ← → to move · 1–4 to grade</span>
      <span className="sm:hidden">Space to flip</span>
      <button onClick={toggle} className="flex items-center gap-1.5">
        <Bookmark className={`h-3.5 w-3.5 ${isBookmarked ? 'fill-current text-ink' : ''}`} />
        {isBookmarked ? 'Saved' : 'Save term'}
      </button>
    </div>
  );
}

function SessionDone({
  total,
  onRestart,
  onBack,
}: {
  total: number;
  onRestart: () => void;
  onBack: () => void;
}) {
  return (
    <div className="mx-auto max-w-xl px-5 py-16 text-center">
      <div className="text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
        Review complete
      </div>
      <div className="mt-3 text-[48px] font-normal leading-none tracking-[-0.04em] text-ink">{total}</div>
      <p className="mt-3 text-[14.5px] text-muted">
        {total === 1 ? 'card graded' : 'cards graded'}. Each one is scheduled to come back when it
        should.
      </p>
      <div className="mt-8 flex gap-2.5">
        <button
          onClick={onRestart}
          className="h-14 flex-1 rounded-[10px] border border-chip-border bg-card text-[15.5px] font-semibold text-ink"
        >
          Go again
        </button>
        <button
          onClick={onBack}
          className="h-14 flex-1 rounded-[10px] bg-accent text-[15.5px] font-semibold text-white"
        >
          Done
        </button>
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
