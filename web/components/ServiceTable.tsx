import Link from 'next/link';
import { compact, int, ms, pct, usd } from '@/lib/format';
import type { Summary } from '@/lib/types';
import { Sparkline } from './Sparkline';
import { StatusBadge } from './StatusBadge';

export function ServiceTable({ summary }: { summary: Summary }) {
  const window = summary.comparison ? { from: summary.comparison.recentFrom, to: summary.comparison.recentTo } : null;
  // One shared scale from 0, so a flat service looks flat next to a failing one.
  const maxRate = Math.max(...summary.services.flatMap((s) => s.daily.map((d) => d.errorRate)), 0.0001);
  const priciest = Math.max(...summary.services.map((s) => s.costPer1kRequests ?? 0));

  return (
    <section className="panel" aria-labelledby="services-h">
      <h2 id="services-h">All services</h2>
      {summary.services.length === 0 ? (
        <p className="muted">No services match these filters.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col">Status</th>
                <th scope="col" className="num">Requests</th>
                <th scope="col" className="num">Error rate</th>
                <th scope="col">Daily error rate</th>
                <th scope="col" className="num" title="Median of the daily p95 values">p95 (median day)</th>
                <th scope="col" className="num">Spend</th>
                <th scope="col" className="num">$ per 1k req</th>
              </tr>
            </thead>
            <tbody>
              {summary.services.map((s) => (
                <tr key={s.service}>
                  <th scope="row">
                    <Link href={`/?service=${encodeURIComponent(s.service)}`}>{s.service}</Link>
                    <div className="muted small">{s.region}</div>
                  </th>
                  <td><StatusBadge status={s.status} /></td>
                  <td className="num" title={int(s.requests)}>
                    {compact(s.requests)}
                    {s.days < summary.range.days && <div className="muted small">{summary.range.days - s.days} day missing</div>}
                  </td>
                  <td className="num">{pct(s.errorRate)}</td>
                  <td>
                    <Sparkline points={s.daily} value={(p) => p.errorRate} format={(n) => pct(n)} highlight={window} tone={s.status === 'ok' ? 'neutral' : s.status} label={`${s.service} daily error rate`} domain={[0, maxRate]} />
                  </td>
                  <td className="num">{ms(s.medianP95Ms)}</td>
                  <td className="num">
                    {usd(s.costUsd)}
                    {s.costDaysExcluded > 0 && <div className="muted small">excl. {s.costDaysExcluded} bad day</div>}
                  </td>
                  <td className={`num ${s.costPer1kRequests === priciest && summary.services.length > 1 ? 'emph' : ''}`}>
                    {usd(s.costPer1kRequests, 2)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <p className="muted small">Error-rate lines share one scale from 0 to {(maxRate * 100).toFixed(1)}%. {window && 'Shaded band = the last 7 days. '}Hover a point for its value. Click a service to focus on it.</p>
    </section>
  );
}
