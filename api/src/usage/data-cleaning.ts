import { CleanResult, DataIssue, RawUsageRow, UsageRow } from './usage.types';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isNonNegativeInt = (v: unknown): v is number =>
  typeof v === 'number' && Number.isInteger(v) && v >= 0;

const isNonNegativeNumber = (v: unknown): v is number =>
  typeof v === 'number' && Number.isFinite(v) && v >= 0;

export const canonicalService = (name: string): string => name.trim().toLowerCase();

const sameMetrics = (a: UsageRow, b: UsageRow): boolean =>
  a.region === b.region &&
  a.requests === b.requests &&
  a.errors === b.errors &&
  a.p95Ms === b.p95Ms &&
  a.costUsd === b.costUsd;

const addDays = (date: string, n: number): string => {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

export const dateRange = (from: string, to: string): string[] => {
  const out: string[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) out.push(d);
  return out;
};

const median = (xs: number[]): number => {
  const s = [...xs].sort((a, b) => a - b);
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};

interface Candidate {
  row: UsageRow;
  sourceIndex: number;
  nameWasCanonical: boolean;
}

/**
 * Turns the raw file into rows the dashboard can trust, and records every
 * decision as a DataIssue so the page can show what was changed.
 *
 * Rules (deliberately conservative: flag rather than invent):
 *  - Row missing date/service/requests/errors, or errors > requests -> dropped.
 *  - Service names are trimmed + lower-cased ("Payments-API" -> "payments-api").
 *  - p95_ms null/invalid -> kept as null (row still counts for traffic and cost).
 *  - cost_usd negative/invalid -> kept as null and left out of spend.
 *  - Exact duplicates (same date+service, same values) -> one copy kept.
 *  - Same date+service with different values -> the row whose name was already
 *    canonical wins; otherwise the first one wins. The loser is quarantined.
 *  - Rows are sorted by date, then service.
 *  - Any service/day combination with no row is reported as a gap.
 */
export function cleanUsageData(raw: unknown): CleanResult {
  if (!Array.isArray(raw)) throw new Error('Usage data must be a JSON array');

  const issues: DataIssue[] = [];
  const candidates: Candidate[] = [];
  let previousDate = '';

  raw.forEach((item: RawUsageRow, i) => {
    const sourceIndex = i + 1;
    const r = (item ?? {}) as RawUsageRow;

    if (typeof r.date !== 'string' || !DATE_RE.test(r.date) || typeof r.service !== 'string' || !r.service.trim()) {
      issues.push({ kind: 'invalid_row', sourceIndex, message: 'Row has no valid date or service; dropped.' });
      return;
    }
    const date = r.date;
    const service = canonicalService(r.service);

    if (date < previousDate) {
      issues.push({ kind: 'out_of_order', sourceIndex, date, service, message: `Row for ${date} appears after ${previousDate}; re-sorted.` });
    }
    previousDate = date > previousDate ? date : previousDate;

    if (!isNonNegativeInt(r.requests) || !isNonNegativeInt(r.errors) || r.errors > r.requests) {
      issues.push({ kind: 'invalid_row', sourceIndex, date, service, message: 'Requests/errors missing, negative, or errors exceed requests; dropped.' });
      return;
    }

    const nameWasCanonical = service === r.service;
    if (!nameWasCanonical) {
      issues.push({ kind: 'service_name_normalized', sourceIndex, date, service, message: `Service "${r.service}" normalised to "${service}".` });
    }

    let p95Ms: number | null = null;
    if (isNonNegativeNumber(r.p95_ms)) p95Ms = r.p95_ms;
    else issues.push({ kind: 'missing_value', sourceIndex, date, service, message: `p95_ms is ${JSON.stringify(r.p95_ms ?? null)}; left blank and skipped in latency figures.` });

    let costUsd: number | null = null;
    if (isNonNegativeNumber(r.cost_usd)) costUsd = r.cost_usd;
    else issues.push({ kind: 'invalid_value', sourceIndex, date, service, message: `cost_usd is ${JSON.stringify(r.cost_usd ?? null)}; left out of spend (not guessed).` });

    candidates.push({
      sourceIndex,
      nameWasCanonical,
      row: { date, service, region: typeof r.region === 'string' ? r.region : 'unknown', requests: r.requests, errors: r.errors, p95Ms, costUsd },
    });
  });

  // Resolve duplicates and conflicts per (date, service).
  const byKey = new Map<string, Candidate>();
  const quarantined: Candidate[] = [];
  for (const c of candidates) {
    const key = `${c.row.date}|${c.row.service}`;
    const existing = byKey.get(key);
    if (!existing) {
      byKey.set(key, c);
      continue;
    }
    if (sameMetrics(existing.row, c.row)) {
      issues.push({ kind: 'duplicate_removed', sourceIndex: c.sourceIndex, date: c.row.date, service: c.row.service, message: `Exact duplicate of row ${existing.sourceIndex}; removed.` });
      continue;
    }
    const keepNew = c.nameWasCanonical && !existing.nameWasCanonical;
    const [winner, loser] = keepNew ? [c, existing] : [existing, c];
    byKey.set(key, winner);
    quarantined.push(loser);
  }

  const rows = [...byKey.values()].map((c) => c.row);
  rows.sort((a, b) => (a.date === b.date ? a.service.localeCompare(b.service) : a.date.localeCompare(b.date)));

  // Explain quarantined rows, with a hint about which service they resemble.
  const medianRequests = new Map<string, number>();
  for (const s of new Set(rows.map((r) => r.service))) {
    medianRequests.set(s, median(rows.filter((r) => r.service === s).map((r) => r.requests)));
  }
  for (const q of quarantined) {
    let closest = '';
    let best = Infinity;
    for (const [s, m] of medianRequests) {
      const d = Math.abs(Math.log(q.row.requests / Math.max(m, 1)));
      if (d < best) [best, closest] = [d, s];
    }
    const hint = closest && closest !== q.row.service ? ` Its volume looks like ${closest}, so it may be mislabelled.` : '';
    issues.push({
      kind: 'conflicting_row_quarantined',
      sourceIndex: q.sourceIndex,
      date: q.row.date,
      service: q.row.service,
      message: `Second, different row for ${q.row.service} on ${q.row.date} (${q.row.requests.toLocaleString('en-US')} requests); excluded.${hint}`,
    });
  }

  // Gaps: every service should have one row per day in the file's date span.
  if (rows.length) {
    const days = dateRange(rows[0].date, rows[rows.length - 1].date);
    const present = new Set(rows.map((r) => `${r.date}|${r.service}`));
    for (const service of medianRequests.keys()) {
      for (const date of days) {
        if (!present.has(`${date}|${service}`)) {
          issues.push({ kind: 'missing_day', date, service, message: `No usable row for ${service} on ${date}; totals for that day are understated.` });
        }
      }
    }
  }

  issues.sort((a, b) => (a.sourceIndex ?? 1e9) - (b.sourceIndex ?? 1e9));
  return { rows, issues };
}
