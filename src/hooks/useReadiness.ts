import { useState, useEffect, useCallback } from 'react';
import { Readiness, ReadinessSnapshot } from '../types/index';
import { ReadinessService } from '../services/ReadinessService';

export function useReadiness(historyDays = 30) {
  const [readiness, setReadiness] = useState<Readiness | null>(null);
  const [history, setHistory] = useState<ReadinessSnapshot[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const current = await ReadinessService.compute();
      setReadiness(current);
      // History first: getHistory backfills when the table is empty, and
      // storing today's snapshot would otherwise make it look already seeded.
      await ReadinessService.getHistory(historyDays);
      await ReadinessService.storeSnapshot(current);
      setHistory(await ReadinessService.getHistory(historyDays));
    } finally {
      setLoading(false);
    }
  }, [historyDays]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  /** Movement over the last seven recorded days. */
  const weekDelta = (() => {
    if (history.length < 2 || !readiness) return null;
    const cutoff = history[Math.max(0, history.length - 8)];
    return readiness.score - cutoff.score;
  })();

  return { readiness, history, weekDelta, loading, refresh };
}
