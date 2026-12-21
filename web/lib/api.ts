import 'server-only';
import { toQueryString } from './filters';
import type { DataQuality, Filters, Summary } from './types';

const API_URL = process.env.API_URL ?? 'http://localhost:4000/api';

async function get<T>(path: string): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, { cache: 'no-store' });
  if (!res.ok) throw new Error(`API ${path} responded ${res.status}: ${await res.text()}`);
  return res.json() as Promise<T>;
}

export const api = {
  services: () => get<string[]>('/services'),
  summary: (f: Filters) => get<Summary>(`/summary${toQueryString(f)}`),
  /** Unfiltered — used for the data's full date span. */
  fullSummary: () => get<Summary>('/summary'),
  dataQuality: () => get<DataQuality>('/data-quality'),
};
