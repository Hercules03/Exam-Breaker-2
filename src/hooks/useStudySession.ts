import { useState, useCallback, useRef } from 'react';
import { StudySessionConfig } from '../types/index';

export interface SessionMiss {
  questionId: number;
  stem: string;
  selectedAnswer: string;
  correctAnswer: string;
  attemptNumber: number;
}

interface StudySessionStats {
  total: number;
  answered: number;
  correct: number;
  /** Milliseconds spent between the session opening and the last answer. */
  elapsedMs: number;
}

export function useStudySession(config: StudySessionConfig) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [stats, setStats] = useState<StudySessionStats>({
    total: config.questionIds.length,
    answered: 0,
    correct: 0,
    elapsedMs: 0,
  });
  const [misses, setMisses] = useState<SessionMiss[]>([]);
  const [completed, setCompleted] = useState(false);
  const startedAt = useRef(Date.now());

  const currentQuestionId = config.questionIds[currentIndex] ?? null;

  const recordAnswer = useCallback((isCorrect: boolean, miss?: SessionMiss) => {
    setStats((prev) => ({
      ...prev,
      answered: prev.answered + 1,
      correct: prev.correct + (isCorrect ? 1 : 0),
      elapsedMs: Date.now() - startedAt.current,
    }));
    if (!isCorrect && miss) {
      setMisses((prev) => [...prev, miss]);
    }
  }, []);

  const goNext = useCallback(() => {
    if (currentIndex >= config.questionIds.length - 1) {
      setCompleted(true);
    } else {
      setCurrentIndex((prev) => prev + 1);
    }
  }, [currentIndex, config.questionIds.length]);

  const goPrev = useCallback(() => {
    setCurrentIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const reset = useCallback(() => {
    startedAt.current = Date.now();
    setCurrentIndex(0);
    setStats({ total: config.questionIds.length, answered: 0, correct: 0, elapsedMs: 0 });
    setMisses([]);
    setCompleted(false);
  }, [config.questionIds.length]);

  return {
    currentQuestionId,
    currentIndex,
    total: config.questionIds.length,
    stats,
    misses,
    completed,
    recordAnswer,
    goNext,
    goPrev,
    reset,
  };
}
