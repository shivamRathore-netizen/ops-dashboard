export const pct = (n: number | null | undefined, dp = 2) => (n == null ? '—' : `${(n * 100).toFixed(dp)}%`);

export const int = (n: number) => n.toLocaleString('en-US');

export const compact = (n: number) =>
  new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 1 }).format(n);

export const usd = (n: number | null | undefined, dp = 0) =>
  n == null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD', minimumFractionDigits: dp, maximumFractionDigits: dp });

export const ms = (n: number | null | undefined) => (n == null ? '—' : `${Math.round(n).toLocaleString('en-US')} ms`);

/** "2026-10-30" -> "30 Oct". Parsed as UTC so the server's zone can't shift the day. */
export const shortDate = (d: string | null | undefined) =>
  d ? new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : '—';

/** Relative change, e.g. 0.6 vs 0.35 -> +71%. */
export function change(recent: number | null, baseline: number | null): { label: string; direction: 'up' | 'down' | 'flat' } | null {
  if (recent == null || baseline == null || baseline === 0) return null;
  const r = recent / baseline - 1;
  if (Math.abs(r) < 0.05) return { label: 'about the same', direction: 'flat' };
  return { label: `${r > 0 ? '+' : '−'}${Math.round(Math.abs(r) * 100)}%`, direction: r > 0 ? 'up' : 'down' };
}
