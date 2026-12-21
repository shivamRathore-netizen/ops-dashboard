import { Injectable } from '@nestjs/common';
import { UsageRepository } from './usage.repository';
import { UsageFilter, UsageRow } from './usage.types';

/** Used when MONGODB_URI is not set (local quick start, unit/e2e tests). */
@Injectable()
export class InMemoryUsageRepository implements UsageRepository {
  private rows: UsageRow[] = [];

  async replaceAll(rows: UsageRow[]): Promise<void> {
    this.rows = rows.map((r) => ({ ...r }));
  }

  async find({ services, from, to, search }: UsageFilter): Promise<UsageRow[]> {
    const q = search?.trim().toLowerCase();
    return this.rows.filter(
      (r) =>
        (!services?.length || services.includes(r.service)) &&
        (!from || r.date >= from) &&
        (!to || r.date <= to) &&
        (!q || r.service.includes(q) || r.region.toLowerCase().includes(q)),
    );
  }

  async listServices(): Promise<string[]> {
    return [...new Set(this.rows.map((r) => r.service))].sort();
  }
}
