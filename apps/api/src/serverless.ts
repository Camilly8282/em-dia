import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { AppModule } from './app.module';
import { configureApp } from './app.factory';

type Handler = (req: IncomingMessage, res: ServerResponse) => void;

/** A API sobe uma vez por instância da função e é reaproveitada nas próximas requisições. */
let server: Promise<Handler> | undefined;

async function bootstrap(): Promise<Handler> {
  const app = configureApp(await NestFactory.create<NestExpressApplication>(AppModule, { logger: ['error', 'warn'] }));
  await app.init();
  return app.getHttpAdapter().getInstance();
}

/** Função da Vercel (api/index.js): recebe todas as rotas /api/* com o caminho original. */
export default async function handler(req: IncomingMessage, res: ServerResponse) {
  server ??= bootstrap().catch((e) => {
    server = undefined; // falhou ao subir (ex.: banco fora do ar): tenta de novo na próxima requisição
    throw e;
  });
  (await server)(req, res);
}
