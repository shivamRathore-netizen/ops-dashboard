import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { resolve } from 'node:path';
import request from 'supertest';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/main';

describe('API (e2e, in-memory store, real dataset)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule.forRoot({ dataFile: resolve(__dirname, '../../data/service-usage.json'), mongoUri: '' })],
    }).compile();
    app = configureApp(moduleRef.createNestApplication());
    await app.init();
  });

  afterAll(() => app.close());

  const http = () => request(app.getHttpServer());

  it('GET /api/services lists the 8 canonical services', async () => {
    const res = await http().get('/api/services').expect(200);
    expect(res.body).toHaveLength(8);
    expect(res.body).not.toContain('Payments-API');
  });

  it('GET /api/summary flags search as critical', async () => {
    const res = await http().get('/api/summary').expect(200);
    expect(res.body.range).toEqual({ from: '2026-10-01', to: '2026-10-30', days: 30 });
    expect(res.body.services[0]).toMatchObject({ service: 'search', status: 'critical' });
    expect(res.body.alerts.every((a: { service: string }) => a.service === 'search')).toBe(true);
  });

  it('filters by service (comma list, case-insensitive) and date range', async () => {
    const res = await http().get('/api/usage?service=Auth-API,ledger&from=2026-10-05&to=2026-10-06').expect(200);
    expect(res.body).toHaveLength(4);
    expect(new Set(res.body.map((r: { service: string }) => r.service))).toEqual(new Set(['auth-api', 'ledger']));
  });

  it('searches by service or region text', async () => {
    const res = await http().get('/api/usage?q=eu-west').expect(200);
    expect(res.body).toHaveLength(30);
    expect(res.body[0].service).toBe('reports');
  });

  it('returns no duplicate rows for payments-api', async () => {
    const res = await http().get('/api/usage?service=payments-api').expect(200);
    expect(res.body).toHaveLength(30);
  });

  it.each([
    ['/api/usage?from=2026/10/01', 'from must be YYYY-MM-DD'],
    ['/api/summary?from=2026-10-10&to=2026-10-01', 'from must be on or before to'],
    ['/api/usage?bogus=1', 'property bogus should not exist'],
  ])('rejects bad input: %s', async (url, message) => {
    const res = await http().get(url).expect(400);
    expect(JSON.stringify(res.body.message)).toContain(message);
  });

  it('GET /api/data-quality explains every change', async () => {
    const res = await http().get('/api/data-quality').expect(200);
    expect(res.body.sourceRows).toBe(241);
    expect(res.body.byKind).toMatchObject({ duplicate_removed: 1, conflicting_row_quarantined: 1, missing_day: 1 });
  });
});
