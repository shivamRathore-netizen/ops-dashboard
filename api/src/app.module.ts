import { DynamicModule, Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { resolve } from 'node:path';
import { UsageModule } from './usage/usage.module';

export interface AppOptions {
  mongoUri?: string;
  dataFile?: string;
}

@Module({})
export class AppModule {
  static forRoot(opts: AppOptions = {}): DynamicModule {
    const mongoUri = opts.mongoUri ?? process.env.MONGODB_URI;
    const dataFile = opts.dataFile ?? process.env.DATA_FILE ?? resolve(__dirname, '../../data/service-usage.json');
    return {
      module: AppModule,
      imports: [
        ConfigModule.forRoot({ isGlobal: true, ignoreEnvFile: true, load: [() => ({ DATA_FILE: dataFile })] }),
        ...(mongoUri ? [MongooseModule.forRoot(mongoUri)] : []),
        UsageModule.register({ mongo: Boolean(mongoUri) }),
      ],
    };
  }
}
