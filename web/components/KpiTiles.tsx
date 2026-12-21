import { change, pct, shortDate, usd } from '@/lib/format';
import type { DataQuality, Summary } from '@/lib/types';

export function KpiTiles({ summary, quality }: { summary: Summary; quality: DataQuality }) {
  const flagged = summary.services.filter((s) => s.status !== 'ok');
  const { totals, comparison } = summary;
  const delta = change(totals.recentErrorRate, totals.baselineErrorRate);
  const costGaps = summary.services.reduce((n, s) => n + s.costDaysExcluded, 0);
  const gaps = quality.byKind.missing_day ?? 0;
  const top = [...summary.services].sort((a, b) => b.costUsd - a.costUsd)[0];

  return (
    <section className="kpis" aria-label="Key numbers">
      <article className={`kpi ${flagged.length ? 'kpi-alert' : ''}`}>
        <h3>Needs attention</h3>
        <p className="kpi-value">
          {comparison ? flagged.length : '—'} <span className="kpi-unit">of {summary.services.length} service{summary.services.length === 1 ? '' : 's'}</span>
        </p>
        <p className="kpi-note">{!comparison ? 'Range too short to compare (need 4+ days).' : flagged.length ? flagged.map((s) => s.service).join(', ') : 'Nothing is getting worse.'}</p>
      </article>

      <article className="kpi">
        <h3>Error rate{comparison ? `, ${shortDate(comparison.recentFrom)}–${shortDate(comparison.recentTo)}` : ''}</h3>
        <p className="kpi-value">{pct(totals.recentErrorRate ?? totals.errorRate)}</p>
        <p className="kpi-note">
          {delta && comparison ? (
            <>
              <span className={`delta delta-${delta.direction}`}>{delta.label}</span> vs {pct(totals.baselineErrorRate)} the week before
            </>
          ) : (
            `Across ${summary.range.days} days`
          )}
        </p>
      </article>

      <article className="kpi">
        <h3>Spend, {shortDate(summary.range.from)}–{shortDate(summary.range.to)}</h3>
        <p className="kpi-value">{usd(totals.costUsd)}</p>
        <p className="kpi-note">
          {top ? `Largest: ${top.service} ${usd(top.costUsd)}.` : ''}
          {costGaps ? ` Excludes ${costGaps} day${costGaps > 1 ? 's' : ''} with an invalid cost.` : ''}
        </p>
      </article>

      <article className="kpi">
        <h3>Data you can trust</h3>
        <p className="kpi-value">
          {quality.issueCount} <span className="kpi-unit">fixes or flags</span>
        </p>
        <p className="kpi-note">
          {gaps ? `${gaps} missing service-day${gaps > 1 ? 's' : ''}. ` : ''}
          <a href="#data-quality">See what changed</a>
        </p>
      </article>
    </section>
  );
}
