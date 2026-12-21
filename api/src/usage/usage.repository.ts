import { UsageFilter, UsageRow } from './usage.types';

export const USAGE_REPOSITORY = Symbol('USAGE_REPOSITORY');

export interface UsageRepository {
  replaceAll(rows: UsageRow[]): Promise<void>;
  find(filter: UsageFilter): Promise<UsageRow[]>;
  listServices(): Promise<string[]>;
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
