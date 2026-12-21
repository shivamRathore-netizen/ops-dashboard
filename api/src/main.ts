import 'reflect-metadata';
import { INestApplication, Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule, AppOptions } from './app.module';

/** Shared by main.ts and the e2e tests so both run the same pipeline. */
export function configureApp(app: INestApplication) {
  app.setGlobalPrefix('api');
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000' });
  app.useGlobalPipes(new ValidationPipe({ transform: true, whitelist: true, forbidNonWhitelisted: true }));
  return app;
}

export async function bootstrap(opts?: AppOptions) {
  const app = configureApp(await NestFactory.create(AppModule.forRoot(opts)));
  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  Logger.log(`API on http://localhost:${port}/api (${process.env.MONGODB_URI ? 'MongoDB' : 'in-memory store'})`, 'Bootstrap');
  return app;
}

if (require.main === module) void bootstrap();
