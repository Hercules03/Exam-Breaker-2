import React from 'react';
import { Check } from 'lucide-react';
import LatexText from './LatexText';

interface OptionCardProps {
  letter: string;
  text: string;
  isSelected: boolean;
  status?: 'correct' | 'incorrect' | 'default';
  onClick: () => void;
  showFeedback: boolean;
  /** Compact spacing for the answered view, where the card sits above an explanation. */
  compact?: boolean;
}

export const OptionCard: React.FC<OptionCardProps> = ({
  letter,
  text,
  isSelected,
  status = 'default',
  onClick,
  showFeedback,
  compact = false,
}) => {
  const isCorrect = showFeedback && status === 'correct';
  const isWrongPick = showFeedback && status === 'incorrect' && isSelected;

  // One accent for correct, one for the wrong pick, nothing else carries colour.
  const shell = isCorrect
    ? 'border-[1.5px] border-accent-border bg-accent-wash'
    : isWrongPick
      ? 'border-[1.5px] border-alert bg-alert-soft'
      : isSelected && !showFeedback
        ? 'border-[1.5px] border-accent-border bg-accent-wash'
        : 'border border-line bg-card hover:border-chip-border';

  const badge = isCorrect
    ? 'bg-accent text-white'
    : isWrongPick
      ? 'bg-alert text-white'
      : isSelected && !showFeedback
        ? 'bg-accent text-white'
        : 'border border-chip-border bg-chip text-dim';

  const body =
    showFeedback && !isCorrect && !isWrongPick ? 'text-muted' : isCorrect ? 'text-ink font-medium' : 'text-ink';

  const size = compact ? 'h-6 w-6 text-[12.5px]' : 'h-[26px] w-[26px] text-[13px]';
  const pad = compact ? 'px-4 py-3.5' : 'px-4 py-[15px]';
  const type = compact ? 'text-[14.5px]' : 'text-[15px]';

  return (
    <button
      onClick={onClick}
      disabled={showFeedback}
      aria-pressed={isSelected}
      className={`flex w-full items-start gap-3.5 rounded-card text-left transition-colors ${pad} ${shell} disabled:cursor-default`}
    >
      <span
        className={`flex flex-shrink-0 items-center justify-center rounded-[7px] font-semibold ${size} ${badge}`}
      >
        {letter}
      </span>

      <span className={`flex-1 leading-[1.5] ${type} ${body}`}>
        <LatexText>{text}</LatexText>
      </span>

      {isCorrect && <Check className="mt-0.5 h-[18px] w-[18px] flex-shrink-0 text-accent" />}
      {isWrongPick && (
        <span className="mt-1 flex-shrink-0 text-[11px] font-semibold uppercase tracking-[0.05em] text-alert">
          You
        </span>
      )}
    </button>
  );
};
