const STORAGE_KEY = 'domainWeights';

/**
 * Each domain's share of the real exam.
 *
 * The CSV format carries no such figure, so the default is each domain's share
 * of the imported bank — honest, but not the same thing. Users who know the
 * published weighting can override it in Settings.
 */
export class DomainWeightService {
  static getOverrides(): Record<string, number> {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  }

  static setOverride(domain: string, weight: number | null): void {
    const overrides = this.getOverrides();
    if (weight === null) delete overrides[domain];
    else overrides[domain] = weight;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(overrides));
  }

  static clear(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  static hasOverrides(): boolean {
    return Object.keys(this.getOverrides()).length > 0;
  }

  /**
   * Weights that sum to 1. Overridden domains keep their stated share; the
   * remainder is split between the rest in proportion to their bank share.
   */
  static resolve(counts: Record<string, number>): Record<string, number> {
    const domains = Object.keys(counts);
    const total = domains.reduce((sum, d) => sum + counts[d], 0);
    if (total === 0) return {};

    const overrides = this.getOverrides();
    const overridden = domains.filter((d) => typeof overrides[d] === 'number');
    if (overridden.length === 0) {
      return Object.fromEntries(domains.map((d) => [d, counts[d] / total]));
    }

    const claimed = overridden.reduce((sum, d) => sum + overrides[d], 0);
    const remaining = Math.max(0, 1 - claimed);
    const rest = domains.filter((d) => !overridden.includes(d));
    const restTotal = rest.reduce((sum, d) => sum + counts[d], 0);

    const resolved: Record<string, number> = {};
    for (const d of overridden) resolved[d] = overrides[d];
    for (const d of rest) {
      resolved[d] = restTotal > 0 ? (counts[d] / restTotal) * remaining : 0;
    }
    return resolved;
  }
}
