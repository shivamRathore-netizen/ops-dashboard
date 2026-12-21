/**
 * Runs the Mongo repository against a real mongod via mongodb-memory-server.
 * Needs network access to download MongoDB once: `npm run test:mongo -w api`.
 */
import { Test } from '@nestjs/testing';
import { MongooseModule, getModelToken } from '@nestjs/mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { MongoUsageRepository } from '../src/usage/mongo-usage.repository';
import { UsageRecord, UsageSchema } from '../src/usage/usage.schema';
import { UsageRow } from '../src/usage/usage.types';

const rows: UsageRow[] = [
  { date: '2026-10-01', service: 'auth-api', region: 'ap-south-1', requests: 10, errors: 1, p95Ms: 90, costUsd: 1 },
  { date: '2026-10-02', service: 'auth-api', region: 'ap-south-1', requests: 20, errors: 2, p95Ms: null, costUsd: null },
  { date: '2026-10-01', service: 'reports', region: 'eu-west-1', requests: 5, errors: 0, p95Ms: 900, costUsd: 3 },
];

describe('MongoUsageRepository', () => {
  let mongod: MongoMemoryServer;
  let repo: MongoUsageRepository;
  let close: () => Promise<void>;

  beforeAll(async () => {
    mongod = await MongoMemoryServer.create();
    const mod = await Test.createTestingModule({
      imports: [MongooseModule.forRoot(mongod.getUri()), MongooseModule.forFeature([{ name: UsageRecord.name, schema: UsageSchema }])],
      providers: [MongoUsageRepository],
    }).compile();
    await mod.get(getModelToken(UsageRecord.name)).syncIndexes();
    repo = mod.get(MongoUsageRepository);
    close = () => mod.close();
    await repo.replaceAll(rows);
  });

  afterAll(async () => {
    await close();
    await mongod.stop();
  });

  it('round-trips rows, including nulls, without _id', async () => {
    expect(await repo.find({})).toEqual([rows[0], rows[2], rows[1]]);
  });

  it('filters by service, dates and search', async () => {
    expect(await repo.find({ services: ['auth-api'], from: '2026-10-02' })).toEqual([rows[1]]);
    expect(await repo.find({ search: 'EU-' })).toEqual([rows[2]]);
    expect(await repo.find({ search: '.*' })).toEqual([]); // regex is escaped
  });

  it('is idempotent on reload and enforces one row per service per day', async () => {
    await repo.replaceAll(rows);
    expect(await repo.listServices()).toEqual(['auth-api', 'reports']);
    await expect(repo.replaceAll([rows[0], rows[0]])).rejects.toThrow(/duplicate key/);
  });
});
