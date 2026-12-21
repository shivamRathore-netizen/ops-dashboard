/** A row exactly as it appears in the source file. Nothing is trusted. */
export interface RawUsageRow {
  date?: unknown;
  service?: unknown;
  region?: unknown;
  requests?: unknown;
  errors?: unknown;
  p95_ms?: unknown;
  cost_usd?: unknown;
}

/** A row after cleaning. Unknown values are `null`, never guessed. */
export interface UsageRow {
  date: string; // YYYY-MM-DD
  service: string; // canonical, lower-case
  region: string;
  requests: number;
  errors: number;
  p95Ms: number | null;
  costUsd: number | null;
}

export type IssueKind =
  | 'duplicate_removed'
  | 'conflicting_row_quarantined'
  | 'service_name_normalized'
  | 'missing_value'
  | 'invalid_value'
  | 'invalid_row'
  | 'missing_day'
  | 'out_of_order';

export interface DataIssue {
  kind: IssueKind;
  /** 1-based position in the source file, when the issue is about one row. */
  sourceIndex?: number;
  date?: string;
  service?: string;
  message: string;
}

export interface CleanResult {
  rows: UsageRow[];
  issues: DataIssue[];
}

export interface UsageFilter {
  services?: string[];
  from?: string;
  to?: string;
  search?: string;
}

export type Severity = 'critical' | 'warning';

export interface Alert {
  service: string;
  severity: Severity;
  metric: 'error_rate' | 'p95_ms';
  recent: number;
  baseline: number;
  ratio: number;
  message: string;
}

export interface DailyPoint {
  date: string;
  requests: number;
  errorRate: number;
  p95Ms: number | null;
  costUsd: number | null;
}

export interface ServiceSummary {
  service: string;
  region: string;
  days: number;
  requests: number;
  errors: number;
  errorRate: number;
  /** Median of the daily p95 values (a p95 can't be averaged exactly). */
  medianP95Ms: number | null;
  costUsd: number;
  /** Days whose cost was unusable and is left out of `costUsd`. */
  costDaysExcluded: number;
  costPer1kRequests: number | null;
  status: 'ok' | Severity;
  daily: DailyPoint[];
}

export interface Summary {
  range: { from: string | null; to: string | null; days: number };
  comparison: { recentFrom: string; recentTo: string; baselineFrom: string; baselineTo: string } | null;
  totals: {
    requests: number;
    errors: number;
    errorRate: number;
    costUsd: number;
    recentErrorRate: number | null;
    baselineErrorRate: number | null;
  };
  alerts: Alert[];
  services: ServiceSummary[];
}
