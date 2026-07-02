// hooks/useStreak.ts
// Tracks daily visit streak. A "day" counts if user collects
// at least one real-zone Oli. Streak resets if a day is missed.

import { useState, useEffect, useCallback } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface StreakState {
  currentStreak: number;
  longestStreak: number;
  lastVisitDate: string | null; // YYYY-MM-DD
  visitedToday:  boolean;
}

function todayString(): string {
  return new Date().toISOString().split('T')[0];
}

function daysBetween(d1: string, d2: string): number {
  const a = new Date(d1).getTime();
  const b = new Date(d2).getTime();
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

export function useStreak() {
  const [streak, setStreak] = useState<StreakState>({
    currentStreak: 0,
    longestStreak: 0,
    lastVisitDate: null,
    visitedToday:  false,
  });
  const [loaded, setLoaded] = useState(false);

  // Load from storage on mount
  useEffect(() => {
    (async () => {
      try {
        const raw = await AsyncStorage.getItem('naadu_streak');
        if (raw) {
          const parsed: StreakState = JSON.parse(raw);
          const today = todayString();

          if (parsed.lastVisitDate === today) {
            // Already visited today
            setStreak({ ...parsed, visitedToday: true });
          } else if (parsed.lastVisitDate) {
            const gap = daysBetween(parsed.lastVisitDate, today);
            if (gap === 1) {
              // Still within streak window, just hasn't visited today yet
              setStreak({ ...parsed, visitedToday: false });
            } else if (gap > 1) {
              // Streak broken
              setStreak({
                currentStreak: 0,
                longestStreak: parsed.longestStreak,
                lastVisitDate: parsed.lastVisitDate,
                visitedToday:  false,
              });
            }
          }
        }
      } finally {
        setLoaded(true);
      }
    })();
  }, []);

  // Call this when user collects a real-zone Oli
  const recordVisit = useCallback(async () => {
    const today = todayString();
    setStreak(prev => {
      if (prev.lastVisitDate === today) return prev; // already counted today

      const gap = prev.lastVisitDate ? daysBetween(prev.lastVisitDate, today) : null;
      const newCurrent = gap === 1 || gap === null ? prev.currentStreak + 1 : 1;
      const newLongest = Math.max(newCurrent, prev.longestStreak);

      const next: StreakState = {
        currentStreak: newCurrent,
        longestStreak: newLongest,
        lastVisitDate: today,
        visitedToday:  true,
      };

      AsyncStorage.setItem('naadu_streak', JSON.stringify(next));
      return next;
    });
  }, []);

  return { ...streak, loaded, recordVisit };
}
