import { db } from '../db/database';
import { Readiness, ReadinessInputs, ReadinessSnapshot, UserAnswer, Question, SavedExamResult } from '../types/index';
import { DomainWeightService } from './DomainWeightService';
import { ReadinessWeightService } from './ReadinessWeightService';

/**
 * How readiness is built.
 *
 * Four inputs, each scored 0-100, combined with weights that the user can set
 * in Settings. The weights are read through a service rather than baked in, so
 * the Analytics breakdown can reconstruct the headline number exactly — the
 * point is that the figure is arguable.
 */

export const READINESS_INPUT_LABELS: Record<keyof ReadinessInputs, string> = {
  coverage: 'Coverage · share of the bank seen',
  accuracy: 'Accuracy · weighted by domain',
  retention: 'Retention · repeat performance',
  mockScore: 'Mock exam scores',
};

interface ReadinessSource {
  questions: Question[];
  answers: UserAnswer[];
  exams: SavedExamResult[];
}

/** The pass line the readiness bar is drawn against. */
export const PASS_LINE = 70;

function todayString(date: Date = new Date()): string {
  return date.toISOString().split('T')[0];
}

function clamp(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

export class ReadinessService {
  /**
   * Compute readiness from everything recorded up to `asOf`.
   * Passing an earlier date is what makes backfilling the history possible.
   */
  static async compute(asOf: Date = new Date()): Promise<Readiness> {
    const source = await this.loadSource();
    return this.computeFrom(source, asOf);
  }

  /** Read every table once, so a backfill loop does not re-read per day. */
  private static async loadSource(): Promise<ReadinessSource> {
    const [questions, answers, exams] = await Promise.all([
      db.questions.toArray(),
      db.userAnswers.toArray(),
      db.examResults.toArray(),
    ]);
    return { questions, answers, exams };
  }

  private static computeFrom(source: ReadinessSource, asOf: Date): Readiness {
    const cutoff = asOf.getTime();
    const { questions } = source;
    const answers = source.answers.filter((a) => new Date(a.answeredAt).getTime() <= cutoff);
    const exams = source.exams.filter((e) => new Date(e.completedAt).getTime() <= cutoff);

    const incomplete: (keyof ReadinessInputs)[] = [];

    // Latest attempt per question, plus the full attempt list.
    const byQuestion = new Map<number, UserAnswer[]>();
    for (const answer of answers) {
      const list = byQuestion.get(answer.questionId) ?? [];
      list.push(answer);
      byQuestion.set(answer.questionId, list);
    }
    for (const list of byQuestion.values()) {
      list.sort((a, b) => new Date(b.answeredAt).getTime() - new Date(a.answeredAt).getTime());
    }

    // --- coverage -------------------------------------------------------
    let coverage = 0;
    if (questions.length === 0) {
      incomplete.push('coverage');
    } else {
      const seen = questions.filter((q) => byQuestion.has(q.id)).length;
      coverage = (seen / questions.length) * 100;
    }

    // --- accuracy, weighted by each domain's share of the exam ----------
    let accuracy = 0;
    const counts: Record<string, number> = {};
    for (const question of questions) {
      counts[question.domain] = (counts[question.domain] ?? 0) + 1;
    }
    const weights = DomainWeightService.resolve(counts);

    const domainAccuracy: Record<string, { correct: number; total: number }> = {};
    for (const question of questions) {
      const latest = byQuestion.get(question.id)?.[0];
      if (!latest) continue;
      const bucket = (domainAccuracy[question.domain] ??= { correct: 0, total: 0 });
      bucket.total++;
      if (latest.isCorrect) bucket.correct++;
    }

    const scoredDomains = Object.keys(domainAccuracy);
    if (scoredDomains.length === 0) {
      incomplete.push('accuracy');
    } else {
      // Re-normalise across the domains that actually have answers, so an
      // untouched domain lowers coverage rather than silently zeroing accuracy.
      const weightSum = scoredDomains.reduce((sum, d) => sum + (weights[d] ?? 0), 0);
      if (weightSum > 0) {
        for (const domain of scoredDomains) {
          const { correct, total } = domainAccuracy[domain];
          accuracy += ((weights[domain] ?? 0) / weightSum) * (correct / total) * 100;
        }
      }
    }

    // --- retention: how repeat attempts hold up -------------------------
    let retention = 0;
    const repeated = Array.from(byQuestion.values()).filter((list) => list.length >= 2);
    if (repeated.length === 0) {
      incomplete.push('retention');
    } else {
      const held = repeated.filter((list) => list[0].isCorrect).length;
      retention = (held / repeated.length) * 100;
    }

    // --- mock exam scores: the most recent three ------------------------
    let mockScore = 0;
    if (exams.length === 0) {
      incomplete.push('mockScore');
    } else {
      const recent = [...exams]
        .sort((a, b) => new Date(b.completedAt).getTime() - new Date(a.completedAt).getTime())
        .slice(0, 3);
      const scores = recent.map((exam) =>
        exam.catData ? exam.catData.scaledScore / 10 : exam.percentage
      );
      mockScore = scores.reduce((sum, s) => sum + s, 0) / scores.length;
    }

    const inputs: ReadinessInputs = {
      coverage: clamp(coverage),
      accuracy: clamp(accuracy),
      retention: clamp(retention),
      mockScore: clamp(mockScore),
    };

    // An input with no data behind it would drag the score toward zero for a
    // reason the user cannot act on, so it is dropped and its weight is shared
    // out between the inputs that do have data.
    const present = (Object.keys(inputs) as (keyof ReadinessInputs)[]).filter(
      (key) => !incomplete.includes(key)
    );
    const inputWeights = ReadinessWeightService.get();
    const weightSum = present.reduce((sum, key) => sum + inputWeights[key], 0);
    const score =
      weightSum > 0
        ? present.reduce((sum, key) => sum + (inputWeights[key] / weightSum) * inputs[key], 0)
        : 0;

    return { score: clamp(score), inputs, incomplete };
  }

  static async getLatestSnapshot(): Promise<ReadinessSnapshot | undefined> {
    const all = await db.readinessSnapshots.toArray();
    if (all.length === 0) return undefined;
    return all.sort((a, b) => b.date.localeCompare(a.date))[0];
  }

  static async storeSnapshot(readiness: Readiness, date: Date = new Date()): Promise<void> {
    const key = todayString(date);
    const row: ReadinessSnapshot = {
      date: key,
      score: readiness.score,
      coverage: readiness.inputs.coverage,
      accuracy: readiness.inputs.accuracy,
      retention: readiness.inputs.retention,
      mockScore: readiness.inputs.mockScore,
    };
    const existing = await db.readinessSnapshots.where('date').equals(key).first();
    if (existing?.id !== undefined) {
      await db.readinessSnapshots.update(existing.id, row);
    } else {
      await db.readinessSnapshots.add(row);
    }
  }

  /**
   * Recompute, store today's snapshot and report the movement — used by the
   * drill summary to show "68 → 71".
   */
  static async snapshotWithPrevious(): Promise<{ before: number; after: number }> {
    const previous = await this.getLatestSnapshot();
    const readiness = await this.compute();
    await this.storeSnapshot(readiness);
    return { before: previous?.score ?? readiness.score, after: readiness.score };
  }

  /**
   * Snapshots for the last `days` days. On first run the table is empty, so
   * the history is reconstructed from the answers and exams already on record
   * rather than starting the chart from nothing.
   */
  static async getHistory(days = 30): Promise<ReadinessSnapshot[]> {
    const stored = await db.readinessSnapshots.toArray();
    if (stored.length === 0) {
      await this.backfill(days);
      return (await db.readinessSnapshots.toArray()).sort((a, b) => a.date.localeCompare(b.date));
    }

    const cutoff = todayString(new Date(Date.now() - days * 24 * 60 * 60 * 1000));
    return stored.filter((s) => s.date >= cutoff).sort((a, b) => a.date.localeCompare(b.date));
  }

  static async backfill(days = 30): Promise<void> {
    const source = await this.loadSource();
    if (source.answers.length === 0) return;

    const now = new Date();
    for (let offset = days; offset >= 0; offset--) {
      const day = new Date(now.getFullYear(), now.getMonth(), now.getDate() - offset, 23, 59, 59);
      await this.storeSnapshot(this.computeFrom(source, day), day);
    }
  }

  static async clearHistory(): Promise<void> {
    await db.readinessSnapshots.clear();
  }
}
