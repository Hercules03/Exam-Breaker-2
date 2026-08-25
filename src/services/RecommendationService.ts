import { BankRow } from '../types/index';
import { BankService } from './BankService';
import { ProgressService } from './ProgressService';

export interface Recommendation {
  questionIds: number[];
  domain?: string;
  domainName?: string;
  label: string;
  /** "9 previously wrong · 6 never attempted · about 18 minutes" */
  detail: string;
  estimatedMinutes: number;
}

/** Rough pace used to estimate how long a drill will take. */
const SECONDS_PER_QUESTION = 72;
const TARGET_SIZE = 15;

export class RecommendationService {
  /**
   * The one drill the app would pick for you: the weakest domain that still
   * has questions worth doing, filled with what is due, then what was missed,
   * then what has never been seen.
   */
  static async next(): Promise<Recommendation | null> {
    const [rows, domainStats] = await Promise.all([
      BankService.getRows(),
      ProgressService.getAllDomainStats(),
    ]);
    if (rows.length === 0) return null;

    const now = Date.now();
    const isDue = (row: BankRow) => row.dueAt !== null && new Date(row.dueAt).getTime() <= now;

    const weakest = domainStats
      .filter((stat) => stat.totalQuestions > 0)
      .sort((a, b) => a.masteryPercentage - b.masteryPercentage)[0];

    const pool = weakest ? rows.filter((row) => row.question.domain === weakest.domain) : rows;
    const candidates = pool.length >= 5 ? pool : rows;

    const due = candidates.filter(isDue);
    const wrong = candidates.filter((row) => row.status === 'answeredIncorrectly' && !isDue(row));
    const unseen = candidates.filter((row) => row.status === 'unanswered' && !isDue(row));

    const picked: BankRow[] = [];
    for (const group of [due, wrong, unseen]) {
      for (const row of group) {
        if (picked.length >= TARGET_SIZE) break;
        picked.push(row);
      }
    }

    if (picked.length === 0) return null;

    const dueCount = picked.filter(isDue).length;
    const wrongCount = picked.filter((row) => row.status === 'answeredIncorrectly' && !isDue(row)).length;
    const unseenCount = picked.filter((row) => row.status === 'unanswered' && !isDue(row)).length;

    const parts: string[] = [];
    if (dueCount > 0) parts.push(`${dueCount} due for review`);
    if (wrongCount > 0) parts.push(`${wrongCount} previously wrong`);
    if (unseenCount > 0) parts.push(`${unseenCount} never attempted`);

    const estimatedMinutes = Math.max(1, Math.round((picked.length * SECONDS_PER_QUESTION) / 60));
    parts.push(`about ${estimatedMinutes} minutes`);

    const useDomain = candidates === pool && weakest;

    return {
      questionIds: picked.map((row) => row.question.id),
      domain: useDomain ? weakest.domain : undefined,
      domainName: useDomain ? weakest.domainName || weakest.domain : undefined,
      label: useDomain ? 'Weak area drill' : 'Mixed drill',
      detail: parts.join(' · '),
      estimatedMinutes,
    };
  }
}
