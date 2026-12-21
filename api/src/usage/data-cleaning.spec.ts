import { cleanUsageData } from './data-cleaning';

const row = (over: Record<string, unknown> = {}) => ({
  date: '2026-10-01', service: 'auth-api', region: 'ap-south-1', requests: 1000, errors: 10, p95_ms: 90, cost_usd: 5, ...over,
});

const kinds = (raw: unknown[]) => cleanUsageData(raw).issues.map((i) => i.kind);

describe('cleanUsageData', () => {
  it('passes clean rows through and maps field names', () => {
    const { rows, issues } = cleanUsageData([row()]);
    expect(issues).toEqual([]);
    expect(rows).toEqual([{ date: '2026-10-01', service: 'auth-api', region: 'ap-south-1', requests: 1000, errors: 10, p95Ms: 90, costUsd: 5 }]);
  });

  it('rejects input that is not an array', () => {
    expect(() => cleanUsageData({})).toThrow('JSON array');
  });

  it('keeps a row with null p95 but marks latency unknown', () => {
    const { rows, issues } = cleanUsageData([row({ p95_ms: null })]);
    expect(rows[0].p95Ms).toBeNull();
    expect(rows[0].requests).toBe(1000);
    expect(issues[0].kind).toBe('missing_value');
  });

  it('does not guess a negative cost; it becomes null', () => {
    const { rows, issues } = cleanUsageData([row({ cost_usd: -130.28 })]);
    expect(rows[0].costUsd).toBeNull();
    expect(issues[0]).toMatchObject({ kind: 'invalid_value', sourceIndex: 1 });
  });

  it('removes exact duplicates', () => {
    const { rows, issues } = cleanUsageData([row(), row()]);
    expect(rows).toHaveLength(1);
    expect(issues).toEqual([expect.objectContaining({ kind: 'duplicate_removed', sourceIndex: 2 })]);
  });

  it('normalises service name casing and whitespace', () => {
    const { rows } = cleanUsageData([row({ service: '  Auth-API ' })]);
    expect(rows[0].service).toBe('auth-api');
  });

  it('quarantines a differing row that collides after normalisation, keeping the canonical one', () => {
    const raw = [
      row({ service: 'payments-api', requests: 95000 }),
      row({ service: 'web-gateway', requests: 600000 }),
      row({ date: '2026-10-02', service: 'payments-api', requests: 95000 }),
      row({ date: '2026-10-02', service: 'web-gateway', requests: 600000 }),
      row({ date: '2026-10-03', service: 'payments-api', requests: 95398 }),
      row({ date: '2026-10-03', service: 'Payments-API', requests: 588035 }),
    ];
    const { rows, issues } = cleanUsageData(raw);
    const pay3 = rows.filter((r) => r.date === '2026-10-03' && r.service === 'payments-api');
    expect(pay3).toEqual([expect.objectContaining({ requests: 95398 })]);
    const q = issues.find((i) => i.kind === 'conflicting_row_quarantined');
    expect(q?.sourceIndex).toBe(6);
    expect(q?.message).toContain('looks like web-gateway');
    expect(issues).toContainEqual(expect.objectContaining({ kind: 'missing_day', service: 'web-gateway', date: '2026-10-03' }));
  });

  it('keeps the canonical row even when the mislabelled one comes first', () => {
    const { rows } = cleanUsageData([row({ service: 'AUTH-API', requests: 50 }), row({ requests: 70 })]);
    expect(rows).toEqual([expect.objectContaining({ requests: 70 })]);
  });

  it('sorts rows and reports out-of-order input', () => {
    const { rows } = cleanUsageData([row({ date: '2026-10-02' }), row({ date: '2026-10-01' })]);
    expect(rows.map((r) => r.date)).toEqual(['2026-10-01', '2026-10-02']);
    expect(kinds([row({ date: '2026-10-02' }), row({ date: '2026-10-01' })])).toContain('out_of_order');
  });

  it.each([
    ['missing date', { date: undefined }],
    ['bad date', { date: '10/01/2026' }],
    ['negative requests', { requests: -1 }],
    ['errors above requests', { errors: 2000 }],
    ['string requests', { requests: '1000' }],
  ])('drops rows with %s', (_label, over) => {
    const { rows, issues } = cleanUsageData([row(over)]);
    expect(rows).toHaveLength(0);
    expect(issues[0].kind).toBe('invalid_row');
  });

  it('reports a day with no row for a service', () => {
    const raw = [row({ date: '2026-10-01' }), row({ date: '2026-10-03' })];
    expect(cleanUsageData(raw).issues).toContainEqual(expect.objectContaining({ kind: 'missing_day', date: '2026-10-02', service: 'auth-api' }));
  });
});

describe('cleanUsageData on the provided dataset', () => {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const raw = require('../../../data/service-usage.json');
  const { rows, issues } = cleanUsageData(raw);

  it('finds the known rough edges', () => {
    const count = (k: string) => issues.filter((i) => i.kind === k).length;
    expect(raw).toHaveLength(241);
    expect(rows).toHaveLength(239); // -1 duplicate, -1 quarantined
    expect(count('missing_value')).toBe(2);
    expect(count('invalid_value')).toBe(1);
    expect(count('duplicate_removed')).toBe(1);
    expect(count('conflicting_row_quarantined')).toBe(1);
    expect(count('missing_day')).toBe(1);
  });

  it('ends with one row per service per day, except the known gap', () => {
    const keys = rows.map((r) => `${r.date}|${r.service}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(rows.map((r) => r.service)).size).toBe(8);
  });
});
