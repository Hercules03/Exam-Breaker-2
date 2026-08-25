import React from 'react';
import { ArrowRight, RotateCcw } from 'lucide-react';

interface ActionBarProps {
  onCheck: () => void;
  onNext: () => void;
  onRetry?: () => void;
  canCheck: boolean;
  isAnswered: boolean;
  isSubmitting?: boolean;
  nextLabel?: string;
}

/**
 * The fixed 56px action bar. Unanswered shows one teal button; answered swaps
 * to a dark advance button with a square retry beside it.
 */
export const MobileActionBar: React.FC<ActionBarProps> = ({
  onCheck,
  onNext,
  onRetry,
  canCheck,
  isAnswered,
  isSubmitting = false,
  nextLabel = 'Next question',
}) => {
  return (
    <div
      className="fixed bottom-0 left-0 right-0 z-40 border-t border-line-soft bg-paper px-[18px] pt-3.5"
      style={{ paddingBottom: 'calc(1.25rem + env(safe-area-inset-bottom))' }}
    >
      <div className="mx-auto flex max-w-xl items-center gap-2.5">
        {isAnswered ? (
          <>
            {onRetry && (
              <button
                onClick={onRetry}
                aria-label="Try this question again"
                className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-[10px] border border-chip-border bg-card text-muted active:scale-95"
              >
                <RotateCcw className="h-5 w-5" />
              </button>
            )}
            <button
              onClick={onNext}
              className="flex h-14 flex-1 items-center justify-center gap-2 rounded-[10px] bg-ink-surface text-[16.5px] font-semibold text-ink-inverse active:scale-[0.99]"
            >
              {nextLabel}
              <ArrowRight className="h-[19px] w-[19px]" />
            </button>
          </>
        ) : (
          <button
            onClick={onCheck}
            disabled={!canCheck || isSubmitting}
            className="flex h-14 flex-1 items-center justify-center rounded-[10px] bg-accent text-[16.5px] font-semibold text-white active:scale-[0.99] disabled:bg-chip disabled:text-faint"
          >
            {isSubmitting ? 'Checking…' : 'Check answer'}
          </button>
        )}
      </div>
    </div>
  );
};
