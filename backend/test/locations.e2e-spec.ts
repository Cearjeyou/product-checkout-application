import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

interface Location {
  id: string;
  name: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UNKNOWN_DEPARTMENT_ID = '00000000-0000-7000-8000-000000000000';
const ONE_HOUR = 'public, max-age=3600';

describe('Locations (e2e)', () => {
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

  function getDepartments() {
    return request(app.getHttpServer()).get('/api/v1/departments');
  }

  async function getCitiesOf(departmentName: string) {
    const departments: Location[] = (await getDepartments().expect(200)).body
      .data;
    const department = departments.find(({ name }) => name === departmentName);

    return request(app.getHttpServer())
      .get(`/api/v1/departments/${department?.id}/cities`)
      .expect(200);
  }

  function expectOnlyIdAndName(locations: Location[]) {
    for (const location of locations) {
      expect(Object.keys(location)).toEqual(['id', 'name']);
      expect(location.id).toMatch(UUID);
    }
  }

  describe('GET /api/v1/departments', () => {
    it('lists the 33 departments with only their id and name', async () => {
      const response = await getDepartments().expect(200);
      const departments: Location[] = response.body.data;

      expect(departments).toHaveLength(33);
      expectOnlyIdAndName(departments);
    });

    it('orders the departments by name', async () => {
      const response = await getDepartments().expect(200);
      const names = (response.body.data as Location[]).map(({ name }) => name);

      expect(names.slice(0, 3)).toEqual(['Amazonas', 'Antioquia', 'Arauca']);
      expect(names.at(-1)).toBe('Vichada');
    });

    it('lets the client keep the list for an hour', async () => {
      const response = await getDepartments().expect(200);

      expect(response.headers['cache-control']).toBe(ONE_HOUR);
    });
  });

  describe('GET /api/v1/departments/:id/cities', () => {
    it('lists the 125 cities of Antioquia with only their id and name', async () => {
      const response = await getCitiesOf('Antioquia');
      const cities: Location[] = response.body.data;

      expect(cities).toHaveLength(125);
      expectOnlyIdAndName(cities);
    });

    it('orders the cities by name', async () => {
      const response = await getCitiesOf('Antioquia');
      const names = (response.body.data as Location[]).map(({ name }) => name);

      expect(names.slice(0, 3)).toEqual([
        'Abejorral',
        'Abriaquí',
        'Alejandría',
      ]);
      expect(names.at(-1)).toBe('Zaragoza');
    });

    it('lets the client keep the list for an hour', async () => {
      const response = await getCitiesOf('Antioquia');

      expect(response.headers['cache-control']).toBe(ONE_HOUR);
    });

    it('answers 404 with its own error code when the department does not exist', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/departments/${UNKNOWN_DEPARTMENT_ID}/cities`)
        .expect(404);

      expect(response.body).toEqual({
        message: 'Department not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'LOCATION.DEPARTMENT_NOT_FOUND',
      });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('answers 400 when the id is not a UUID', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/departments/05/cities')
        .expect(400);

      expect(response.body).toEqual({
        message: 'Validation failed (uuid is expected)',
        error: 'Bad Request',
        statusCode: 400,
      });
    });
  });

  it('lists both queries in the Swagger document', async () => {
    const response = await request(app.getHttpServer())
      .get('/api/docs-json')
      .expect(200);

    expect(response.body.paths['/api/v1/departments'].get).toMatchObject({
      summary: 'Lista los departamentos',
      tags: ['Ubicaciones'],
    });
    expect(
      response.body.paths['/api/v1/departments/{id}/cities'].get,
    ).toMatchObject({
      summary: 'Lista las ciudades de un departamento',
      tags: ['Ubicaciones'],
      responses: {
        '200': {
          description: 'Las ciudades del departamento, ordenadas por nombre',
        },
        '400': { description: 'El identificador no es un UUID' },
        '404': { description: 'El departamento no existe' },
      },
    });
  });
});
