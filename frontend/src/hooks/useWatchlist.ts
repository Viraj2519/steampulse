import { useState, useCallback } from 'react';

const KEY = 'sp_watchlist';

export interface WatchlistItem {
  appId: number;
  name: string;
  headerImage: string;
  publisher: string;
  addedAt: number;
}

function load(): WatchlistItem[] {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); } catch { return []; }
}

export function useWatchlist() {
  const [items, setItems] = useState<WatchlistItem[]>(load);

  const persist = useCallback((next: WatchlistItem[]) => {
    setItems(next);
    localStorage.setItem(KEY, JSON.stringify(next));
  }, []);

  const add = useCallback((item: Omit<WatchlistItem, 'addedAt'>) => {
    setItems(prev => {
      if (prev.some(i => i.appId === item.appId)) return prev;
      const next = [{ ...item, addedAt: Date.now() }, ...prev];
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const remove = useCallback((appId: number) => {
    setItems(prev => {
      const next = prev.filter(i => i.appId !== appId);
      localStorage.setItem(KEY, JSON.stringify(next));
      return next;
    });
  }, []);

  const has = useCallback((appId: number) => items.some(i => i.appId === appId), [items]);

  return { items, add, remove, has, persist };
}
