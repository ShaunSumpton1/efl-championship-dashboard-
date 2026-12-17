import { useCallback, useEffect, useRef, useState } from 'react';
import type { ChampionshipData } from '../types';

export type LiveStatus = 'loading' | 'live' | 'error';

export interface LiveChampionship {
  data: ChampionshipData;
  status: LiveStatus;
  lastUpdatedAt: string | null;
  isRefreshing: boolean;
  refresh: () => void;
}

const POLL_INTERVAL_MS = 60_000;
const LIVE_POLL_INTERVAL_MS = 20_000;

function isChampionshipData(value: unknown): value is ChampionshipData {
  if (!value || typeof value !== 'object') return false;
  const data = value as Partial<ChampionshipData>;
  return (
    Array.isArray(data.teams) &&
    data.teams.length > 0 &&
    Array.isArray(data.fixtures) &&
    (data.liveMatches === undefined || Array.isArray(data.liveMatches)) &&
    (data.remainingFixtures === undefined || Array.isArray(data.remainingFixtures)) &&
    Array.isArray(data.results) &&
    Array.isArray(data.topScorers) &&
    !!data.meta &&
    typeof data.meta.updatedAt === 'string' &&
    typeof data.meta.matchday === 'number' &&
    Array.isArray(data.meta.sources)
  );
}

export function useLiveChampionship(snapshot: ChampionshipData): LiveChampionship {
  const [data, setData] = useState<ChampionshipData>(snapshot);
  const [status, setStatus] = useState<LiveStatus>('loading');
  const [lastUpdatedAt, setLastUpdatedAt] = useState<string | null>(
    snapshot.meta.lastUpdatedAt ?? null
  );
  const [isRefreshing, setIsRefreshing] = useState(false);
  const inFlight = useRef(false);
  const active = useRef(true);
  const pollDelay = useRef(
    snapshot.liveMatches && snapshot.liveMatches.length > 0
      ? LIVE_POLL_INTERVAL_MS
      : POLL_INTERVAL_MS
  );

  const load = useCallback(async () => {
    if (inFlight.current) return;
    inFlight.current = true;
    if (active.current) setIsRefreshing(true);

    try {
      const response = await fetch('/api/championship', { cache: 'no-store' });
      if (!response.ok) throw new Error(`Live data request failed (${response.status})`);
      const payload: unknown = await response.json();
      if (!isChampionshipData(payload)) throw new Error('Live data response is not valid');

      if (!active.current) return;
      setData(payload);
      pollDelay.current =
        payload.liveMatches && payload.liveMatches.length > 0
          ? LIVE_POLL_INTERVAL_MS
          : POLL_INTERVAL_MS;
      setLastUpdatedAt(
        typeof payload.meta.lastUpdatedAt === 'string'
          ? payload.meta.lastUpdatedAt
          : new Date().toISOString()
      );
      setStatus('live');
    } catch {
      if (active.current) setStatus('error');
    } finally {
      inFlight.current = false;
      if (active.current) setIsRefreshing(false);
    }
  }, []);

  const refresh = useCallback(() => {
    void load();
  }, [load]);

  useEffect(() => {
    active.current = true;
    let cancelled = false;
    let timer: number | null = null;

    const tick = () => {
      void load().finally(() => {
        if (cancelled) return;
        timer = window.setTimeout(tick, pollDelay.current);
      });
    };

    tick();

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') void load();
    };
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      cancelled = true;
      active.current = false;
      if (timer !== null) window.clearTimeout(timer);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [load]);

  return { data, status, lastUpdatedAt, isRefreshing, refresh };
}
