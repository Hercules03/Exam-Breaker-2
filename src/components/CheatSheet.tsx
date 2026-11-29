import { useEffect, useId, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { CollapsibleCard } from './CollapsibleCard';
import FormattedText from './FormattedText';
import LatexText from './LatexText';
import { buildCheatSheet, type CheatSheetDomain } from '../services/CheatSheetService';
import { QuestionService } from '../services/QuestionService';

export default function CheatSheet() {
  return (
    <CollapsibleCard title="Cheat sheet" icon={<BookOpen aria-hidden="true" className="h-[17px] w-[17px] text-faint" />}>
      <CheatSheetContent />
    </CollapsibleCard>
  );
}

export function CheatSheetContent({ domain }: { domain?: string }) {
  const [domains, setDomains] = useState<CheatSheetDomain[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [showFullList, setShowFullList] = useState(false);
  const sectionId = useId();

  useEffect(() => {
    let current = true;
    QuestionService.getFilteredQuestions(domain)
      .then(buildCheatSheet)
      .then((result) => { if (current) setDomains(result); })
      .catch(() => { if (current) setFailed(true); });
    return () => { current = false; };
  }, [domain]);

  if (failed) {
    return <p role="alert" className="text-sm text-muted">Couldn’t load the cheat sheet. Close and reopen it to try again.</p>;
  }
  if (!domains) {
    return <p role="status" className="text-sm text-muted">Loading keywords…</p>;
  }
  if (domains.length === 0) {
    return (
      <p className="text-sm text-muted">
        {domain === undefined
          ? 'No keywords found. Add terms to the Key words column in your question CSV.'
          : 'The imported questions in this domain have no keywords to review.'}
      </p>
    );
  }

  const examWide = domain === undefined;
  const showRecap = examWide && !showFullList;

  return (
    <div className="max-w-[72ch] space-y-6 [overflow-wrap:anywhere]">
      {examWide && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
            <h3 className="text-base font-semibold text-ink">{showRecap ? 'Quick recap' : 'All terms'}</h3>
            <button
              type="button"
              onClick={() => setShowFullList(!showFullList)}
              className="py-2 text-sm font-semibold text-accent underline-offset-4 hover:underline"
            >
              {showRecap ? 'View full list' : 'Back to quick recap'}
            </button>
          </div>
          {showRecap && (
            <p className="text-sm leading-relaxed text-muted">
              Up to three terms per domain, based on how often they appear in your question bank.
            </p>
          )}
          {domains.length > 1 && (
            <nav aria-label="Cheat sheet domains">
              <ul className="flex flex-wrap gap-2">
                {domains.map(({ domain, name }, index) => (
                  <li key={domain}>
                    <a
                      href={`#${sectionId}-${index}`}
                      className="inline-block rounded-ctl border border-line bg-paper px-3 py-2 text-sm text-ink hover:bg-chip"
                    >
                      {name}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          )}
        </div>
      )}
      {domains.map(({ domain, name, terms, recap }, index) => (
        <section key={domain}>
          <h3
            id={`${sectionId}-${index}`}
            tabIndex={examWide ? -1 : undefined}
            className="scroll-mt-4 border-b border-line pb-2 text-[15px] font-semibold text-ink"
          >
            {name}
          </h3>
          <ul className="divide-y divide-line-hair">
            {(showRecap ? recap : terms).map(({ term, definition }) => (
              <li key={term} className="py-2.5 text-sm leading-relaxed">
                <span className="font-medium text-ink"><LatexText>{term}</LatexText></span>
                {definition && (showRecap
                  ? <div className="line-clamp-3 text-muted"><LatexText>{definition}</LatexText></div>
                  : <FormattedText text={definition} />)}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
