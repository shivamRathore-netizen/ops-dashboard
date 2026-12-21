import type { DataQuality } from '@/lib/types';

const LABELS: Record<string, string> = {
  conflicting_row_quarantined: 'Conflicting row excluded',
  duplicate_removed: 'Duplicate removed',
  invalid_value: 'Invalid value blanked',
  missing_value: 'Missing value',
  missing_day: 'Missing day',
  service_name_normalized: 'Name normalised',
  out_of_order: 'Out of order',
  invalid_row: 'Invalid row dropped',
};

export function DataQualityPanel({ quality }: { quality: DataQuality }) {
  return (
    <section className="panel" id="data-quality" aria-labelledby="dq-h">
      <details>
        <summary>
          <h2 id="dq-h">Data quality: {quality.issueCount} items from {quality.sourceRows} source rows</h2>
        </summary>
        <p className="muted small">Nothing is guessed. Unknown values are left blank and kept out of the figures that need them.</p>
        <table className="dq">
          <thead>
            <tr>
              <th scope="col">Source row</th>
              <th scope="col">What</th>
              <th scope="col">Service / day</th>
              <th scope="col">Detail</th>
            </tr>
          </thead>
          <tbody>
            {quality.issues.map((i, n) => (
              <tr key={n}>
                <td>{i.sourceIndex ?? '—'}</td>
                <td>{LABELS[i.kind] ?? i.kind}</td>
                <td>{[i.service, i.date].filter(Boolean).join(' · ')}</td>
                <td>{i.message}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </details>
    </section>
  );
}
