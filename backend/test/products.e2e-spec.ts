import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { AppModule } from './../src/app.module';
import { setupApp } from './../src/app.setup';

interface VariantSummary {
  id: string;
  size: string;
}

interface Variant extends VariantSummary {
  availableUnits: number;
  isSoldOut: boolean;
}

interface ProductSummary {
  id: string;
  name: string;
  priceInCents: number;
  currency: string;
  availableUnits: number;
  isSoldOut: boolean;
  images: unknown[];
  variants: VariantSummary[];
}

interface ProductDetail extends Omit<ProductSummary, 'variants'> {
  description: string;
  variants: Variant[];
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const UNKNOWN_PRODUCT_ID = '00000000-0000-7000-8000-000000000000';

describe('Products (e2e)', () => {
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

  function getList(query = '') {
    return request(app.getHttpServer()).get(`/api/v1/products${query}`);
  }

  async function getAllProducts(): Promise<ProductSummary[]> {
    return (await getList('?limit=100').expect(200)).body.data;
  }

  async function getDetailOf(name: string): Promise<ProductDetail> {
    const product = (await getAllProducts()).find((item) => item.name === name);

    return (
      await request(app.getHttpServer())
        .get(`/api/v1/products/${product?.id}`)
        .expect(200)
    ).body;
  }

  describe('GET /api/v1/products', () => {
    it('answers the first 20 of the 21 products when the query has no parameters', async () => {
      const response = await getList().expect(200);

      expect(response.body.data).toHaveLength(20);
      expect(response.body).toMatchObject({ total: 21, limit: 20, offset: 0 });
    });

    it('answers the rest of the products in the next page', async () => {
      const response = await getList('?offset=20').expect(200);
      const names = (response.body.data as ProductSummary[]).map(
        ({ name }) => name,
      );

      expect(names).toEqual(['Tenis Urbano Blanco']);
      expect(response.body).toMatchObject({ total: 21, limit: 20, offset: 20 });
    });

    it('answers an empty page past the last product', async () => {
      const response = await getList('?offset=21').expect(200);

      expect(response.body).toEqual({
        data: [],
        total: 21,
        limit: 20,
        offset: 21,
      });
    });

    it('orders the products by name', async () => {
      const names = (await getAllProducts()).map(({ name }) => name);

      expect(names).toHaveLength(21);
      expect(names.slice(0, 3)).toEqual([
        'Baleta Negra',
        'Botín Chelsea Café',
        'Botín de Vestir Negro',
      ]);
      expect(names.at(-1)).toBe('Tenis Urbano Blanco');
    });

    it('answers each product with its price as a number, its images and no description', async () => {
      const products = await getAllProducts();

      for (const product of products) {
        expect(Object.keys(product)).toEqual([
          'id',
          'name',
          'priceInCents',
          'currency',
          'availableUnits',
          'isSoldOut',
          'images',
          'variants',
        ]);
        expect(product.id).toMatch(UUID);
        expect(Array.isArray(product.images)).toBe(true);
      }
      expect(
        products.find(({ name }) => name === 'Tenis Nube Running'),
      ).toMatchObject({ priceInCents: 45990000, currency: 'COP' });
    });

    it('answers only the sizes with available units, ordered by size, with their id', async () => {
      const products = await getAllProducts();
      const nube = products.find(({ name }) => name === 'Tenis Nube Running');
      const derby = products.find(({ name }) => name === 'Derby Café');

      expect(nube?.variants.map(({ size }) => size)).toEqual([
        '38',
        '38.5',
        '39',
        '39.5',
        '40',
        '40.5',
        '41',
        '42',
      ]);
      expect(derby?.variants.map(({ size }) => size)).not.toContain('40');
      expect(products.flatMap(({ variants }) => variants)).toHaveLength(127);
      for (const variant of products.flatMap(({ variants }) => variants)) {
        expect(Object.keys(variant)).toEqual(['id', 'size']);
        expect(variant.id).toMatch(UUID);
      }
    });

    it('answers a product with no available units as sold out and without sizes', async () => {
      const products = await getAllProducts();
      const soldOut = products.filter(({ isSoldOut }) => isSoldOut);

      expect(soldOut).toHaveLength(1);
      expect(soldOut[0]).toMatchObject({
        name: 'Baleta Negra',
        availableUnits: 0,
        variants: [],
      });
    });

    it.each(['?limit=0', '?limit=101', '?limit=abc', '?offset=-1', '?page=2'])(
      'answers 400 when the query is %s',
      async (query) => {
        const response = await getList(query).expect(400);

        expect(response.body).toMatchObject({
          error: 'Bad Request',
          statusCode: 400,
        });
        expect(Array.isArray(response.body.message)).toBe(true);
      },
    );
  });

  describe('GET /api/v1/products/:id', () => {
    it('answers the product with its description and its fields in order', async () => {
      const product = await getDetailOf('Tenis Nube Running');

      expect(Object.keys(product)).toEqual([
        'id',
        'name',
        'description',
        'priceInCents',
        'currency',
        'availableUnits',
        'isSoldOut',
        'images',
        'variants',
      ]);
      expect(product.description).toMatch(/^Tenis de running/);
      expect(product.priceInCents).toBe(45990000);
    });

    it('answers every size with its available units, and the total of the product', async () => {
      const product = await getDetailOf('Tenis Retro 74');
      const units = product.variants.map(
        ({ availableUnits }) => availableUnits,
      );

      expect(product.variants.map(({ size }) => size)).toEqual([
        '36',
        '37',
        '38',
        '39',
        '40',
        '41',
        '42',
        '43',
      ]);
      expect(product.variants.find(({ size }) => size === '39')).toMatchObject({
        availableUnits: 1,
        isSoldOut: false,
      });
      expect(product.availableUnits).toBe(
        units.reduce((total, value) => total + value, 0),
      );
      expect(product.isSoldOut).toBe(false);
    });

    it('answers a size with no available units as sold out', async () => {
      const product = await getDetailOf('Derby Café');
      const size40 = product.variants.find(({ size }) => size === '40');

      expect(size40).toMatchObject({ availableUnits: 0, isSoldOut: true });
      expect(Object.keys(size40 ?? {})).toEqual([
        'id',
        'size',
        'availableUnits',
        'isSoldOut',
      ]);
      expect(product.isSoldOut).toBe(false);
    });

    it('answers a product sold out in every size', async () => {
      const product = await getDetailOf('Baleta Negra');

      expect(product).toMatchObject({ availableUnits: 0, isSoldOut: true });
      expect(product.variants).toHaveLength(5);
      expect(product.variants.every(({ isSoldOut }) => isSoldOut)).toBe(true);
    });

    it('answers 404 with its own error code when the product does not exist', async () => {
      const response = await request(app.getHttpServer())
        .get(`/api/v1/products/${UNKNOWN_PRODUCT_ID}`)
        .expect(404);

      expect(response.body).toEqual({
        message: 'Product not found',
        error: 'Not Found',
        statusCode: 404,
        errorCode: 'PRODUCT.NOT_FOUND',
      });
    });

    it('answers 400 when the id is not a UUID', async () => {
      const response = await request(app.getHttpServer())
        .get('/api/v1/products/TEN-001')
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

    expect(response.body.paths['/api/v1/products'].get).toMatchObject({
      summary: 'Lista los productos que se venden',
      tags: ['Productos'],
      responses: {
        '200': {
          description:
            'Una página de productos, ordenados por nombre, con el total de productos',
        },
        '400': { description: 'Un parámetro de la consulta no es válido' },
      },
    });
    expect(response.body.paths['/api/v1/products/{id}'].get).toMatchObject({
      summary: 'Consulta un producto',
      tags: ['Productos'],
      responses: {
        '200': {
          description:
            'El producto, con su descripción y las unidades disponibles de cada talla',
        },
        '400': { description: 'El identificador no es un UUID' },
        '404': { description: 'El producto no existe o no se vende' },
      },
    });
  });
});
