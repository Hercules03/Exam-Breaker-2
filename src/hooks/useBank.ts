import { useState, useEffect, useCallback } from 'react';
import { BankRow } from '../types/index';
import { BankService } from '../services/BankService';

export function useBank() {
  const [rows, setRows] = useState<BankRow[]>([]);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await BankService.getRows());
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { rows, loading, refresh };
}
