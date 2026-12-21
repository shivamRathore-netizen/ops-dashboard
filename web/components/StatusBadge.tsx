const LABEL = { critical: 'Critical', warning: 'Watch', ok: 'OK' } as const;
const ICON = { critical: '▲', warning: '●', ok: '✓' } as const;

export function StatusBadge({ status }: { status: 'ok' | 'warning' | 'critical' }) {
  return (
    <span className={`badge badge-${status}`}>
      <span aria-hidden="true">{ICON[status]}</span> {LABEL[status]}
    </span>
  );
}
