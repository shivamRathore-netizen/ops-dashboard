import { BadRequestException, Inject, Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { readFile } from 'node:fs/promises';
import { cleanUsageData } from './data-cleaning';
import { UsageQueryDto } from './dto/usage-query.dto';
import { summarize } from './metrics';
import { USAGE_REPOSITORY, UsageRepository } from './usage.repository';
import { DataIssue, Summary, UsageFilter, UsageRow } from './usage.types';

@Injectable()
export class UsageService implements OnModuleInit {
  private readonly logger = new Logger(UsageService.name);
  private issues: DataIssue[] = [];
  private sourceRows = 0;

  constructor(
    @Inject(USAGE_REPOSITORY) private readonly repo: UsageRepository,
    private readonly config: ConfigService,
  ) {}

  async onModuleInit() {
    const file = this.config.getOrThrow<string>('DATA_FILE');
    const raw = JSON.parse(await readFile(file, 'utf8'));
    await this.load(raw);
  }

  /** Public so tests can load fixtures without touching the file system. */
  async load(raw: unknown) {
    const { rows, issues } = cleanUsageData(raw);
    await this.repo.replaceAll(rows);
    this.issues = issues;
    this.sourceRows = Array.isArray(raw) ? raw.length : 0;
    this.logger.log(`Loaded ${rows.length} clean rows from ${this.sourceRows} source rows (${issues.length} issues).`);
  }

  private toFilter(q: UsageQueryDto): UsageFilter {
    if (q.from && q.to && q.from > q.to) throw new BadRequestException('from must be on or before to');
    return { services: q.service, from: q.from, to: q.to, search: q.q };
  }

  listServices(): Promise<string[]> {
    return this.repo.listServices();
  }

  getUsage(q: UsageQueryDto): Promise<UsageRow[]> {
    return this.repo.find(this.toFilter(q));
  }

  async getSummary(q: UsageQueryDto): Promise<Summary> {
    const filter = this.toFilter(q);
    const rows = await this.repo.find(filter);
    return summarize(rows, { from: filter.from, to: filter.to });
  }

  getDataQuality() {
    const byKind = this.issues.reduce<Record<string, number>>((acc, i) => ({ ...acc, [i.kind]: (acc[i.kind] ?? 0) + 1 }), {});
    return { sourceRows: this.sourceRows, issueCount: this.issues.length, byKind, issues: this.issues };
  }
}
