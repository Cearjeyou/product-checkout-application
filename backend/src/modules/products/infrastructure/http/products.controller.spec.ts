import { INestApplication, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { setupApp } from '../../../../app.setup';
import { err, ok } from '../../../../shared/domain/result';
import { GetProductUseCase } from '../../application/use-cases/get-product.use-case';
import { ListProductsUseCase } from '../../application/use-cases/list-products.use-case';
import { ProductNotFoundError } from '../../domain/errors/product-not-found.error';
import { Product } from '../../domain/product';
import { ProductVariant } from '../../domain/product-variant';
import { Stock } from '../../domain/stock';
import { ProductsController } from './products.controller';

const PRODUCT_ID = '019b6a2e-7c1d-7a4e-9f3b-2d5c8e1a0b47';
const PRODUCT_PATH = `/api/v1/products/${PRODUCT_ID}`;
const IMAGES_BASE_URL = 'https://images.example.com';

const product = new Product({
  id: PRODUCT_ID,
  name: 'Tenis Nube Running',
  description: 'Tenis de running con suela de amortiguación alta',
  priceInCents: 45990000,
  currency: 'COP',
  images: [
    {
      key: 'products/nube-1.webp',
      altText: 'Tenis de perfil',
      width: 800,
      height: 800,
    },
    {
      key: 'products/nube-2.webp',
      altText: 'Suela del tenis',
      width: 800,
      height: 600,
    },
  ],
  variants: [
    new ProductVariant('variant-38', '38', new Stock(6, 2)),
    new ProductVariant('variant-38-5', '38.5', new Stock(3, 3)),
    new ProductVariant('variant-39', '39'),
    new ProductVariant('variant-40', '40', new Stock(1, 0)),
  ],
});

const summary = {
  id: PRODUCT_ID,
  name: 'Tenis Nube Running',
  priceInCents: 45990000,
  currency: 'COP',
  availableUnits: 5,
  isSoldOut: false,
  images: [
    {
      url: 'https://images.example.com/products/nube-1.webp',
      altText: 'Tenis de perfil',
      width: 800,
      height: 800,
    },
    {
      url: 'https://images.example.com/products/nube-2.webp',
      altText: 'Suela del tenis',
      width: 800,
      height: 600,
    },
  ],
  variants: [
    { id: 'variant-38', size: '38' },
    { id: 'variant-40', size: '40' },
  ],
};

describe('ProductsController', () => {
  const listProducts = { execute: jest.fn() };
  const getProduct = { execute: jest.fn() };
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [ProductsController],
      providers: [
        { provide: ListProductsUseCase, useValue: listProducts },
        { provide: GetProductUseCase, useValue: getProduct },
        { provide: ConfigService, useValue: { get: () => IMAGES_BASE_URL } },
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
    listProducts.execute.mockReset();
    getProduct.execute.mockReset();
  });

  describe('GET /api/v1/products', () => {
    function getList(query = '') {
      return request(app.getHttpServer()).get(`/api/v1/products${query}`);
    }

    it('answers the page of products inside data, with the total and the page asked', async () => {
      listProducts.execute.mockResolvedValue(
        ok({ products: [product], total: 21 }),
      );

      const response = await getList('?limit=5&offset=10').expect(200);

      expect(response.body).toEqual({
        data: [summary],
        total: 21,
        limit: 5,
        offset: 10,
      });
      expect(listProducts.execute).toHaveBeenCalledWith({
        limit: 5,
        offset: 10,
      });
    });

    it('asks for the first 20 products when the query has no parameters', async () => {
      listProducts.execute.mockResolvedValue(ok({ products: [], total: 0 }));

      const response = await getList().expect(200);

      expect(response.body).toEqual({
        data: [],
        total: 0,
        limit: 20,
        offset: 0,
      });
      expect(listProducts.execute).toHaveBeenCalledWith({
        limit: 20,
        offset: 0,
      });
    });

    it('answers only the variants that can be bought, without their units', async () => {
      listProducts.execute.mockResolvedValue(
        ok({ products: [product], total: 1 }),
      );

      const response = await getList().expect(200);

      expect(response.body.data[0].variants).toEqual([
        { id: 'variant-38', size: '38' },
        { id: 'variant-40', size: '40' },
      ]);
    });

    it('does not answer the description of the products', async () => {
      listProducts.execute.mockResolvedValue(
        ok({ products: [product], total: 1 }),
      );

      const response = await getList().expect(200);

      expect(response.body.data[0]).not.toHaveProperty('description');
    });

    it('accepts the limits of the page', async () => {
      listProducts.execute.mockResolvedValue(ok({ products: [], total: 0 }));

      await getList('?limit=1').expect(200);
      await getList('?limit=100&offset=0').expect(200);
    });

    it.each([
      ['?limit=0', 'limit must not be less than 1'],
      ['?limit=101', 'limit must not be greater than 100'],
      ['?limit=abc', 'limit must be an integer number'],
      ['?limit=2.5', 'limit must be an integer number'],
      ['?limit=', 'limit must not be less than 1'],
      ['?offset=-1', 'offset must not be less than 0'],
      ['?offset=1.5', 'offset must be an integer number'],
      [
        '?offset=1e30',
        `offset must not be greater than ${Number.MAX_SAFE_INTEGER}`,
      ],
      ['?page=2', 'property page should not exist'],
    ])(
      'answers 400 without asking for the products when the query is %s',
      async (query, message) => {
        const response = await getList(query).expect(400);

        expect(response.body).toMatchObject({
          error: 'Bad Request',
          statusCode: 400,
        });
        expect(response.body.message).toContain(message);
        expect(listProducts.execute).not.toHaveBeenCalled();
      },
    );

    it('does not let the client keep the answer', async () => {
      listProducts.execute.mockResolvedValue(ok({ products: [], total: 0 }));

      const response = await getList().expect(200);

      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('answers 500 without details when something unexpected fails', async () => {
      jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      listProducts.execute.mockRejectedValue(
        new Error('connect ECONNREFUSED 10.0.0.5:5432'),
      );

      const response = await getList().expect(500);

      expect(response.body).toEqual({
        message: 'Internal server error',
        error: 'Internal Server Error',
        statusCode: 500,
      });
    });
  });

  describe('GET /api/v1/products/:id', () => {
    it('answers the product with its description and every variant with its units', async () => {
      getProduct.execute.mockResolvedValue(ok(product));

      const response = await request(app.getHttpServer())
        .get(PRODUCT_PATH)
        .expect(200);

      expect(response.body).toEqual({
        ...summary,
        description: 'Tenis de running con suela de amortiguación alta',
        variants: [
          {
            id: 'variant-38',
            size: '38',
            availableUnits: 4,
            isSoldOut: false,
          },
          {
            id: 'variant-38-5',
            size: '38.5',
            availableUnits: 0,
            isSoldOut: true,
          },
          { id: 'variant-39', size: '39', availableUnits: 0, isSoldOut: true },
          { id: 'variant-40', size: '40', availableUnits: 1, isSoldOut: false },
        ],
      });
      expect(getProduct.execute).toHaveBeenCalledWith(PRODUCT_ID);
    });

    it('answers a sold out product with no units', async () => {
      getProduct.execute.mockResolvedValue(
        ok(
          new Product({
            id: PRODUCT_ID,
            name: 'Baleta Negra',
            description: 'Baleta plana de cuero negro',
            priceInCents: 17990000,
            currency: 'COP',
            images: [],
            variants: [new ProductVariant('variant-35', '35', new Stock(0, 0))],
          }),
        ),
      );

      const response = await request(app.getHttpServer())
        .get(PRODUCT_PATH)
        .expect(200);

      expect(response.body).toMatchObject({
        availableUnits: 0,
        isSoldOut: true,
        images: [],
        variants: [
          { id: 'variant-35', size: '35', availableUnits: 0, isSoldOut: true },
        ],
      });
    });

    it('answers 404 with the error code when the product is not found', async () => {
      getProduct.execute.mockResolvedValue(err(new ProductNotFoundError()));

      const response = await request(app.getHttpServer())
        .get(PRODUCT_PATH)
        .expect(404);

      expect(response.body).toEqual({
        message: 'Product not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'PRODUCT.NOT_FOUND',
      });
    });

    it('answers 400 without asking for the product when the id is not a UUID', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/products/TEN-001')
        .expect(400);

      expect(response.body).toEqual({
        message: 'Validation failed (uuid is expected)',
        error: 'Bad Request',
        statusCode: 400,
      });
      expect(getProduct.execute).not.toHaveBeenCalled();
    });
  });

  describe('Swagger document', () => {
    async function readDocument() {
      const response = await request(app.getHttpServer())
        .get('/api/docs-json')
        .expect(200);

      return response.body;
    }

    it('describes the list of products, its parameters and its errors', async () => {
      const document = await readDocument();
      const operation = document.paths['/api/v1/products'].get;

      expect(operation).toMatchObject({
        summary: 'Lista los productos que se venden',
        tags: ['Productos'],
      });
      expect(operation.parameters).toEqual([
        expect.objectContaining({
          name: 'limit',
          in: 'query',
          required: false,
          schema: expect.objectContaining({
            minimum: 1,
            maximum: 100,
            default: 20,
          }),
        }),
        expect.objectContaining({
          name: 'offset',
          in: 'query',
          required: false,
          schema: expect.objectContaining({ minimum: 0, default: 0 }),
        }),
      ]);
      expect(
        operation.responses['200'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/ProductListResponse' });
      expect(
        operation.responses['400'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/ErrorResponse' });
    });

    it('describes a product of the list without description and with variants without units', async () => {
      const { components } = await readDocument();

      expect(
        Object.keys(components.schemas.ProductListResponse.properties),
      ).toEqual(['data', 'total', 'limit', 'offset']);
      expect(
        Object.keys(components.schemas.ProductSummaryResponse.properties),
      ).toEqual([
        'id',
        'name',
        'priceInCents',
        'currency',
        'availableUnits',
        'isSoldOut',
        'images',
        'variants',
      ]);
      expect(
        components.schemas.ProductSummaryResponse.properties.variants.items,
      ).toEqual({
        $ref: '#/components/schemas/ProductVariantSummaryResponse',
      });
      expect(
        Object.keys(
          components.schemas.ProductVariantSummaryResponse.properties,
        ),
      ).toEqual(['id', 'size']);
      expect(
        Object.keys(components.schemas.ProductImageResponse.properties),
      ).toEqual(['url', 'altText', 'width', 'height']);
    });

    it('describes the detail of a product and its errors', async () => {
      const document = await readDocument();
      const operation = document.paths['/api/v1/products/{id}'].get;
      const { schemas } = document.components;

      expect(operation).toMatchObject({
        summary: 'Consulta un producto',
        tags: ['Productos'],
      });
      expect(
        operation.responses['200'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/ProductResponse' });
      expect(
        operation.responses['400'].content['application/json'].schema,
      ).toEqual({ $ref: '#/components/schemas/ErrorResponse' });
      expect(
        operation.responses['404'].content['application/json'],
      ).toMatchObject({
        schema: { $ref: '#/components/schemas/ErrorResponse' },
        example: { errorCode: 'PRODUCT.NOT_FOUND' },
      });
      expect(Object.keys(schemas.ProductResponse.properties).sort()).toEqual(
        [
          'id',
          'name',
          'description',
          'priceInCents',
          'currency',
          'availableUnits',
          'isSoldOut',
          'images',
          'variants',
        ].sort(),
      );
      expect(schemas.ProductResponse.properties.variants.items).toEqual({
        $ref: '#/components/schemas/ProductVariantResponse',
      });
      expect(
        Object.keys(schemas.ProductVariantResponse.properties).sort(),
      ).toEqual(['availableUnits', 'id', 'isSoldOut', 'size']);
    });

    it('describes the message of an error as a text or a list of texts', async () => {
      const { components } = await readDocument();

      expect(components.schemas.ErrorResponse.properties.message).toMatchObject(
        {
          oneOf: [
            { type: 'string' },
            { type: 'array', items: { type: 'string' } },
          ],
        },
      );
    });
  });
});
