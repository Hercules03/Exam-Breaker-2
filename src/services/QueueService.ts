import { db } from '../db/database';
import { AnswerService } from './AnswerService';
import { FlagService } from './FlagService';
import { ReviewService } from './ReviewService';

export interface QueueCounts {
  dueToday: number;
  wrongLastTime: number;
  neverAttempted: number;
  correct: number;
  bookmarked: number;
  flaggedInMocks: number;
  totalQuestions: number;
}

export const EMPTY_QUEUE_COUNTS: QueueCounts = {
  dueToday: 0,
  wrongLastTime: 0,
  neverAttempted: 0,
  correct: 0,
  bookmarked: 0,
  flaggedInMocks: 0,
  totalQuestions: 0,
};

export class QueueService {
  static async getCounts(): Promise<QueueCounts> {
    const [questions, statusMap, bookmarks, examFlagged, due] = await Promise.all([
      db.questions.toArray(),
      AnswerService.getAnswerStatusMap(),
      db.bookmarks.count(),
      FlagService.getExamFlaggedIds(),
      ReviewService.getDueQuestionIds(),
    ]);

    let wrongLastTime = 0;
    let neverAttempted = 0;
    let correct = 0;

    for (const question of questions) {
      const status = statusMap[question.id] ?? 'unanswered';
      if (status === 'answeredIncorrectly') wrongLastTime++;
      else if (status === 'answeredCorrectly') correct++;
      else neverAttempted++;
    }

    return {
      dueToday: due.length,
      wrongLastTime,
      neverAttempted,
      correct,
      bookmarked: bookmarks,
      flaggedInMocks: examFlagged.size,
      totalQuestions: questions.length,
    };
  }

  /** Question ids behind each sidebar queue, for starting a drill from one. */
  static async getQueueQuestionIds(
    queue: 'dueToday' | 'wrongLastTime' | 'neverAttempted' | 'bookmarked' | 'flaggedInMocks'
  ): Promise<number[]> {
    if (queue === 'dueToday') return ReviewService.getDueQuestionIds();
    if (queue === 'bookmarked') {
      const bookmarks = await db.bookmarks.toArray();
      return bookmarks.map((b) => b.questionId);
    }
    if (queue === 'flaggedInMocks') {
      return Array.from(await FlagService.getExamFlaggedIds());
    }

    const [questions, statusMap] = await Promise.all([
      db.questions.toArray(),
      AnswerService.getAnswerStatusMap(),
    ]);
    const wanted = queue === 'wrongLastTime' ? 'answeredIncorrectly' : 'unanswered';
    return questions
      .filter((q) => (statusMap[q.id] ?? 'unanswered') === wanted)
      .map((q) => q.id);
  }
}
