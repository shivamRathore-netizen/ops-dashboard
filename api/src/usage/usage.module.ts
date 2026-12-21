import { DynamicModule, Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { InMemoryUsageRepository } from './in-memory-usage.repository';
import { MongoUsageRepository } from './mongo-usage.repository';
import { USAGE_REPOSITORY } from './usage.repository';
import { UsageRecord, UsageSchema } from './usage.schema';
import { UsageController } from './usage.controller';
import { UsageService } from './usage.service';

@Module({})
export class UsageModule {
  /** Mongo when a URI is configured, in-memory otherwise. */
  static register(opts: { mongo: boolean }): DynamicModule {
    return {
      module: UsageModule,
      imports: opts.mongo ? [MongooseModule.forFeature([{ name: UsageRecord.name, schema: UsageSchema }])] : [],
      controllers: [UsageController],
      providers: [
        UsageService,
        { provide: USAGE_REPOSITORY, useClass: opts.mongo ? MongoUsageRepository : InMemoryUsageRepository },
      ],
    };
  }
}
