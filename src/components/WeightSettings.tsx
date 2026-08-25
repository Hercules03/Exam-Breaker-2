import { useState, useEffect, useMemo } from 'react';
import { ReadinessInputs } from '../types/index';
import {
  ReadinessWeightService,
  READINESS_INPUT_KEYS,
  READINESS_DEFAULT_WEIGHTS,
} from '../services/ReadinessWeightService';
import { READINESS_INPUT_LABELS } from '../services/ReadinessService';
import { DomainWeightService } from '../services/DomainWeightService';

/**
 * What each readiness input contributes to the headline score. Editable
 * because the defaults are a starting point, not a fact about any exam.
 */
export function ReadinessWeightEditor({ onChange }: { onChange?: () => void }) {
  const [values, setValues] = useState<Record<keyof ReadinessInputs, number>>(() =>
    ReadinessWeightService.asPercentages()
  );
  const [customised, setCustomised] = useState(() => ReadinessWeightService.isCustomised());

  const total = READINESS_INPUT_KEYS.reduce((sum, key) => sum + (values[key] || 0), 0);
  const balanced = total === 100;

  const save = () => {
    ReadinessWeightService.setPercentages(values);
    setCustomised(true);
    onChange?.();
  };

  const reset = () => {
    ReadinessWeightService.reset();
    setValues(ReadinessWeightService.asPercentages(READINESS_DEFAULT_WEIGHTS));
    setCustomised(false);
    onChange?.();
  };

  return (
    <div className="px-5 py-5">
      <p className="mb-4 max-w-[62ch] text-[13px] leading-[1.6] text-muted">
        Readiness is these four inputs combined. An input with no data behind it is left out and its
        share is spread across the rest, rather than counting as zero.
      </p>

      <div className="flex flex-col gap-3">
        {READINESS_INPUT_KEYS.map((key) => (
          <div key={key} className="flex items-center gap-4">
            <label htmlFor={`weight-${key}`} className="min-w-0 flex-1 text-[13.5px] text-ink">
              {READINESS_INPUT_LABELS[key].split(' · ')[0]}
              <span className="block text-[12px] text-faint">
                {READINESS_INPUT_LABELS[key].split(' · ')[1] ?? ''}
              </span>
            </label>
            <div className="flex flex-shrink-0 items-center gap-1.5">
              <input
                id={`weight-${key}`}
                type="number"
                min={0}
                max={100}
                value={values[key]}
                onChange={(e) =>
                  setValues((prev) => ({ ...prev, [key]: Math.max(0, Number(e.target.value) || 0) }))
                }
                className="w-[68px] rounded-ctl border border-line bg-paper px-2.5 py-1.5 text-right text-[13.5px] text-ink focus:border-accent focus:outline-none"
              />
              <span className="text-[13px] text-faint">%</span>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-hair pt-4">
        <span className={`text-[13px] ${balanced ? 'text-muted' : 'text-alert'}`}>
          Total {total}%{!balanced && ' — must be 100 to save'}
        </span>
        <div className="flex items-center gap-3">
          {customised && (
            <button onClick={reset} className="text-[13px] font-medium text-muted">
              Reset to defaults
            </button>
          )}
          <button
            onClick={save}
            disabled={!balanced}
            className="rounded-ctl bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:bg-chip disabled:text-faint"
          >
            Save weights
          </button>
        </div>
      </div>
    </div>
  );
}

/**
 * Each domain's share of the real exam. The CSV format carries no such figure,
 * so the default is the domain's share of the imported bank — honest, but not
 * the same thing as the published weighting.
 */
export function DomainWeightEditor({
  domainCounts,
  domainNames,
  onChange,
}: {
  domainCounts: Record<string, number>;
  domainNames: Record<string, string>;
  onChange?: () => void;
}) {
  const domains = useMemo(() => Object.keys(domainCounts).sort(), [domainCounts]);
  const [overrides, setOverrides] = useState<Record<string, string>>({});
  const [hasOverrides, setHasOverrides] = useState(() => DomainWeightService.hasOverrides());
  // Bumped on every save so the derived shares below recompute even when the
  // "has overrides" flag itself does not change.
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    const stored = DomainWeightService.getOverrides();
    setOverrides(
      Object.fromEntries(Object.entries(stored).map(([domain, weight]) => [domain, String(Math.round(weight * 100))]))
    );
  }, [domains.length]);

  const effective = useMemo(
    () => DomainWeightService.resolve(domainCounts),
    [domainCounts, revision]
  );

  const claimed = Object.values(overrides)
    .map((value) => Number(value))
    .filter((value) => Number.isFinite(value) && value > 0)
    .reduce((sum, value) => sum + value, 0);
  const overCommitted = claimed > 100;

  const save = () => {
    for (const domain of domains) {
      const raw = overrides[domain];
      const value = raw === undefined || raw.trim() === '' ? null : Number(raw);
      DomainWeightService.setOverride(
        domain,
        value === null || !Number.isFinite(value) || value <= 0 ? null : value / 100
      );
    }
    setHasOverrides(DomainWeightService.hasOverrides());
    setRevision((r) => r + 1);
    onChange?.();
  };

  const clearAll = () => {
    DomainWeightService.clear();
    setOverrides({});
    setHasOverrides(false);
    setRevision((r) => r + 1);
    onChange?.();
  };

  if (domains.length === 0) {
    return (
      <div className="px-5 py-5 text-[13.5px] text-muted">
        Import a question bank and its domains appear here.
      </div>
    );
  }

  return (
    <div className="px-5 py-5">
      <p className="mb-4 max-w-[62ch] text-[13px] leading-[1.6] text-muted">
        Used to weight accuracy and to show each domain&rsquo;s stake in Analytics. Left empty, a
        domain takes its share of the imported bank. Set the published figures here if you know them
        — anything you leave empty splits whatever percentage is left over.
      </p>

      <div className="flex flex-col gap-3">
        {domains.map((domain) => {
          const share = Math.round((effective[domain] ?? 0) * 100);
          const isOverridden = Boolean(overrides[domain]?.trim());
          return (
            <div key={domain} className="flex items-center gap-4">
              <label htmlFor={`domain-${domain}`} className="min-w-0 flex-1 text-[13.5px] text-ink">
                {domainNames[domain] || domain}
                <span className="block text-[12px] text-faint">
                  {domainCounts[domain]} question{domainCounts[domain] === 1 ? '' : 's'}
                  {!isOverridden && ` · ${share}% from bank share`}
                </span>
              </label>
              <div className="flex flex-shrink-0 items-center gap-1.5">
                <input
                  id={`domain-${domain}`}
                  type="number"
                  min={0}
                  max={100}
                  placeholder="auto"
                  value={overrides[domain] ?? ''}
                  onChange={(e) =>
                    setOverrides((prev) => ({ ...prev, [domain]: e.target.value }))
                  }
                  className="w-[68px] rounded-ctl border border-line bg-paper px-2.5 py-1.5 text-right text-[13.5px] text-ink placeholder:text-faint focus:border-accent focus:outline-none"
                />
                <span className="text-[13px] text-faint">%</span>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-hair pt-4">
        <span className={`text-[13px] ${overCommitted ? 'text-alert' : 'text-muted'}`}>
          {claimed === 0
            ? 'All domains on bank share'
            : `${claimed}% assigned${overCommitted ? ' — over 100%' : `, ${100 - claimed}% split by bank share`}`}
        </span>
        <div className="flex items-center gap-3">
          {hasOverrides && (
            <button onClick={clearAll} className="text-[13px] font-medium text-muted">
              Clear overrides
            </button>
          )}
          <button
            onClick={save}
            disabled={overCommitted}
            className="rounded-ctl bg-accent px-3.5 py-2 text-[13px] font-semibold text-white hover:bg-accent-hover disabled:bg-chip disabled:text-faint"
          >
            Save weights
          </button>
        </div>
      </div>
    </div>
  );
}
