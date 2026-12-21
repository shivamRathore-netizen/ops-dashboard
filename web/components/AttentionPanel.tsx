import Link from 'next/link';
import { ms, pct, shortDate } from '@/lib/format';
import type { Summary } from '@/lib/types';
import { Sparkline } from './Sparkline';
import { StatusBadge } from './StatusBadge';

/** What the page points out on its own: services worse this week than last. */
export function AttentionPanel({ summary }: { summary: Summary }) {
  const { comparison } = summary;
  if (!comparison) {
    return (
      <section className="panel">
        <h2>Needs attention</h2>
        <p className="muted">Pick a range of at least 4 days to compare recent days with the ones before.</p>
      </section>
    );
  }
  const flagged = summary.services.filter((s) => s.status !== 'ok');
  const window = { from: comparison.recentFrom, to: comparison.recentTo };

  return (
    <section className="panel" aria-labelledby="attention-h">
      <h2 id="attention-h">Needs attention</h2>
      <p className="muted small">
        {shortDate(comparison.recentFrom)}–{shortDate(comparison.recentTo)} compared with {shortDate(comparison.baselineFrom)}–
        {shortDate(comparison.baselineTo)}. Whole weeks, so weekend dips cancel out.
      </p>
      {flagged.length === 0 ? (
        <p className="all-clear">✓ No service is getting worse.</p>
      ) : (
        flagged.map((s) => {
          const alerts = summary.alerts.filter((a) => a.service === s.service);
          const tone = s.status === 'critical' ? 'critical' : 'warning';
          return (
            <article key={s.service} className={`attention attention-${s.status}`}>
              <header>
                <StatusBadge status={s.status} />
                <h3>{s.service}</h3>
                <span className="muted small">{s.region}</span>
                <Link className="small" href={`/?service=${encodeURIComponent(s.service)}`}>
                  Show only this service →
                </Link>
              </header>
              <ul>
                {alerts.map((a) => (
                  <li key={a.metric}>{a.message}</li>
                ))}
              </ul>
              <div className="attention-charts">
                <div>
                  <h4>Daily error rate</h4>
                  <Sparkline points={s.daily} value={(p) => p.errorRate} format={(n) => pct(n)} highlight={window} tone={tone} width={340} height={70} label={`${s.service} daily error rate`} showRange />
                </div>
                <div>
                  <h4>Daily p95 latency</h4>
                  <Sparkline points={s.daily} value={(p) => p.p95Ms} format={ms} highlight={window} tone={tone} width={340} height={70} label={`${s.service} daily p95 latency`} showRange />
                </div>
              </div>
            </article>
          );
        })
      )}
    </section>
  );
}
