import { INestApplication, Logger } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import { ListCitiesByDepartmentUseCase } from '../../application/use-cases/list-cities-by-department.use-case';
import { ListDepartmentsUseCase } from '../../application/use-cases/list-departments.use-case';
import { DepartmentNotFoundError } from '../../domain/errors/department-not-found.error';
import { DepartmentsController } from './departments.controller';

const DEPARTMENT_ID = '019b6a2e-7c1d-7a4e-9f3b-2d5c8e1a0b47';
const CITIES_PATH = `/api/v1/departments/${DEPARTMENT_ID}/cities`;
const ONE_HOUR = 'public, max-age=3600';

describe('DepartmentsController', () => {
  const listDepartments = { execute: jest.fn() };
  const listCitiesByDepartment = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [DepartmentsController],
      providers: [
        { provide: ListDepartmentsUseCase, useValue: listDepartments },
        {
          provide: ListCitiesByDepartmentUseCase,
          useValue: listCitiesByDepartment,
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    setupApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  beforeEach(() => {
    listDepartments.execute.mockReset();
    listCitiesByDepartment.execute.mockReset();
  });

  describe('GET /api/v1/departments', () => {
    it('answers the departments inside data, in the order of the use case', async () => {
      listDepartments.execute.mockResolvedValue(
        ok([
          { id: 'department-1', name: 'Amazonas' },
          { id: 'department-2', name: 'Antioquia' },
        ]),
      );

      const response = await request(app.getHttpServer())
        .get('/api/v1/departments')
        .expect(200);

      expect(response.body).toEqual({
        data: [
          { id: 'department-1', name: 'Amazonas' },
          { id: 'department-2', name: 'Antioquia' },
        ],
      });
    });

    it('answers only the id and the name of each department', async () => {
      listDepartments.execute.mockResolvedValue(
        ok([{ id: 'department-1', name: 'Amazonas', code: '91' }]),
      );

      const response = await request(app.getHttpServer())
        .get('/api/v1/departments')
        .expect(200);

      expect(response.body).toEqual({
        data: [{ id: 'department-1', name: 'Amazonas' }],
      });
    });

    it('does not let the client keep the answer of an unexpected error', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      listDepartments.execute.mockRejectedValue(
        new Error('connect ECONNREFUSED 10.0.0.5:5432'),
      );

      const response = await request(app.getHttpServer())
        .get('/api/v1/departments')
        .expect(500);

      expect(response.headers['cache-control']).toBe('no-store');
    });
    it('lets the client keep the answer for an hour', async () => {
      listDepartments.execute.mockResolvedValue(ok([]));

      const response = await request(app.getHttpServer())
        .get('/api/v1/departments')
        .expect(200);

      expect(response.headers['cache-control']).toBe(ONE_HOUR);
    });
  });

  describe('GET /api/v1/departments/:id/cities', () => {
    it('answers the cities of the department inside data', async () => {
      listCitiesByDepartment.execute.mockResolvedValue(
        ok([
          { id: 'city-1', name: 'Abejorral' },
          { id: 'city-2', name: 'Medellín' },
        ]),
      );

      const response = await request(app.getHttpServer())
        .get(CITIES_PATH)
        .expect(200);

      expect(response.body).toEqual({
        data: [
          { id: 'city-1', name: 'Abejorral' },
          { id: 'city-2', name: 'Medellín' },
        ],
      });
      expect(listCitiesByDepartment.execute).toHaveBeenCalledWith(
        DEPARTMENT_ID,
      );
    });

    it('answers only the id and the name of each city', async () => {
      listCitiesByDepartment.execute.mockResolvedValue(
        ok([{ id: 'city-1', name: 'Abejorral', departmentId: DEPARTMENT_ID }]),
      );

      const response = await request(app.getHttpServer())
        .get(CITIES_PATH)
        .expect(200);

      expect(response.body).toEqual({
        data: [{ id: 'city-1', name: 'Abejorral' }],
      });
    });

    it('lets the client keep the answer for an hour', async () => {
      listCitiesByDepartment.execute.mockResolvedValue(ok([]));

      const response = await request(app.getHttpServer())
        .get(CITIES_PATH)
        .expect(200);

      expect(response.headers['cache-control']).toBe(ONE_HOUR);
    });

    it('answers 404 with the error code when the department does not exist', async () => {
      listCitiesByDepartment.execute.mockResolvedValue(
        err(new DepartmentNotFoundError()),
      );

      const response = await request(app.getHttpServer())
        .get(CITIES_PATH)
        .expect(404);

      expect(response.body).toEqual({
        message: 'Department not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'LOCATION.DEPARTMENT_NOT_FOUND',
      });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('answers 400 without asking for the cities when the id is not a UUID', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/departments/05/cities')
        .expect(400);

      expect(response.body).toEqual({
        message: 'Validation failed (uuid is expected)',
        error: 'Bad Request',
        statusCode: 400,
      });
      expect(response.headers['cache-control']).toBe('no-store');
      expect(listCitiesByDepartment.execute).not.toHaveBeenCalled();
    });
  });

  describe('Swagger document', () => {
    async function readDocument() {
      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      return response.body;
    }

    it('describes the list of departments', async () => {
      const document = await readDocument();
      const operation = document.paths['/api/v1/departments'].get;

      expect(operation).toMatchObject({
        summary: 'Lista los departamentos',
        tags: ['Ubicaciones'],
      });
      expect(
        operation.responses['200'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/DepartmentListResponse' });
      expect(document.components.schemas.DepartmentResponse.properties).toEqual(
        {
          id: expect.objectContaining({ type: 'string', format: 'uuid' }),
          name: expect.objectContaining({ type: 'string' }),
        },
      );
    });

    it('describes the list of cities of a department and its errors', async () => {
      const document = await readDocument();
      const operation = document.paths['/api/v1/departments/{id}/cities'].get;

      expect(operation).toMatchObject({
        summary: 'Lista las ciudades de un departamento',
        tags: ['Ubicaciones'],
      });
      expect(
        operation.responses['200'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/CityListResponse' });
      expect(
        operation.responses['400'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/ErrorResponse' });
      expect(
        operation.responses['404'].content['application/json'],
      ).toMatchObject({
        schema: { $ref: '#/components/schemas/ErrorResponse' },
        example: { errorCode: 'LOCATION.DEPARTMENT_NOT_FOUND' },
      });
    });
  });
});
