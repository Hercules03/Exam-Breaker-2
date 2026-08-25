import { db } from '../db/database';
import { BankRow, AnswerStatus } from '../types/index';
import { BookmarkService } from './BookmarkService';
import { FlagService } from './FlagService';
import { ReviewService } from './ReviewService';

export type BankStatusFilter =
  | 'wrongLastTime'
  | 'neverAttempted'
  | 'correct'
  | 'bookmarked'
  | 'flaggedInMocks';

export type BankSort = 'mostMissed' | 'number' | 'dueSoonest' | 'domain';

export const BANK_SORT_LABELS: Record<BankSort, string> = {
  mostMissed: 'most missed',
  number: 'question number',
  dueSoonest: 'due soonest',
  domain: 'domain',
};

export class BankService {
  /** One row per question, joined with everything the table column set needs. */
  static async getRows(): Promise<BankRow[]> {
    const [questions, answers, bookmarks, examFlagged, schedules] = await Promise.all([
      db.questions.toArray(),
      db.userAnswers.toArray(),
      BookmarkService.getBookmarkedQuestionIds(),
      FlagService.getExamFlaggedIds(),
      ReviewService.getScheduleMap(),
    ]);

    const byQuestion = new Map<number, { attempts: number; latestAt: number; latestCorrect: boolean }>();
    for (const answer of answers) {
      const at = new Date(answer.answeredAt).getTime();
      const existing = byQuestion.get(answer.questionId);
      if (!existing) {
        byQuestion.set(answer.questionId, {
          attempts: 1,
          latestAt: at,
          latestCorrect: answer.isCorrect,
        });
      } else {
        existing.attempts++;
        if (at >= existing.latestAt) {
          existing.latestAt = at;
          existing.latestCorrect = answer.isCorrect;
        }
      }
    }

    return questions.map((question) => {
      const record = byQuestion.get(question.id);
      const status: AnswerStatus = !record
        ? 'unanswered'
        : record.latestCorrect
          ? 'answeredCorrectly'
          : 'answeredIncorrectly';
      return {
        question,
        status,
        attempts: record?.attempts ?? 0,
        lastResult: record ? (record.latestCorrect ? 'correct' : 'incorrect') : null,
        dueAt: schedules.get(question.id)?.dueAt ?? null,
        isBookmarked: bookmarks.has(question.id),
        isFlagged: examFlagged.has(question.id),
      };
    });
  }

  static matchesStatus(row: BankRow, filter: BankStatusFilter): boolean {
    switch (filter) {
      case 'wrongLastTime':
        return row.status === 'answeredIncorrectly';
      case 'neverAttempted':
        return row.status === 'unanswered';
      case 'correct':
        return row.status === 'answeredCorrectly';
      case 'bookmarked':
        return row.isBookmarked;
      case 'flaggedInMocks':
        return row.isFlagged;
    }
  }

  static sort(rows: BankRow[], by: BankSort): BankRow[] {
    const sorted = [...rows];
    switch (by) {
      case 'mostMissed':
        return sorted.sort(
          (a, b) =>
            Number(b.lastResult === 'incorrect') - Number(a.lastResult === 'incorrect') ||
            b.attempts - a.attempts ||
            a.question.id - b.question.id
        );
      case 'dueSoonest':
        return sorted.sort((a, b) => {
          if (!a.dueAt && !b.dueAt) return a.question.id - b.question.id;
          if (!a.dueAt) return 1;
          if (!b.dueAt) return -1;
          return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
        });
      case 'domain':
        return sorted.sort(
          (a, b) =>
            a.question.domain.localeCompare(b.question.domain) || a.question.id - b.question.id
        );
      case 'number':
      default:
        return sorted.sort((a, b) => a.question.id - b.question.id);
    }
  }
}
