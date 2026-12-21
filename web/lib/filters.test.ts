import { describe, expect, it } from 'vitest';
import { isFiltered, parseFilters, toQueryString } from './filters';
import { change, pct, shortDate, usd } from './format';

describe('parseFilters', () => {
  const services = ['auth-api', 'search'];

  it('keeps valid params', () => {
    expect(parseFilters({ service: 'Search', from: '2026-10-01', to: '2026-10-07', q: ' gate ' }, services)).toEqual({
      service: 'search', from: '2026-10-01', to: '2026-10-07', q: 'gate',
    });
  });

  it('drops unknown services and malformed dates', () => {
    expect(parseFilters({ service: 'nope', from: '10/01/2026' }, services)).toEqual({ service: undefined, from: undefined, to: undefined, q: undefined });
  });

  it('swaps a reversed range instead of failing', () => {
    expect(parseFilters({ from: '2026-10-09', to: '2026-10-02' })).toMatchObject({ from: '2026-10-02', to: '2026-10-09' });
  });

  it('takes the first of repeated params', () => {
    expect(parseFilters({ service: ['search', 'auth-api'] }, services).service).toBe('search');
  });
});

describe('toQueryString / isFiltered', () => {
  it('omits empty values', () => {
    expect(toQueryString({ service: 'search', q: undefined })).toBe('?service=search');
    expect(toQueryString({})).toBe('');
    expect(isFiltered({})).toBe(false);
    expect(isFiltered({ q: 'x' })).toBe(true);
  });
});

describe('format', () => {
  it('formats values and blanks', () => {
    expect(pct(0.012345)).toBe('1.23%');
    expect(pct(null)).toBe('—');
    expect(usd(16713.25)).toBe('$16,713');
    expect(shortDate('2026-10-30')).toBe('30 Oct');
  });

  it('describes change against a baseline', () => {
    expect(change(0.006, 0.0035)).toEqual({ label: '+71%', direction: 'up' });
    expect(change(0.5, 1)).toEqual({ label: '−50%', direction: 'down' });
    expect(change(1.02, 1)?.direction).toBe('flat');
    expect(change(1, 0)).toBeNull();
  });
});
