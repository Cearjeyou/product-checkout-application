import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

describe('Health (e2e)', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('GET /health/live reports the process as running', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/live')
      .expect(200);

    expect(response.body).toEqual({
      status: 'ok',
      info: {},
      error: {},
      details: {},
    });
  });

  it('GET /health/ready reports the database as up', async () => {
    const response = await request(app.getHttpServer())
      .get('/health/ready')
      .expect(200);

    expect(response.body).toMatchObject({
      status: 'ok',
      info: { database: { status: 'up' } },
      error: {},
    });
  });

  it.each(['/health/live', '/health/ready'])(
    'does not serve %s under /api/v1',
    async (path) => {
      await request(app.getHttpServer()).get(`/api/v1${path}`).expect(404);
    },
  );

  it('lists both health checks in the Swagger document', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(response.body.paths['/health/live'].get).toMatchObject({
      summary: 'Consulta si el proceso de la API está en ejecución',
      tags: ['Salud'],
    });
    expect(response.body.paths['/health/ready'].get).toMatchObject({
      summary: 'Consulta si la API puede atender peticiones',
      tags: ['Salud'],
    });
  });
});
