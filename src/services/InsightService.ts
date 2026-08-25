import { DomainStats, Readiness, ReadinessInputs } from '../types/index';
import { READINESS_INPUT_LABELS, PASS_LINE } from './ReadinessService';

export interface Insight {
  severity: 'high' | 'medium' | 'low';
  text: string;
}

/**
 * "Where the risk is" — the few statements about the data that are worth
 * acting on, ordered by how much they move the score.
 */
export class InsightService {
  static build(input: {
    readiness: Readiness | null;
    domainStats: DomainStats[];
    domainWeights: Record<string, number>;
    unseenCount: number;
    totalQuestions: number;
    recentDays: { date: string; studied: number }[];
  }): Insight[] {
    const { readiness, domainStats, domainWeights, unseenCount, totalQuestions, recentDays } = input;
    const insights: Insight[] = [];

    const weakest = [...domainStats]
      .filter((s) => s.totalQuestions > 0)
      .sort((a, b) => a.masteryPercentage - b.masteryPercentage)[0];

    if (weakest && weakest.masteryPercentage < PASS_LINE) {
      const share = Math.round((domainWeights[weakest.domain] ?? 0) * 100);
      insights.push({
        severity: 'high',
        text: `${weakest.domainName || weakest.domain} is ${share}% of the exam and your weakest at ${weakest.masteryPercentage} mastery. Closing half that gap is the single biggest move available.`,
      });
    }

    if (unseenCount > 0 && totalQuestions > 0) {
      const share = Math.round((unseenCount / totalQuestions) * 100);
      insights.push({
        severity: unseenCount / totalQuestions > 0.25 ? 'high' : 'medium',
        text: `${unseenCount} question${unseenCount === 1 ? ' has' : 's have'} never been attempted — ${share}% of the bank. Until they are, accuracy is measured on the half you have already seen.`,
      });
    }

    if (readiness) {
      const scored = (Object.keys(readiness.inputs) as (keyof ReadinessInputs)[]).filter(
        (key) => !readiness.incomplete.includes(key)
      );
      const weakestInput = scored.sort((a, b) => readiness.inputs[a] - readiness.inputs[b])[0];
      if (weakestInput && readiness.inputs[weakestInput] < PASS_LINE) {
        insights.push({
          severity: 'medium',
          text: `${READINESS_INPUT_LABELS[weakestInput].split(' · ')[0]} is the weakest input at ${readiness.inputs[weakestInput]}, so it is what holds readiness down most.`,
        });
      }
      for (const missing of readiness.incomplete) {
        insights.push({
          severity: 'low',
          text: `${READINESS_INPUT_LABELS[missing].split(' · ')[0]} has no data behind it yet, so readiness is computed without it.`,
        });
      }
    }

    const gaps = countGaps(recentDays);
    if (gaps >= 2) {
      insights.push({
        severity: 'medium',
        text: `${gaps} study gap${gaps === 1 ? '' : 's'} in the period shown. Retention drops most across gaps.`,
      });
    }

    const order = { high: 0, medium: 1, low: 2 };
    return insights.sort((a, b) => order[a.severity] - order[b.severity]).slice(0, 4);
  }
}

/** A gap is a run of one or more days with nothing answered, before today. */
function countGaps(days: { studied: number }[]): number {
  let gaps = 0;
  let inGap = false;
  for (const day of days.slice(0, -1)) {
    if (day.studied === 0) {
      if (!inGap) gaps++;
      inGap = true;
    } else {
      inGap = false;
    }
  }
  return gaps;
}
