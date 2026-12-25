import { useEffect, useState } from 'react';
import type { LiveEventPayload } from '../types';

export type SseStatus = 'connecting' | 'connected' | 'disconnected';

interface UseLiveEventsResult {
  status: SseStatus;
  lastEvent: LiveEventPayload | null;
  lastUpdatedAt: Date | null;
  tick: number;
}

export function useLiveEvents(): UseLiveEventsResult {
  const [status, setStatus] = useState<SseStatus>('connecting');
  const [lastEvent, setLastEvent] = useState<LiveEventPayload | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let es: EventSource | null = null;
    let closed = false;

    const connect = () => {
      if (closed) return;
      setStatus('connecting');
      es = new EventSource('/api/events');

      es.addEventListener('connected', () => {
        if (closed) return;
        setStatus('connected');
        setLastUpdatedAt(new Date());
      });

      es.addEventListener('data', (ev) => {
        if (closed) return;
        try {
          const payload = JSON.parse((ev as MessageEvent).data) as LiveEventPayload;
          setLastEvent(payload);
        } catch {
          setLastEvent({ scope: 'unknown', file: '', ts: Date.now() });
        }
        setLastUpdatedAt(new Date());
        setTick((t) => t + 1);
      });

      es.addEventListener('reload', () => {
        if (closed) return;
        window.location.reload();
      });

      es.onopen = () => {
        if (!closed) setStatus('connected');
      };

      es.onerror = () => {
        if (!closed) setStatus('disconnected');
      };
    };

    connect();

    return () => {
      closed = true;
      es?.close();
    };
  }, []);

  return { status, lastEvent, lastUpdatedAt, tick };
}
