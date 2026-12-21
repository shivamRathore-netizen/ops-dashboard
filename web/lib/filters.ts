import type { Filters } from './types';

const DATE = /^\d{4}-\d{2}-\d{2}$/;
type Params = Record<string, string | string[] | undefined>;

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.trim() || undefined;

/**
 * Reads the page's URL params into filters the API will accept.
 * Anything malformed is dropped rather than sent, so a bad link still renders.
 */
export function parseFilters(params: Params, knownServices: string[] = []): Filters {
  const service = first(params.service)?.toLowerCase();
  let from = first(params.from);
  let to = first(params.to);
  if (from && !DATE.test(from)) from = undefined;
  if (to && !DATE.test(to)) to = undefined;
  if (from && to && from > to) [from, to] = [to, from];
  return {
    service: service && (!knownServices.length || knownServices.includes(service)) ? service : undefined,
    from,
    to,
    q: first(params.q)?.slice(0, 100),
  };
}

export function toQueryString(f: Filters): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, v);
  const s = p.toString();
  return s ? `?${s}` : '';
}

export const isFiltered = (f: Filters) => Boolean(f.service || f.from || f.to || f.q);
