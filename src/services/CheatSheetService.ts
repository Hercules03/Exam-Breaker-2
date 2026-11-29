import type { Question } from '../types/index';

interface CheatSheetTerm {
  term: string;
  definition?: string;
}

export interface CheatSheetDomain {
  domain: string;
  name: string;
  terms: CheatSheetTerm[];
  recap: CheatSheetTerm[];
}

function cleanTerm(value: string): string {
  return value
    .trim()
    .replace(/^(?:[-*•]|\d+[.)])\s+/, '')
    .replace(/^(\*\*|__|`)(.+)\1$/, '$2')
    .replace(/\s+/g, ' ')
    .trim();
}

function keywordKey(value: string): string {
  return value.normalize('NFKC').toLowerCase().replace(/[‐‑–—]/g, '-').replace(/\s+/g, ' ').trim();
}

function hasContent(value: string): boolean {
  return /[\p{L}\p{N}]/u.test(value) &&
    !/^(?:n\s*[/\.]?\s*a|not applicable|none|null|undefined|unknown|no keywords?)[.!]?$/i.test(value);
}

function readTerms(keywords: string): CheatSheetTerm[] {
  const terms: CheatSheetTerm[] = [];
  const text = keywords.replace(/\r\n?/g, '\n').replace(
    /^(\s*(?:(?:[-*•]|\d+[.)])\s+)?)(\*\*|__|`)([^:\n]+):\2(?=\s|$)/gm,
    '$1$2$3$2:'
  );
  for (const block of text.split(/\n\s*\n/)) {
    const lines = block.split('\n').map((line) => line.trim());
    // Consecutive definition lines can share a block when the CSV omits blank lines.
    const entries = lines.every((line) => /^[^:]+:\s+\S/.test(line)) ? lines : [block.trim()];
    for (const entry of entries) {
      const colon = entry.indexOf(':');
      if (colon === -1) {
        for (const value of entry.split(/[,;\n]/)) {
          terms.push({ term: cleanTerm(value) });
        }
      } else {
        const term = cleanTerm(entry.slice(0, colon));
        const definition = entry.slice(colon + 1).trim();
        terms.push({ term, definition });
      }
    }
  }
  return terms;
}

export function buildCheatSheet(questions: Pick<Question, 'keywords' | 'domain' | 'domainName' | 'id'>[]): CheatSheetDomain[] {
  const domains = new Map<string, {
    name: string;
    terms: Map<string, {
      term: string;
      questionIds: Set<number>;
      definitions: Map<string, { text: string; questionIds: Set<number> }>;
    }>;
  }>();

  for (const question of questions) {
    let domain = domains.get(question.domain);
    if (!domain) {
      domain = { name: '', terms: new Map() };
      domains.set(question.domain, domain);
    }
    domain.name ||= question.domainName;

    for (const { term, definition } of readTerms(question.keywords ?? '')) {
      if (!hasContent(term)) continue;
      const key = keywordKey(term);
      let keyword = domain.terms.get(key);
      if (!keyword) {
        keyword = { term, questionIds: new Set(), definitions: new Map() };
        domain.terms.set(key, keyword);
      }
      keyword.questionIds.add(question.id);
      if (definition && hasContent(definition)) {
        const definitionKey = keywordKey(definition).replace(/\.$/, '');
        if (definitionKey === key) continue;
        let candidate = keyword.definitions.get(definitionKey);
        if (!candidate) {
          if (keyword.definitions.size === 0) keyword.term = term;
          candidate = { text: definition, questionIds: new Set() };
          keyword.definitions.set(definitionKey, candidate);
        }
        candidate.questionIds.add(question.id);
      }
    }
  }

  return [...domains]
    .filter(([, group]) => group.terms.size > 0)
    .sort(([a], [b]) => a.localeCompare(b, undefined, { numeric: true }))
    .map(([domain, group]) => {
      const terms = [...group.terms.values()]
        .sort((a, b) => a.term.localeCompare(b.term, undefined, { sensitivity: 'base' }))
        .map(({ term, definitions, questionIds }) => {
          const [best] = [...definitions.values()].sort((a, b) =>
            b.questionIds.size - a.questionIds.size || a.text.length - b.text.length
          );
          return { term, definition: best?.text, questionCount: questionIds.size };
        });
      const recap = [...terms]
        .sort((a, b) => b.questionCount - a.questionCount || Number(Boolean(b.definition)) - Number(Boolean(a.definition)))
        .slice(0, 3);

      return { domain, name: group.name || domain, terms, recap };
    });
}
