import React, { useState } from 'react';
import { ChevronDown } from 'lucide-react';

interface CollapsibleCardProps {
  icon?: React.ReactNode;
  title: string;
  defaultOpen?: boolean;
  badge?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
}

export function CollapsibleCard({
  icon,
  title,
  defaultOpen = false,
  badge,
  children,
  className = '',
}: CollapsibleCardProps) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className={`overflow-hidden rounded-card border border-line bg-card ${className}`}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between px-5 py-4 text-left"
      >
        <span className="flex items-center gap-2.5">
          {icon}
          <span className="text-[14px] font-semibold text-ink">{title}</span>
          {badge}
        </span>
        <ChevronDown
          className={`h-[17px] w-[17px] flex-shrink-0 text-faint transition-transform ${isOpen ? 'rotate-180' : ''}`}
        />
      </button>
      {isOpen && <div className="border-t border-line-hair px-5 pb-5 pt-4">{children}</div>}
    </div>
  );
}

/**
 * A single disclosure row inside a shared card — the pattern the design uses
 * for the explanation stack, where every section lives in one card rather than
 * each getting its own.
 */
export function DisclosureRow({
  title,
  meta,
  dot,
  children,
  defaultOpen = false,
}: {
  title: string;
  meta?: string;
  dot?: boolean;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div className="border-t border-line-hair">
      <button
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        className="flex w-full items-center justify-between px-4 py-3 text-left"
      >
        <span className="text-[13.5px] font-medium text-muted">
          {title}
          {meta && <span className="text-faint"> · {meta}</span>}
        </span>
        <span className="flex flex-shrink-0 items-center gap-[7px]">
          {dot && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
          <ChevronDown
            className={`h-[17px] w-[17px] text-faint transition-transform ${isOpen ? 'rotate-180' : ''}`}
          />
        </span>
      </button>
      {isOpen && <div className="px-4 pb-4 pt-0">{children}</div>}
    </div>
  );
}
