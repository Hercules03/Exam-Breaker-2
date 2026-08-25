import { useState, useEffect, useCallback } from 'react';
import { QueueService, QueueCounts, EMPTY_QUEUE_COUNTS } from '../services/QueueService';

export function useQueues() {
  const [counts, setCounts] = useState<QueueCounts>(EMPTY_QUEUE_COUNTS);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setCounts(await QueueService.getCounts());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { counts, loading, refresh };
}
