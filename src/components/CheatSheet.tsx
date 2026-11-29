import { useEffect, useState } from 'react';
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

  return (
    <div className="max-w-[72ch] space-y-6 [overflow-wrap:anywhere]">
      {domains.map(({ domain, name, terms }) => (
        <section key={domain}>
          <h3 className="border-b border-line pb-2 text-[15px] font-semibold text-ink">{name}</h3>
          <ul className="divide-y divide-line-hair">
            {terms.map(({ term, definition }) => (
              <li key={term} className="py-2.5 text-sm leading-relaxed">
                <span className="font-medium text-ink"><LatexText>{term}</LatexText></span>
                {definition && <FormattedText text={definition} />}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
