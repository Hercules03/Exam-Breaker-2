import { useState, useMemo } from 'react';
import { Search, Play, Upload, Bookmark, Flag, ChevronsUpDown, Layers, Check } from 'lucide-react';
import { useBank } from '../hooks/useBank';
import { useBookmarkedIds } from '../hooks/useBookmarks';
import { BankRow, StudySessionConfig } from '../types/index';
import { PageType, NavigationMode } from '../App';
import {
  BankService,
  BankStatusFilter,
  BankSort,
  BANK_SORT_LABELS,
} from '../services/BankService';
import { AnswerService } from '../services/AnswerService';
import { BookmarkService } from '../services/BookmarkService';
import { ReviewService } from '../services/ReviewService';
import { EmptyState } from '../components/EmptyState';

interface QuestionListPageProps {
  onSelectQuestion: (id: number, navigationMode?: NavigationMode) => void;
  onNavigate: (
    page: PageType,
    questionId?: number,
    domain?: string,
    navigationMode?: NavigationMode
  ) => void;
  onStartStudySession?: (config: StudySessionConfig) => void;
}

const STATUS_FILTERS: { key: BankStatusFilter; label: string }[] = [
  { key: 'wrongLastTime', label: 'Wrong last time' },
  { key: 'neverAttempted', label: 'Never attempted' },
  { key: 'correct', label: 'Correct' },
  { key: 'bookmarked', label: 'Bookmarked' },
  { key: 'flaggedInMocks', label: 'Flagged in mocks' },
];

export default function QuestionListPage({
  onSelectQuestion,
  onNavigate,
  onStartStudySession,
}: QuestionListPageProps) {
  const { rows, loading, refresh } = useBank();
  const { refresh: refreshBookmarks } = useBookmarkedIds();
  const [statusFilters, setStatusFilters] = useState<Set<BankStatusFilter>>(new Set());
  const [domainFilters, setDomainFilters] = useState<Set<string>>(new Set());
  const [search, setSearch] = useState('');
  const [sort, setSort] = useState<BankSort>('mostMissed');
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [working, setWorking] = useState(false);

  const domains = useMemo(() => {
    const map = new Map<string, string>();
    for (const row of rows) map.set(row.question.domain, row.question.domainName || row.question.domain);
    return Array.from(map, ([domain, name]) => ({ domain, name })).sort((a, b) =>
      a.domain.localeCompare(b.domain)
    );
  }, [rows]);

  const statusCounts = useMemo(() => {
    const counts = {} as Record<BankStatusFilter, number>;
    for (const { key } of STATUS_FILTERS) {
      counts[key] = rows.filter((row) => BankService.matchesStatus(row, key)).length;
    }
    return counts;
  }, [rows]);

  const filtered = useMemo(() => {
    let result = rows;
    if (statusFilters.size > 0) {
      result = result.filter((row) =>
        Array.from(statusFilters).some((filter) => BankService.matchesStatus(row, filter))
      );
    }
    if (domainFilters.size > 0) {
      result = result.filter((row) => domainFilters.has(row.question.domain));
    }
    const term = search.trim().toLowerCase();
    if (term) {
      result = result.filter(
        (row) =>
          row.question.stem.toLowerCase().includes(term) ||
          row.question.keywords.toLowerCase().includes(term)
      );
    }
    return BankService.sort(result, sort);
  }, [rows, statusFilters, domainFilters, search, sort]);

  const toggleSet = <T,>(set: Set<T>, value: T): Set<T> => {
    const next = new Set(set);
    if (next.has(value)) next.delete(value);
    else next.add(value);
    return next;
  };

  const filterSummary = useMemo(() => {
    const parts: string[] = [];
    if (domainFilters.size > 0) parts.push(Array.from(domainFilters).join(', '));
    if (statusFilters.size > 0) {
      parts.push(
        Array.from(statusFilters)
          .map((key) => STATUS_FILTERS.find((f) => f.key === key)!.label.toLowerCase())
          .join(', ')
      );
    }
    return parts.join(' · ');
  }, [domainFilters, statusFilters]);

  const drill = (ids: number[], label: string) => {
    if (ids.length === 0 || !onStartStudySession) return;
    onStartStudySession({ mode: 'shuffle', questionIds: ids, label });
  };

  const bulkBookmark = async () => {
    setWorking(true);
    try {
      const ids = Array.from(selected);
      const bookmarked = await BookmarkService.getBookmarkedQuestionIds();
      await Promise.all(ids.filter((id) => !bookmarked.has(id)).map((id) => BookmarkService.toggle(id)));
      setSelected(new Set());
      await Promise.all([refresh(), refreshBookmarks()]);
    } finally {
      setWorking(false);
    }
  };

  const bulkReset = async () => {
    setWorking(true);
    try {
      await AnswerService.resetAttempts(Array.from(selected));
      setSelected(new Set());
      await refresh();
    } finally {
      setWorking(false);
    }
  };

  if (loading) {
    return <div className="py-24 text-center text-sm text-faint">Loading…</div>;
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        icon={<Layers className="h-6 w-6" />}
        title="No questions yet"
        description="Import a CSV to start, or load the bundled sample to see how the app works before committing your own bank."
        actionLabel="Import CSV"
        onAction={() => onNavigate('settings')}
      />
    );
  }

  return (
    <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:gap-7">
      <FilterRail
        statusCounts={statusCounts}
        statusFilters={statusFilters}
        domainFilters={domainFilters}
        domains={domains}
        onToggleStatus={(key) => setStatusFilters((prev) => toggleSet(prev, key))}
        onToggleDomain={(domain) => setDomainFilters((prev) => toggleSet(prev, domain))}
      />

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="text-[22px] font-semibold tracking-[-0.018em] text-ink">Question bank</h2>
            <div className="mt-1 text-[13px] text-faint">
              {filtered.length} of {rows.length} shown
              {filterSummary && ` · ${filterSummary}`}
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              onClick={() => onNavigate('settings')}
              className="flex items-center gap-2 rounded-ctl border border-chip-border bg-card px-3.5 py-2.5 text-[13px] font-medium text-ink hover:bg-chip"
            >
              <Upload className="h-[15px] w-[15px]" />
              Import CSV
            </button>
            {onStartStudySession && filtered.length > 0 && (
              <button
                onClick={() => drill(filtered.map((r) => r.question.id), 'Bank drill')}
                className="flex items-center gap-2 rounded-ctl bg-accent px-3.5 py-2.5 text-[13px] font-semibold text-white hover:bg-accent-hover"
              >
                <Play className="h-[14px] w-[14px] fill-current" />
                Drill these {filtered.length}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center gap-2.5">
          <div className="flex min-w-[200px] flex-1 items-center gap-2.5 rounded-ctl border border-line bg-card px-3.5 py-2.5">
            <Search className="h-[15px] w-[15px] flex-shrink-0 text-faint" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search question text or keywords"
              className="min-w-0 flex-1 bg-transparent text-[13.5px] text-ink placeholder:text-faint focus:outline-none"
            />
          </div>
          <label className="flex items-center gap-2 rounded-ctl border border-line bg-card px-3.5 py-2.5 text-[12.5px] text-muted">
            <span className="whitespace-nowrap">Sort:</span>
            <select
              value={sort}
              onChange={(e) => setSort(e.target.value as BankSort)}
              className="bg-transparent text-[12.5px] font-medium text-ink focus:outline-none"
            >
              {(Object.keys(BANK_SORT_LABELS) as BankSort[]).map((key) => (
                <option key={key} value={key}>
                  {BANK_SORT_LABELS[key]}
                </option>
              ))}
            </select>
            <ChevronsUpDown className="h-[13px] w-[13px] flex-shrink-0 text-faint" />
          </label>
        </div>

        {selected.size > 0 && (
          <div className="mt-3 flex flex-wrap items-center justify-between gap-3 rounded-card border border-line bg-sunk px-4 py-2.5">
            <span className="text-[13px] font-medium text-ink">{selected.size} selected</span>
            <div className="flex flex-wrap items-center gap-3 text-[13px] font-medium">
              {onStartStudySession && (
                <button
                  onClick={() => drill(Array.from(selected), 'Selected questions')}
                  className="flex items-center gap-1.5 text-accent"
                >
                  <Play className="h-[13px] w-[13px] fill-current" />
                  Drill selected
                </button>
              )}
              <button onClick={bulkBookmark} disabled={working} className="text-muted disabled:opacity-50">
                Bookmark
              </button>
              <button onClick={bulkReset} disabled={working} className="text-alert disabled:opacity-50">
                Reset attempts
              </button>
              <button onClick={() => setSelected(new Set())} className="text-faint">
                Clear
              </button>
            </div>
          </div>
        )}

        <BankTable
          rows={filtered}
          selected={selected}
          onToggleRow={(id) => setSelected((prev) => toggleSet(prev, id))}
          onToggleAll={() =>
            setSelected((prev) =>
              prev.size === filtered.length
                ? new Set()
                : new Set(filtered.map((row) => row.question.id))
            )
          }
          onOpen={onSelectQuestion}
        />
      </div>
    </div>
  );
}

function FilterRail({
  statusCounts,
  statusFilters,
  domainFilters,
  domains,
  onToggleStatus,
  onToggleDomain,
}: {
  statusCounts: Record<BankStatusFilter, number>;
  statusFilters: Set<BankStatusFilter>;
  domainFilters: Set<string>;
  domains: { domain: string; name: string }[];
  onToggleStatus: (key: BankStatusFilter) => void;
  onToggleDomain: (domain: string) => void;
}) {
  return (
    <aside className="flex flex-shrink-0 flex-col gap-5 lg:w-[196px]">
      <div>
        <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
          Status
        </div>
        <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-0.5">
          {STATUS_FILTERS.map(({ key, label }) => (
            <FilterToggle
              key={key}
              label={label}
              count={statusCounts[key]}
              active={statusFilters.has(key)}
              onClick={() => onToggleStatus(key)}
            />
          ))}
        </div>
      </div>

      {domains.length > 0 && (
        <div>
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-[0.09em] text-faint">
            Domain
          </div>
          <div className="flex flex-wrap gap-1.5 lg:flex-col lg:gap-0.5">
            {domains.map(({ domain, name }) => (
              <FilterToggle
                key={domain}
                label={name}
                active={domainFilters.has(domain)}
                onClick={() => onToggleDomain(domain)}
              />
            ))}
          </div>
        </div>
      )}
    </aside>
  );
}

function FilterToggle({
  label,
  count,
  active,
  onClick,
}: {
  label: string;
  count?: number;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      onClick={onClick}
      aria-pressed={active}
      className={`flex items-center gap-2 rounded-ctl px-2.5 py-1.5 text-left text-[13px] transition-colors ${
        active ? 'bg-card font-medium text-ink' : 'text-muted hover:text-ink'
      }`}
    >
      <span
        className={`flex h-[15px] w-[15px] flex-shrink-0 items-center justify-center rounded-[4px] border ${
          active ? 'border-accent bg-accent text-white' : 'border-chip-border bg-card'
        }`}
      >
        {active && <Check className="h-[11px] w-[11px]" strokeWidth={3} />}
      </span>
      <span className="min-w-0 truncate">{label}</span>
      {count !== undefined && <span className="ml-auto flex-shrink-0 text-faint">{count}</span>}
    </button>
  );
}

function BankTable({
  rows,
  selected,
  onToggleRow,
  onToggleAll,
  onOpen,
}: {
  rows: BankRow[];
  selected: Set<number>;
  onToggleRow: (id: number) => void;
  onToggleAll: () => void;
  onOpen: (id: number) => void;
}) {
  if (rows.length === 0) {
    return (
      <div className="mt-4 rounded-card border border-line bg-card px-6 py-12 text-center text-[14px] text-muted">
        Nothing matches those filters.
      </div>
    );
  }

  const allSelected = rows.length > 0 && selected.size === rows.length;

  return (
    <div className="mt-3 overflow-hidden rounded-card border border-line bg-card">
      {/* Desktop table */}
      <div className="hidden lg:block">
        <div className="grid grid-cols-[34px_58px_1fr_150px_74px_78px_104px_34px] items-center gap-2 border-b border-line bg-sunk px-4 py-2.5 text-[11px] font-semibold uppercase tracking-[0.07em] text-faint">
          <button onClick={onToggleAll} aria-label="Select all rows" className="flex justify-center">
            <CheckBox checked={allSelected} />
          </button>
          <span>No.</span>
          <span>Question</span>
          <span>Domain</span>
          <span className="text-right">Attempts</span>
          <span className="text-right">Last</span>
          <span className="text-right">Next review</span>
          <span />
        </div>
        {rows.map((row) => (
          <div
            key={row.question.id}
            className="grid grid-cols-[34px_58px_1fr_150px_74px_78px_104px_34px] items-center gap-2 border-b border-line-hair px-4 py-3 text-[13.5px] last:border-b-0 hover:bg-sunk"
          >
            <button
              onClick={() => onToggleRow(row.question.id)}
              aria-label={`Select question ${row.question.id}`}
              className="flex justify-center"
            >
              <CheckBox checked={selected.has(row.question.id)} />
            </button>
            <span className="text-muted">{String(row.question.id).padStart(3, '0')}</span>
            <button
              onClick={() => onOpen(row.question.id)}
              className="min-w-0 truncate text-left text-ink hover:text-accent"
              title={row.question.stem}
            >
              {row.question.stem}
            </button>
            <span className="truncate text-muted">{row.question.domainName || row.question.domain}</span>
            <span className="text-right text-muted">{row.attempts}</span>
            <span className="text-right">
              <LastResult result={row.lastResult} />
            </span>
            <span className="text-right text-muted">{ReviewService.formatDue(row.dueAt)}</span>
            <span className="flex justify-center text-faint">
              {row.isBookmarked && <Bookmark className="h-[14px] w-[14px] fill-current" />}
              {!row.isBookmarked && row.isFlagged && <Flag className="h-[14px] w-[14px] fill-current" />}
            </span>
          </div>
        ))}
      </div>

      {/* Mobile rows — the canvas never draws a phone bank, so it stays a list */}
      <div className="lg:hidden">
        {rows.map((row) => (
          <div
            key={row.question.id}
            className="flex items-start gap-3 border-b border-line-hair px-4 py-3.5 last:border-b-0"
          >
            <button
              onClick={() => onToggleRow(row.question.id)}
              aria-label={`Select question ${row.question.id}`}
              className="mt-0.5"
            >
              <CheckBox checked={selected.has(row.question.id)} />
            </button>
            <button onClick={() => onOpen(row.question.id)} className="min-w-0 flex-1 text-left">
              <div className="line-clamp-2 text-[14px] leading-[1.45] text-ink">{row.question.stem}</div>
              <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11.5px] text-faint">
                <span>{String(row.question.id).padStart(3, '0')}</span>
                <span>·</span>
                <span className="truncate">{row.question.domainName || row.question.domain}</span>
                <span>·</span>
                <span>
                  {row.attempts} attempt{row.attempts === 1 ? '' : 's'}
                </span>
                {row.dueAt && (
                  <>
                    <span>·</span>
                    <span>{ReviewService.formatDue(row.dueAt)}</span>
                  </>
                )}
              </div>
            </button>
            <div className="flex flex-shrink-0 items-center gap-2 pt-0.5">
              <LastResult result={row.lastResult} />
              {row.isBookmarked && <Bookmark className="h-[14px] w-[14px] fill-current text-faint" />}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

function CheckBox({ checked }: { checked: boolean }) {
  return (
    <span
      className={`flex h-[15px] w-[15px] items-center justify-center rounded-[4px] border ${
        checked ? 'border-accent bg-accent text-white' : 'border-chip-border bg-card'
      }`}
    >
      {checked && <Check className="h-[11px] w-[11px]" strokeWidth={3} />}
    </span>
  );
}

function LastResult({ result }: { result: 'correct' | 'incorrect' | null }) {
  if (!result) return <span className="text-faint">—</span>;
  return (
    <span
      className={`inline-block rounded-[5px] px-2 py-0.5 text-[11.5px] font-medium ${
        result === 'correct' ? 'bg-accent-wash text-accent' : 'bg-alert-wash text-alert'
      }`}
    >
      {result === 'correct' ? 'Correct' : 'Wrong'}
    </span>
  );
}
