import { useEffect } from 'react';
import { Keyboard, X } from 'lucide-react';
import { PageType } from '../App';

interface Shortcut {
  key: string;
  description: string;
  pages: PageType[];
}

const shortcuts: Shortcut[] = [
  { key: '?', description: 'Show keyboard shortcuts', pages: ['today', 'list', 'analytics', 'settings', 'detail', 'exam', 'flashcards', 'studySession'] },
  { key: 'A / B / C / D', description: 'Select answer option', pages: ['detail', 'exam', 'studySession'] },
  { key: 'Enter', description: 'Submit answer / Next question', pages: ['detail', 'studySession'] },
  { key: 'Esc', description: 'Go back', pages: ['detail', 'studySession'] },
  { key: 'Space / Enter', description: 'Flip flashcard', pages: ['flashcards'] },
  { key: '\u2190 / \u2192', description: 'Previous / Next card', pages: ['flashcards'] },
  { key: 'Esc', description: 'Exit flashcards', pages: ['flashcards'] },
];

interface KeyboardShortcutOverlayProps {
  currentPage: PageType;
  isVisible: boolean;
  onClose: () => void;
}

export default function KeyboardShortcutOverlay({ currentPage, isVisible, onClose }: KeyboardShortcutOverlayProps) {
  useEffect(() => {
    if (!isVisible) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isVisible, onClose]);

  if (!isVisible) return null;

  const relevant = shortcuts.filter((s) => s.pages.includes(currentPage));
  const global = shortcuts.filter((s) => s.pages.length >= 6);
  const pageSpecific = relevant.filter((s) => s.pages.length < 6);

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-ink/40 p-4 animate-in fade-in duration-200"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Keyboard shortcuts"
    >
      <div
        className="w-full max-w-md rounded-card border border-line bg-card p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-6 flex items-center justify-between">
          <span className="flex items-center gap-2.5">
            <Keyboard className="h-[18px] w-[18px] text-faint" />
            <h3 className="text-[17px] font-semibold text-ink">Keyboard shortcuts</h3>
          </span>
          <button onClick={onClose} aria-label="Close">
            <X className="h-5 w-5 text-muted" />
          </button>
        </div>

        {pageSpecific.length > 0 && (
          <div className="mb-5">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
              This page
            </p>
            <div className="flex flex-col">
              {pageSpecific.map((shortcut, i) => (
                <ShortcutRow key={i} shortcut={shortcut} />
              ))}
            </div>
          </div>
        )}

        <div>
          <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            Global
          </p>
          <div className="flex flex-col">
            {global.map((shortcut, i) => (
              <ShortcutRow key={i} shortcut={shortcut} />
            ))}
          </div>
        </div>

        <div className="mt-6 border-t border-line-hair pt-4">
          <p className="text-center text-xs text-faint">
            Press{' '}
            <kbd className="rounded border border-chip-border bg-chip px-1.5 py-0.5 font-mono text-xs text-muted">
              Esc
            </kbd>{' '}
            to close
          </p>
        </div>
      </div>
    </div>
  );
}

function ShortcutRow({ shortcut }: { shortcut: Shortcut }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-line-hair py-2.5 last:border-b-0">
      <span className="text-[13.5px] text-muted">{shortcut.description}</span>
      <span className="flex flex-shrink-0 items-center gap-1">
        {shortcut.key.split(' / ').map((key, i) => (
          <span key={i} className="flex items-center gap-1">
            {i > 0 && <span className="text-xs text-faint">/</span>}
            <kbd className="min-w-[28px] rounded-[6px] border border-chip-border bg-chip px-2 py-1 text-center font-mono text-xs font-semibold text-ink">
              {key}
            </kbd>
          </span>
        ))}
      </span>
    </div>
  );
}
