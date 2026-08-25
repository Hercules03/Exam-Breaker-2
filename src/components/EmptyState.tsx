import React from 'react';

interface EmptyStateProps {
  icon: React.ReactNode;
  title: string;
  description: string;
  actionLabel?: string;
  onAction?: () => void;
  secondaryLabel?: string;
  onSecondary?: () => void;
}

export function EmptyState({
  icon,
  title,
  description,
  actionLabel,
  onAction,
  secondaryLabel,
  onSecondary,
}: EmptyStateProps) {
  return (
    <div className="mx-auto mt-10 max-w-md rounded-card border border-line bg-card px-8 py-12 text-center">
      <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-card bg-chip text-faint">
        {icon}
      </div>
      <h3 className="mt-[18px] text-lg font-semibold text-ink">{title}</h3>
      <p className="mx-auto mt-2.5 max-w-[38ch] text-[14px] leading-[1.6] text-muted">{description}</p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-6 flex items-center justify-center gap-2.5">
          {actionLabel && onAction && (
            <button
              onClick={onAction}
              className="rounded-ctl bg-accent px-4 py-2.5 text-sm font-semibold text-white hover:bg-accent-hover"
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              onClick={onSecondary}
              className="rounded-ctl border border-chip-border bg-card px-4 py-2.5 text-sm font-semibold text-ink hover:bg-chip"
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}
