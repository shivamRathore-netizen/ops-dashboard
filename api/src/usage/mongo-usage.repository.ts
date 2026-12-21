import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { FilterQuery, Model } from 'mongoose';
import { escapeRegex, UsageRepository } from './usage.repository';
import { UsageDocument, UsageRecord } from './usage.schema';
import { UsageFilter, UsageRow } from './usage.types';

@Injectable()
export class MongoUsageRepository implements UsageRepository {
  constructor(@InjectModel(UsageRecord.name) private readonly model: Model<UsageDocument>) {}

  /** The JSON file is the source of truth, so each boot reloads it. */
  async replaceAll(rows: UsageRow[]): Promise<void> {
    await this.model.deleteMany({});
    if (rows.length) await this.model.insertMany(rows, { ordered: true });
  }

  async find({ services, from, to, search }: UsageFilter): Promise<UsageRow[]> {
    const query: FilterQuery<UsageRecord> = {};
    if (services?.length) query.service = { $in: services };
    if (from || to) query.date = { ...(from && { $gte: from }), ...(to && { $lte: to }) };
    if (search?.trim()) {
      const re = new RegExp(escapeRegex(search.trim()), 'i');
      query.$or = [{ service: re }, { region: re }];
    }
    return this.model.find(query, { _id: 0 }).sort({ date: 1, service: 1 }).lean<UsageRow[]>().exec();
  }

  async listServices(): Promise<string[]> {
    return ((await this.model.distinct('service')) as string[]).sort();
  }
}
