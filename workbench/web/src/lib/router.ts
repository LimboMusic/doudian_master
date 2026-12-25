import { useCallback, useEffect, useState } from 'react';
import type { PageId } from '../types';

export interface RouteState {
  page: PageId;
  params: Record<string, string>;
}

const VALID_PAGES: readonly PageId[] = [
  'checklist',
  'daily',
  'selection',
  'competitor',
  'pricing',
  'main-image',
  'reports',
];

const listeners = new Set<() => void>();

function notifyListeners() {
  for (const fn of listeners) {
    fn();
  }
}

export function parsePathname(pathname: string): PageId {
  const clean = pathname.replace(/\/+$/, '') || '/';
  if (clean === '/') return 'daily';
  const seg = clean.slice(1).split('/')[0] as PageId;
  if (VALID_PAGES.includes(seg)) return seg;
  return 'daily';
}

export function readRoute(): RouteState {
  if (typeof window === 'undefined') {
    return { page: 'daily', params: {} };
  }
  const page = parsePathname(window.location.pathname);
  const search = new URLSearchParams(window.location.search);
  const params: Record<string, string> = {};
  search.forEach((value, key) => {
    if (value !== '') params[key] = value;
  });
  return { page, params };
}

export function buildUrl(
  page: PageId,
  params?: Record<string, string | null | undefined>
): string {
  const qs = new URLSearchParams();
  if (params) {
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') {
        qs.set(k, v);
      }
    }
  }
  const query = qs.toString();
  return `/${page}${query ? `?${query}` : ''}`;
}

export function navigate(
  page: PageId,
  params?: Record<string, string | null | undefined>,
  options?: { replace?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const target = buildUrl(page, params);
  const current = `${window.location.pathname}${window.location.search}`;
  if (target === current) return;
  if (options?.replace) {
    window.history.replaceState(null, '', target);
  } else {
    window.history.pushState(null, '', target);
  }
  notifyListeners();
}

export function updateQuery(
  patch: Record<string, string | null | undefined>,
  options?: { replace?: boolean }
): void {
  if (typeof window === 'undefined') return;
  const page = parsePathname(window.location.pathname);
  const qs = new URLSearchParams(window.location.search);
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined || v === null || v === '') {
      qs.delete(k);
    } else {
      qs.set(k, v);
    }
  }
  const query = qs.toString();
  const target = `/${page}${query ? `?${query}` : ''}`;
  const current = `${window.location.pathname}${window.location.search}`;
  if (target === current) return;
  const replace = options?.replace !== false;
  if (replace) {
    window.history.replaceState(null, '', target);
  } else {
    window.history.pushState(null, '', target);
  }
  notifyListeners();
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function basename(value: string): string {
  const norm = value.replace(/\\/g, '/').replace(/\/+$/, '');
  const idx = norm.lastIndexOf('/');
  return idx >= 0 ? norm.slice(idx + 1) : norm;
}

/**
 * Matches a candidate identifier (filename, rel path, id, etc.) against a URL query param.
 * Supports exact match, decoded match, slash normalization, and basename match.
 */
export function matchesIdentifier(candidate: string | undefined | null, target: string | undefined | null): boolean {
  if (!candidate || !target) return false;
  const cRaw = candidate.replace(/\\/g, '/').trim();
  const tRaw = target.replace(/\\/g, '/').trim();
  if (!cRaw || !tRaw) return false;

  const cDec = safeDecode(cRaw);
  const tDec = safeDecode(tRaw);

  if (cRaw === tRaw || cDec === tDec) return true;
  if (basename(cRaw) === basename(tRaw) || basename(cDec) === basename(tDec)) return true;

  return false;
}

/**
 * Checks whether a batch id/rel/name matches a URL ?batch= value.
 * Handles directory name matching like `2026-12-24_选品` against `competitor/2026-12-24_选品/selection.json`.
 */
export function matchesBatch(
  batch: { id?: string; name?: string; rel?: string; title?: string },
  target: string | undefined | null
): boolean {
  if (!target) return false;
  const tDec = safeDecode(target.replace(/\\/g, '/').trim()).replace(/\/+$/, '');
  if (!tDec) return false;

  if (matchesIdentifier(batch.id, tDec)) return true;
  if (matchesIdentifier(batch.rel, tDec)) return true;
  if (matchesIdentifier(batch.name, tDec)) return true;

  // Match parent directory name (e.g. `2026-12-24_选品` for `competitor/2026-12-24_选品/selection.json`)
  const relNorm = (batch.rel || batch.id || '').replace(/\\/g, '/');
  const parts = relNorm.split('/').filter(Boolean);
  if (parts.length >= 2) {
    const dirName = parts[parts.length - 2];
    if (dirName === tDec || safeDecode(dirName) === tDec) return true;
  }
  if (relNorm.endsWith(`/${tDec}`) || relNorm.includes(`/${tDec}/`)) return true;

  if (batch.title && (batch.title === tDec || safeDecode(batch.title) === tDec)) return true;
  return false;
}

export function useRoute() {
  const [route, setRoute] = useState<RouteState>(() => readRoute());

  useEffect(() => {
    const sync = () => setRoute(readRoute());
    listeners.add(sync);
    window.addEventListener('popstate', sync);
    // Normalize `/` to `/daily` via replaceState on initial mount
    if (window.location.pathname === '/') {
      window.history.replaceState(null, '', buildUrl('daily', readRoute().params));
    }
    return () => {
      listeners.delete(sync);
      window.removeEventListener('popstate', sync);
    };
  }, []);

  const stableNavigate = useCallback(
    (
      page: PageId,
      params?: Record<string, string | null | undefined>,
      options?: { replace?: boolean }
    ) => navigate(page, params, options),
    []
  );

  const stableUpdateQuery = useCallback(
    (
      patch: Record<string, string | null | undefined>,
      options?: { replace?: boolean }
    ) => updateQuery(patch, options),
    []
  );

  return {
    page: route.page,
    params: route.params,
    navigate: stableNavigate,
    updateQuery: stableUpdateQuery,
  };
}
