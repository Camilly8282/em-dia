import type { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { AllExceptionsFilter } from './all-exceptions.filter';

/**
 * Configuração comum da API: usada pelo servidor local (main.ts) e pela função da Vercel (serverless.ts),
 * para os dois ambientes se comportarem igual.
 */
export function configureApp(app: NestExpressApplication) {
  // Atrás do nginx/proxy: usa X-Forwarded-For para registrar o IP real na auditoria e no limite de login.
  app.set('trust proxy', 1);
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: process.env.CORS_ORIGIN?.split(',') ?? false, credentials: true });
  app.useGlobalFilters(new AllExceptionsFilter());

  const doc = SwaggerModule.createDocument(
    app,
    new DocumentBuilder().setTitle('Em Dia API').setVersion('0.1.0').build(),
  );
  SwaggerModule.setup('api/docs', app, doc);
  return app;
}
