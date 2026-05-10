export type FeatureRow = { id: string; displayName: string };

export type SessionMeta = {
  path: string;
  exists: boolean;
  validJson: boolean;
  size: number | null;
  parseError?: string;
};

export type HookAgg = {
  event: string;
  script: string;
  invocations: number;
  failures: number;
  total_duration_ms: number;
  last_at: string | null;
  last_exit_code: number | null;
};

export type HookRunRow = {
  at: string;
  event: string;
  script: string;
  duration_ms: number;
  exit_code: number;
  ok?: boolean;
};

export type HookUsageResponse =
  | { ok: true; version?: number; aggregates?: Record<string, HookAgg>; runs?: HookRunRow[] }
  | { ok: false; error?: string };
