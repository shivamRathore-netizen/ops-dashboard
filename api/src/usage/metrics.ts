import { dateRange } from './data-cleaning';
import { Alert, DailyPoint, ServiceSummary, Severity, Summary, UsageRow } from './usage.types';

/** Thresholds are in one place so they're easy to argue about. */
export const THRESHOLDS = {
  maxWindowDays: 7,
  minWindowDays: 2,
  errorRate: { warning: 1.5, critical: 2, minAbsoluteIncrease: 0.002 }, // +0.2 percentage points
  p95: { warning: 1.25, critical: 1.5, minAbsoluteIncreaseMs: 25 },
} as const;

const sum = (xs: number[]) => xs.reduce((a, b) => a + b, 0);
const round = (n: number, dp = 4) => Math.round(n * 10 ** dp) / 10 ** dp;

export const median = (xs: number[]): number | null => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

const errorRate = (rows: UsageRow[]): number | null => {
  const req = sum(rows.map((r) => r.requests));
  return req ? sum(rows.map((r) => r.errors)) / req : null;
};

const medianP95 = (rows: UsageRow[]) => median(rows.map((r) => r.p95Ms).filter((v): v is number => v !== null));

/**
 * Splits the range into "last N days" vs "the N days before".
 * Using whole weeks means weekend dips appear in both windows and cancel out.
 */
export function comparisonWindows(from: string, to: string) {
  const days = dateRange(from, to);
  const w = Math.min(THRESHOLDS.maxWindowDays, Math.floor(days.length / 2));
  if (w < THRESHOLDS.minWindowDays) return null;
  const recent = days.slice(-w);
  const baseline = days.slice(-2 * w, -w);
  return { recentFrom: recent[0], recentTo: recent[w - 1], baselineFrom: baseline[0], baselineTo: baseline[w - 1] };
}

const severityFor = (ratio: number, t: { warning: number; critical: number }): Severity | null =>
  ratio >= t.critical ? 'critical' : ratio >= t.warning ? 'warning' : null;

const pct = (n: number) => `${(n * 100).toFixed(2)}%`;

export function detectAlerts(service: string, recent: UsageRow[], baseline: UsageRow[]): Alert[] {
  const alerts: Alert[] = [];

  const rER = errorRate(recent);
  const bER = errorRate(baseline);
  if (rER !== null && bER !== null && bER > 0 && rER - bER >= THRESHOLDS.errorRate.minAbsoluteIncrease) {
    const ratio = rER / bER;
    const severity = severityFor(ratio, THRESHOLDS.errorRate);
    if (severity) {
      alerts.push({
        service, severity, metric: 'error_rate', recent: round(rER, 6), baseline: round(bER, 6), ratio: round(ratio, 2),
        message: `Error rate ${pct(rER)}, up from ${pct(bER)} (${ratio.toFixed(1)}×).`,
      });
    }
  }

  const rP = medianP95(recent);
  const bP = medianP95(baseline);
  if (rP !== null && bP !== null && bP > 0 && rP - bP >= THRESHOLDS.p95.minAbsoluteIncreaseMs) {
    const ratio = rP / bP;
    const severity = severityFor(ratio, THRESHOLDS.p95);
    if (severity) {
      alerts.push({
        service, severity, metric: 'p95_ms', recent: rP, baseline: bP, ratio: round(ratio, 2),
        message: `p95 latency ${Math.round(rP)} ms, up from ${Math.round(bP)} ms (${ratio.toFixed(1)}×).`,
      });
    }
  }
  return alerts;
}

const inWindow = (r: UsageRow, from: string, to: string) => r.date >= from && r.date <= to;

/** Builds everything the dashboard shows from already-filtered rows. */
export function summarize(rows: UsageRow[], range: { from?: string; to?: string } = {}): Summary {
  const sorted = [...rows].sort((a, b) => a.date.localeCompare(b.date));
  const from = range.from ?? sorted[0]?.date ?? null;
  const to = range.to ?? sorted[sorted.length - 1]?.date ?? null;
  const days = from && to && from <= to ? dateRange(from, to).length : 0;
  const windows = from && to && days ? comparisonWindows(from, to) : null;

  const services = [...new Set(sorted.map((r) => r.service))];
  const alerts: Alert[] = [];

  const serviceSummaries: ServiceSummary[] = services.map((service) => {
    const own = sorted.filter((r) => r.service === service);
    const requests = sum(own.map((r) => r.requests));
    const errors = sum(own.map((r) => r.errors));
    const costRows = own.filter((r) => r.costUsd !== null);
    const costUsd = round(sum(costRows.map((r) => r.costUsd as number)), 2);
    const costRequests = sum(costRows.map((r) => r.requests));

    const own_alerts = windows
      ? detectAlerts(
          service,
          own.filter((r) => inWindow(r, windows.recentFrom, windows.recentTo)),
          own.filter((r) => inWindow(r, windows.baselineFrom, windows.baselineTo)),
        )
      : [];
    alerts.push(...own_alerts);

    const daily: DailyPoint[] = own.map((r) => ({
      date: r.date,
      requests: r.requests,
      errorRate: r.requests ? round(r.errors / r.requests, 6) : 0,
      p95Ms: r.p95Ms,
      costUsd: r.costUsd,
    }));

    return {
      service,
      region: own[0].region,
      days: own.length,
      requests,
      errors,
      errorRate: requests ? round(errors / requests, 6) : 0,
      medianP95Ms: medianP95(own),
      costUsd,
      costDaysExcluded: own.length - costRows.length,
      costPer1kRequests: costRequests ? round((costUsd / costRequests) * 1000, 4) : null,
      status: own_alerts.some((a) => a.severity === 'critical') ? 'critical' : own_alerts.length ? 'warning' : 'ok',
      daily,
    };
  });

  const rank = { critical: 0, warning: 1, ok: 2 } as const;
  serviceSummaries.sort((a, b) => rank[a.status] - rank[b.status] || b.errorRate - a.errorRate);
  alerts.sort((a, b) => rank[a.severity] - rank[b.severity] || b.ratio - a.ratio);

  const totalRequests = sum(sorted.map((r) => r.requests));
  const totalErrors = sum(sorted.map((r) => r.errors));

  return {
    range: { from, to, days },
    comparison: windows,
    totals: {
      requests: totalRequests,
      errors: totalErrors,
      errorRate: totalRequests ? round(totalErrors / totalRequests, 6) : 0,
      costUsd: round(sum(sorted.map((r) => r.costUsd ?? 0)), 2),
      recentErrorRate: windows ? errorRate(sorted.filter((r) => inWindow(r, windows.recentFrom, windows.recentTo))) : null,
      baselineErrorRate: windows ? errorRate(sorted.filter((r) => inWindow(r, windows.baselineFrom, windows.baselineTo))) : null,
    },
    alerts,
    services: serviceSummaries,
  };
}
