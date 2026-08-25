import { db } from '../db/database';
import { ReviewGrade, ReviewSchedule } from '../types/index';

const MINUTE = 60 * 1000;
const DAY = 24 * 60 * MINUTE;

const MIN_EASE = 1.3;
const START_EASE = 2.5;

/** First interval in days for each grade on a card that has never graduated. */
const FIRST_INTERVAL: Record<ReviewGrade, number> = {
  again: 10 / (60 * 24), // ten minutes
  hard: 1,
  good: 4,
  easy: 12,
};

const EASE_DELTA: Record<ReviewGrade, number> = {
  again: -0.2,
  hard: -0.15,
  good: 0,
  easy: 0.15,
};

/**
 * SM-2 style scheduling, one row per question.
 *
 * A question earns a due date rather than a selection weight, which is what
 * makes "due today", the next-review column and flashcard grading possible.
 */
export class ReviewService {
  static async getSchedule(questionId: number): Promise<ReviewSchedule | undefined> {
    return db.reviewSchedule.where('questionId').equals(questionId).first();
  }

  static async getScheduleMap(): Promise<Map<number, ReviewSchedule>> {
    const rows = await db.reviewSchedule.toArray();
    return new Map(rows.map((row) => [row.questionId, row]));
  }

  static async getDueQuestionIds(now: Date = new Date()): Promise<number[]> {
    const rows = await db.reviewSchedule.toArray();
    return rows.filter((row) => new Date(row.dueAt).getTime() <= now.getTime()).map((row) => row.questionId);
  }

  /** Next interval in days for each grade, without writing anything. */
  static nextIntervals(existing?: ReviewSchedule): Record<ReviewGrade, number> {
    if (!existing || existing.repetitions === 0) {
      return { ...FIRST_INTERVAL };
    }
    const { ease, intervalDays } = existing;
    return {
      again: FIRST_INTERVAL.again,
      hard: Math.max(1, intervalDays * 1.2),
      good: Math.max(1, intervalDays * ease),
      easy: Math.max(1, intervalDays * ease * 1.3),
    };
  }

  static async recordReview(
    questionId: number,
    grade: ReviewGrade,
    now: Date = new Date()
  ): Promise<ReviewSchedule> {
    const existing = await this.getSchedule(questionId);
    const intervalDays = this.nextIntervals(existing)[grade];
    const ease = Math.max(MIN_EASE, (existing?.ease ?? START_EASE) + EASE_DELTA[grade]);

    const next: ReviewSchedule = {
      id: existing?.id,
      questionId,
      ease,
      intervalDays,
      repetitions: grade === 'again' ? 0 : (existing?.repetitions ?? 0) + 1,
      lapses: (existing?.lapses ?? 0) + (grade === 'again' ? 1 : 0),
      dueAt: new Date(now.getTime() + intervalDays * DAY),
      lastReviewedAt: now,
    };

    if (existing?.id !== undefined) {
      await db.reviewSchedule.update(existing.id, next);
    } else {
      delete next.id;
      next.id = await db.reviewSchedule.add(next);
    }
    return next;
  }

  /**
   * The answering loop grades implicitly — a correct answer is a "good"
   * review, a wrong one is a lapse.
   */
  static async recordAnswer(questionId: number, isCorrect: boolean, now: Date = new Date()) {
    return this.recordReview(questionId, isCorrect ? 'good' : 'again', now);
  }

  static async clearForQuestion(questionId: number): Promise<void> {
    await db.reviewSchedule.where('questionId').equals(questionId).delete();
  }

  static async clearAll(): Promise<void> {
    await db.reviewSchedule.clear();
  }

  /** "in 4 days", "today", "tomorrow" — for the bank's next-review column. */
  static formatDue(dueAt: Date | null, now: Date = new Date()): string {
    if (!dueAt) return '—';
    const due = new Date(dueAt);
    const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
    const days = Math.round((startOfDay(due) - startOfDay(now)) / DAY);
    if (due.getTime() <= now.getTime()) return 'Due now';
    if (days <= 0) return 'Today';
    if (days === 1) return 'Tomorrow';
    return `In ${days} days`;
  }

  /** "<10 min", "1 day", "4 days" — for the flashcard grade buttons. */
  static formatInterval(days: number): string {
    if (days < 1) {
      const minutes = Math.round(days * 24 * 60);
      return `<${minutes} min`;
    }
    const rounded = Math.round(days);
    if (rounded === 1) return '1 day';
    if (rounded < 30) return `${rounded} days`;
    const months = Math.round(rounded / 30);
    return months === 1 ? '1 month' : `${months} months`;
  }
}
