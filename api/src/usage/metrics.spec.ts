import { comparisonWindows, detectAlerts, median, summarize } from './metrics';
import { UsageRow } from './usage.types';

const day = (n: number) => `2026-10-${String(n).padStart(2, '0')}`;
const mk = (service: string, d: number, requests: number, errors: number, p95Ms: number | null = 100, costUsd: number | null = 10): UsageRow =>
  ({ date: day(d), service, region: 'r', requests, errors, p95Ms, costUsd });

describe('median', () => {
  it('handles odd, even and empty lists', () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
    expect(median([])).toBeNull();
  });
});

describe('comparisonWindows', () => {
  it('compares the last 7 days with the 7 before', () => {
    expect(comparisonWindows(day(1), day(30))).toEqual({ recentFrom: day(24), recentTo: day(30), baselineFrom: day(17), baselineTo: day(23) });
  });
  it('shrinks for short ranges and gives up below 4 days', () => {
    expect(comparisonWindows(day(1), day(5))).toEqual({ recentFrom: day(4), recentTo: day(5), baselineFrom: day(2), baselineTo: day(3) });
    expect(comparisonWindows(day(1), day(3))).toBeNull();
  });
});

describe('detectAlerts', () => {
  const base = [mk('s', 1, 1000, 10, 100)];

  it('flags a tripled error rate as critical', () => {
    const [a] = detectAlerts('s', [mk('s', 2, 1000, 30, 100)], base);
    expect(a).toMatchObject({ metric: 'error_rate', severity: 'critical', ratio: 3 });
  });

  it('flags a 1.6x error rate as a warning', () => {
    expect(detectAlerts('s', [mk('s', 2, 1000, 16, 100)], base)[0].severity).toBe('warning');
  });

  it('ignores big ratios on tiny absolute changes', () => {
    // 0.01% -> 0.05% is 5x but only +0.04 points.
    expect(detectAlerts('s', [mk('s', 2, 10000, 5)], [mk('s', 1, 10000, 1)])).toEqual([]);
  });

  it('flags latency regressions and skips null p95 values', () => {
    const alerts = detectAlerts('s', [mk('s', 2, 1000, 10, 200), mk('s', 3, 1000, 10, null)], base);
    expect(alerts).toEqual([expect.objectContaining({ metric: 'p95_ms', recent: 200, baseline: 100, severity: 'critical' })]);
  });

  it('stays quiet when nothing changed', () => {
    expect(detectAlerts('s', [mk('s', 2, 1000, 10, 100)], base)).toEqual([]);
  });
});

describe('summarize', () => {
  const rows: UsageRow[] = [];
  for (let d = 1; d <= 14; d++) {
    rows.push(mk('steady', d, 1000, 5, 50, 1));
    rows.push(mk('worse', d, 1000, d > 7 ? 40 : 10, 100, d === 3 ? null : 2));
  }
  const s = summarize(rows);

  it('totals traffic, errors and spend (skipping unknown cost)', () => {
    expect(s.totals.requests).toBe(28000);
    expect(s.totals.errors).toBe(14 * 5 + 7 * 10 + 7 * 40);
    expect(s.totals.costUsd).toBe(14 * 1 + 13 * 2);
  });

  it('puts the worsening service first with its alert', () => {
    expect(s.services[0]).toMatchObject({ service: 'worse', status: 'critical', costDaysExcluded: 1 });
    expect(s.services[1]).toMatchObject({ service: 'steady', status: 'ok' });
    expect(s.alerts).toEqual([expect.objectContaining({ service: 'worse', metric: 'error_rate', ratio: 4 })]);
  });

  it('computes cost per 1k requests only over days with a known cost', () => {
    expect(s.services[0].costPer1kRequests).toBe(2);
  });

  it('copes with no rows', () => {
    expect(summarize([])).toMatchObject({ range: { days: 0 }, alerts: [], services: [], comparison: null });
  });
});
