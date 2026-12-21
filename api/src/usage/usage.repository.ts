import { UsageFilter, UsageRow } from './usage.types';

export const USAGE_REPOSITORY = Symbol('USAGE_REPOSITORY');

/** Storage boundary. The service never knows whether it talks to Mongo or memory. */
export interface UsageRepository {
  replaceAll(rows: UsageRow[]): Promise<void>;
  find(filter: UsageFilter): Promise<UsageRow[]>;
  listServices(): Promise<string[]>;
}

export const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
