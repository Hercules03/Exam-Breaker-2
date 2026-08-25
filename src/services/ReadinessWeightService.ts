import { ReadinessInputs } from '../types/index';

const STORAGE_KEY = 'readinessWeights';

/**
 * What each input contributes to the readiness score, as a share of 1.
 *
 * These are a starting point, not a claim about any particular exam — which is
 * why they are editable. Accuracy leads because it is the closest proxy for
 * sitting the paper today; coverage and retention temper it, since a high
 * accuracy over a quarter of the bank means much less than the same figure
 * over all of it.
 */
export const READINESS_DEFAULT_WEIGHTS: Record<keyof ReadinessInputs, number> = {
  coverage: 0.2,
  accuracy: 0.4,
  retention: 0.2,
  mockScore: 0.2,
};

export const READINESS_INPUT_KEYS = Object.keys(
  READINESS_DEFAULT_WEIGHTS
) as (keyof ReadinessInputs)[];

export class ReadinessWeightService {
  /** Configured weights, normalised to sum to 1. Falls back to the defaults. */
  static get(): Record<keyof ReadinessInputs, number> {
    let stored: Partial<Record<keyof ReadinessInputs, number>> | null = null;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      stored = raw ? JSON.parse(raw) : null;
    } catch {
      stored = null;
    }
    if (!stored) return { ...READINESS_DEFAULT_WEIGHTS };

    const merged = { ...READINESS_DEFAULT_WEIGHTS, ...stored };
    for (const key of READINESS_INPUT_KEYS) {
      const value = merged[key];
      if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) {
        return { ...READINESS_DEFAULT_WEIGHTS };
      }
    }

    const total = READINESS_INPUT_KEYS.reduce((sum, key) => sum + merged[key], 0);
    if (total <= 0) return { ...READINESS_DEFAULT_WEIGHTS };

    return Object.fromEntries(
      READINESS_INPUT_KEYS.map((key) => [key, merged[key] / total])
    ) as Record<keyof ReadinessInputs, number>;
  }

  /** Store weights given as percentages. They are normalised on read. */
  static setPercentages(percentages: Record<keyof ReadinessInputs, number>): void {
    const weights = Object.fromEntries(
      READINESS_INPUT_KEYS.map((key) => [key, Math.max(0, percentages[key]) / 100])
    );
    localStorage.setItem(STORAGE_KEY, JSON.stringify(weights));
  }

  static reset(): void {
    localStorage.removeItem(STORAGE_KEY);
  }

  static isCustomised(): boolean {
    return localStorage.getItem(STORAGE_KEY) !== null;
  }

  /** Whole percentages that sum to exactly 100, for display and editing. */
  static asPercentages(
    weights: Record<keyof ReadinessInputs, number> = this.get()
  ): Record<keyof ReadinessInputs, number> {
    const raw = READINESS_INPUT_KEYS.map((key) => weights[key] * 100);
    const rounded = raw.map((value) => Math.round(value));
    // Rounding can drift off 100; put the difference on the largest share.
    const drift = 100 - rounded.reduce((sum, value) => sum + value, 0);
    if (drift !== 0) {
      let largest = 0;
      for (let i = 1; i < rounded.length; i++) {
        if (rounded[i] > rounded[largest]) largest = i;
      }
      rounded[largest] += drift;
    }
    return Object.fromEntries(
      READINESS_INPUT_KEYS.map((key, i) => [key, rounded[i]])
    ) as Record<keyof ReadinessInputs, number>;
  }
}
