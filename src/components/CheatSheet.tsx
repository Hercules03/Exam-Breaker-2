import { useEffect, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import FormattedText from './FormattedText';
import LatexText from './LatexText';
import { buildCheatSheet, type CheatSheetDomain } from '../services/CheatSheetService';
import { QuestionService } from '../services/QuestionService';

export default function CheatSheet({ onImport }: { onImport: () => void }) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="mb-3 text-[24px] font-semibold tracking-tight text-ink">Cheat sheet</h1>
      <CheatSheetContent onImport={onImport} />
    </div>
  );
}

export function CheatSheetContent({ domain, onImport }: { domain?: string; onImport?: () => void }) {
  const [domains, setDomains] = useState<CheatSheetDomain[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [showFullList, setShowFullList] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [query, setQuery] = useState('');

  useEffect(() => {
    let current = true;
    QuestionService.getFilteredQuestions(domain)
      .then(buildCheatSheet)
      .then((result) => { if (current) setDomains(result); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [domain]);

  if (failed) {
    return <p role="alert" className="text-sm text-muted">Couldn’t load the cheat sheet. Try reopening it.</p>;
  }
  if (!domains) {
    return <p role="status" className="text-sm text-muted">Loading keywords…</p>;
  }
  const selected = domains[selectedIndex];
  if (!selected) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">
          {domain === undefined
            ? 'No keywords found. Add terms to the Key words column in your question CSV.'
            : 'The imported questions in this domain have no keywords to review.'}
        </p>
        {onImport && (
          <button
            type="button"
            onClick={onImport}
            className="rounded-ctl border border-line bg-card px-3 py-2 text-sm font-semibold text-ink hover:bg-chip"
          >
            Import questions
          </button>
        )}
      </div>
    );
  }

  const examWide = domain === undefined;
  const showRecap = examWide && !showFullList;
  const searchTerm = query.trim().toLowerCase();
  const terms = showRecap ? selected.recap : selected.terms.filter(({ term, definition }) =>
    term.toLowerCase().includes(searchTerm) || definition?.toLowerCase().includes(searchTerm)
  );

  const changeDomain = (index: number) => {
    setSelectedIndex(index);
    setQuery('');
    window.scrollTo({ top: 0 });
  };

  return (
    <section className="[overflow-wrap:anywhere]">
      {examWide ? (
        <div className="sticky top-0 z-10 border-b border-line bg-paper pt-2">
          <div className="mb-1.5 flex items-center gap-2 text-xs font-medium text-muted">
            <label htmlFor="cheat-sheet-domain">Domain</label>
            {domains.length > 1 && (
              <>
                <span role="status" className="ml-auto">
                  <span className="sr-only">{selected.name}, domain </span>{selectedIndex + 1} of {domains.length}
                </span>
                <button
                  type="button"
                  aria-label="Previous domain"
                  disabled={selectedIndex === 0}
                  onClick={() => changeDomain(selectedIndex - 1)}
                  className="grid min-h-[44px] w-11 shrink-0 place-items-center rounded-ctl border border-line bg-card text-ink enabled:hover:bg-chip disabled:text-faint"
                >
                  <ChevronLeft aria-hidden="true" className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  aria-label="Next domain"
                  disabled={selectedIndex === domains.length - 1}
                  onClick={() => changeDomain(selectedIndex + 1)}
                  className="grid min-h-[44px] w-11 shrink-0 place-items-center rounded-ctl border border-line bg-card text-ink enabled:hover:bg-chip disabled:text-faint"
                >
                  <ChevronRight aria-hidden="true" className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
          <select
            id="cheat-sheet-domain"
            value={selectedIndex}
            onChange={(event) => changeDomain(Number(event.target.value))}
            className="min-h-[44px] w-full rounded-ctl border border-line bg-card px-2 text-sm font-medium text-ink"
          >
            {domains.map(({ domain, name }, index) => <option key={domain} value={index}>{name}</option>)}
          </select>
          <div className="flex flex-wrap items-center justify-between gap-x-4">
            <h2 className="py-2 text-sm font-semibold text-ink">{showRecap ? 'Quick recap' : 'All terms'}</h2>
            <button
              type="button"
              onClick={() => {
                setShowFullList(!showFullList);
                setQuery('');
                window.scrollTo({ top: 0 });
              }}
              className="min-h-[44px] text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              {showRecap ? 'View full list' : 'Back to quick recap'}
            </button>
          </div>
          {showFullList && (
            <input
              type="search"
              aria-label="Find a term in this domain"
              placeholder="Find a term"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="mb-3 min-h-[44px] w-full rounded-ctl border border-line bg-card px-3 text-sm text-ink placeholder:text-muted"
            />
          )}
        </div>
      ) : (
        <h3 className="border-b border-line pb-2 text-[15px] font-semibold text-ink">{selected.name}</h3>
      )}
      {terms.length === 0 && <p role="status" className="py-4 text-sm text-muted">No matching terms in this domain.</p>}
      <ul className="divide-y divide-line-hair">
        {terms.map(({ term, definition }) => (
          <li
            key={term}
            className={showRecap
              ? 'grid gap-0.5 py-3 text-sm leading-snug sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:gap-4'
              : 'py-2.5 text-sm leading-relaxed'}
          >
            <span className="font-semibold text-ink"><LatexText>{term}</LatexText></span>
            {definition && (showRecap
              ? <div className="line-clamp-2 text-muted"><LatexText>{definition}</LatexText></div>
              : <FormattedText text={definition} />)}
          </li>
        ))}
      </ul>
    </section>
  );
}
