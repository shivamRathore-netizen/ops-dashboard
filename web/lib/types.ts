// Mirrors api/src/usage/usage.types.ts (response shapes only).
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
  medianP95Ms: number | null;
  costUsd: number;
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

export interface DataIssue {
  kind: string;
  sourceIndex?: number;
  date?: string;
  service?: string;
  message: string;
}

export interface DataQuality {
  sourceRows: number;
  issueCount: number;
  byKind: Record<string, number>;
  issues: DataIssue[];
}

export interface Filters {
  service?: string;
  from?: string;
  to?: string;
  q?: string;
}
