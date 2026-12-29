import {
  INestApplication,
  ValidationPipe,
  VersioningType,
} from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import type { NextFunction, Request, Response } from 'express';
import { GlobalExceptionFilter } from './shared/infrastructure/http/global-exception.filter';

export function setupApp(app: INestApplication): void {
  app.useSecurityHeaders({
    contentSecurityPolicy: { directives: { frameAncestors: "'none'" } },
    xFrameOptions: { action: 'deny' },
  });
  app.use((_request: Request, response: Response, next: NextFunction) => {
    response.setHeader('Cache-Control', 'no-store');
    next();
  });
  app.setGlobalPrefix('api', { exclude: ['health/live', 'health/ready'] });
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
    }),
  );
  app.useGlobalFilters(new GlobalExceptionFilter(app.getHttpAdapter()));

  const config = new DocumentBuilder()
    .setTitle('Product Checkout API')
    .setDescription(
      'API para consultar productos, crear órdenes y pagar con tarjeta de crédito.',
    )
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  SwaggerModule.setup('api/docs', app, () =>
    SwaggerModule.createDocument(app, config),
  );
}
