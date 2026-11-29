import { useMemo } from 'react';
import { useQuestion } from '../hooks/useQuestions';
import { useNote } from '../hooks/useNote';
import { FlashcardService } from '../services/FlashcardService';
import { CheatSheetContent } from './CheatSheet';
import { DisclosureRow } from './CollapsibleCard';
import { OptionCard } from './OptionCard';
import LatexText from './LatexText';
import FormattedText from './FormattedText';

interface QuestionExplanationProps {
  questionId: number;
  selectedAnswer: string;
  correctAnswer: string;
  isCorrect: boolean;
  /** Render the stem and options above the explanation, for review contexts. */
  showQuestion?: boolean;
}

export default function QuestionExplanation({
  questionId,
  selectedAnswer,
  correctAnswer,
  isCorrect,
  showQuestion = false,
}: QuestionExplanationProps) {
  const { question, loading } = useQuestion(questionId);
  const { note, saveNote } = useNote(questionId);

  const keyTerms = useMemo(() => {
    if (!question) return [];
    return FlashcardService.parseKeywords(
      question.keywords,
      question.domain,
      question.domainName,
      question.id
    );
  }, [question]);

  if (loading || !question) {
    return <div className="py-4 text-center text-sm text-faint">Loading…</div>;
  }

  const options = ['A', 'B', 'C', 'D'] as const;
  const correctSet = new Set(correctAnswer.split(','));
  const selectedSet = new Set(selectedAnswer ? selectedAnswer.split(',') : []);
  const wrongLetters = options.filter((o) => !correctSet.has(o)).join(', ');

  return (
    <div className="flex flex-col gap-3.5">
      {showQuestion && (
        <>
          <p className="text-[15px] font-medium leading-[1.5] text-ink">
            <LatexText>{question.stem}</LatexText>
          </p>
          <div className="flex flex-col gap-2">
            {options.map((opt) => (
              <OptionCard
                key={opt}
                compact
                letter={opt}
                text={question[`option${opt}`]}
                isSelected={selectedSet.has(opt)}
                status={correctSet.has(opt) ? 'correct' : 'incorrect'}
                showFeedback
                onClick={() => undefined}
              />
            ))}
          </div>
        </>
      )}

      <div className="overflow-hidden rounded-card border border-line bg-card">
        {question.whyCorrect && (
          <div className="px-4 pb-3 pt-3.5">
            <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              Why {correctAnswer.split(',').join(', ')}
            </div>
            <div className="text-[14.5px] leading-[1.6] text-ink">
              <FormattedText text={question.whyCorrect} />
            </div>
          </div>
        )}

        {!isCorrect && (
          <DisclosureRow key={questionId} title="Review domain cheat sheet">
            <CheatSheetContent domain={question.domain} />
          </DisclosureRow>
        )}

        {question.whyIncorrect && (
          <DisclosureRow title={`Why ${wrongLetters} are wrong`} defaultOpen={!isCorrect}>
            <div className="text-[14px] leading-[1.6] text-muted">
              <FormattedText text={question.whyIncorrect} />
            </div>
          </DisclosureRow>
        )}

        {question.simplified && (
          <DisclosureRow title="In plain terms">
            <div className="text-[14px] leading-[1.6] text-muted">
              <FormattedText text={question.simplified} />
            </div>
          </DisclosureRow>
        )}

        {keyTerms.length > 0 && (
          <DisclosureRow title="Key terms" meta={String(keyTerms.length)}>
            <dl className="flex flex-col gap-3">
              {keyTerms.map((card) => (
                <div key={card.term}>
                  <dt className="text-[13.5px] font-semibold text-ink">{card.term}</dt>
                  <dd className="mt-0.5 text-[13.5px] leading-[1.55] text-muted">{card.definition}</dd>
                </div>
              ))}
            </dl>
          </DisclosureRow>
        )}

        <DisclosureRow title="My note" dot={Boolean(note.trim())}>
          <textarea
            value={note}
            onChange={(e) => saveNote(e.target.value)}
            rows={3}
            placeholder="What tripped you up here?"
            className="w-full resize-y rounded-ctl border border-line bg-paper px-3 py-2.5 text-[14px] leading-[1.55] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
          />
        </DisclosureRow>
      </div>
    </div>
  );
}
