import { In, type Repository } from 'typeorm';
import { ProductImageEntity } from './product-image.entity';
import { ProductVariantEntity } from './product-variant.entity';
import { ProductEntity } from './product.entity';
import { StockEntity } from './stock.entity';
import { TypeOrmProductRepository } from './typeorm-product.repository';

function product(id: string, name: string): ProductEntity {
  return Object.assign(new ProductEntity(), {
    id,
    name,
    description: `Descripción de ${name}`,
    priceInCents: 17990000,
    currency: 'COP',
    isActive: true,
  });
}

function variant(
  id: string,
  productId: string,
  size: string,
  quantity: number,
): ProductVariantEntity {
  return Object.assign(new ProductVariantEntity(), {
    id,
    productId,
    size,
    stock: Object.assign(new StockEntity(), {
      id: `stock-of-${id}`,
      quantity,
      reservedQuantity: 1,
    }),
  });
}

function image(productId: string, position: number): ProductImageEntity {
  return Object.assign(new ProductImageEntity(), {
    id: `image-${productId}-${position}`,
    productId,
    imageKey: `products/${productId}-${position}.webp`,
    altText: `Imagen ${position}`,
    position,
    width: 800,
    height: 800,
  });
}

describe('TypeOrmProductRepository', () => {
  const findAndCount = jest.fn();
  const findOneBy = jest.fn();
  const findVariants = jest.fn();
  const findImages = jest.fn();
  const repository = new TypeOrmProductRepository(
    { findAndCount, findOneBy } as unknown as Repository<ProductEntity>,
    { find: findVariants } as unknown as Repository<ProductVariantEntity>,
    { find: findImages } as unknown as Repository<ProductImageEntity>,
  );

  beforeEach(() => {
    findAndCount.mockReset();
    findOneBy.mockReset();
    findVariants.mockReset().mockResolvedValue([]);
    findImages.mockReset().mockResolvedValue([]);
  });

  describe('findActivePage', () => {
    it('asks the database for a page of active products ordered by name and id', async () => {
      findAndCount.mockResolvedValue([[], 0]);

      await repository.findActivePage({ limit: 20, offset: 40 });

      expect(findAndCount).toHaveBeenCalledWith({
        where: { isActive: true },
        order: { name: 'ASC', id: 'ASC' },
        take: 20,
        skip: 40,
      });
    });

    it('asks for the variants with their stock ordered by size and for the images ordered by position, only of the products of the page', async () => {
      findAndCount.mockResolvedValue([
        [
          product('product-1', 'Baleta Negra'),
          product('product-2', 'Derby Café'),
        ],
        21,
      ]);

      await repository.findActivePage({ limit: 2, offset: 0 });

      expect(findVariants).toHaveBeenCalledWith({
        where: { productId: In(['product-1', 'product-2']) },
        relations: { stock: true },
        order: { size: 'ASC' },
      });
      expect(findImages).toHaveBeenCalledWith({
        where: { productId: In(['product-1', 'product-2']) },
        order: { position: 'ASC' },
      });
    });

    it('returns the total of active products next to the page', async () => {
      findAndCount.mockResolvedValue([
        [product('product-1', 'Baleta Negra')],
        21,
      ]);

      const page = await repository.findActivePage({ limit: 1, offset: 0 });

      expect(page.total).toBe(21);
      expect(page.products.map(({ name }) => name)).toEqual(['Baleta Negra']);
    });

    it('gives each product its own variants and images, in the order the database gives them', async () => {
      findAndCount.mockResolvedValue([
        [
          product('product-1', 'Baleta Negra'),
          product('product-2', 'Derby Café'),
        ],
        2,
      ]);
      findVariants.mockResolvedValue([
        variant('variant-1', 'product-2', '39', 5),
        variant('variant-2', 'product-1', '35', 1),
        variant('variant-3', 'product-2', '40', 3),
      ]);
      findImages.mockResolvedValue([
        image('product-1', 1),
        image('product-2', 1),
        image('product-2', 2),
      ]);

      const { products } = await repository.findActivePage({
        limit: 20,
        offset: 0,
      });

      expect(
        products.map((item) => ({
          name: item.name,
          sizes: item.variants.map(({ size }) => size),
          availableUnits: item.availableUnits,
          images: item.images.map(({ key }) => key),
        })),
      ).toEqual([
        {
          name: 'Baleta Negra',
          sizes: ['35'],
          availableUnits: 0,
          images: ['products/product-1-1.webp'],
        },
        {
          name: 'Derby Café',
          sizes: ['39', '40'],
          availableUnits: 6,
          images: ['products/product-2-1.webp', 'products/product-2-2.webp'],
        },
      ]);
    });

    it('does not ask for variants or images when the page has no products', async () => {
      findAndCount.mockResolvedValue([[], 21]);

      const page = await repository.findActivePage({ limit: 20, offset: 40 });

      expect(page).toEqual({ products: [], total: 21 });
      expect(findVariants).not.toHaveBeenCalled();
      expect(findImages).not.toHaveBeenCalled();
    });
  });

  describe('findActiveById', () => {
    it('asks the database for the active product with that id', async () => {
      findOneBy.mockResolvedValue(null);

      await repository.findActiveById('product-1');

      expect(findOneBy).toHaveBeenCalledWith({
        id: 'product-1',
        isActive: true,
      });
    });

    it('returns the product with its variants and images', async () => {
      findOneBy.mockResolvedValue(product('product-1', 'Baleta Negra'));
      findVariants.mockResolvedValue([
        variant('variant-1', 'product-1', '35', 4),
      ]);
      findImages.mockResolvedValue([image('product-1', 1)]);

      const found = await repository.findActiveById('product-1');

      expect(found).toMatchObject({
        id: 'product-1',
        name: 'Baleta Negra',
        description: 'Descripción de Baleta Negra',
        priceInCents: 17990000,
        currency: 'COP',
      });
      expect(found?.variants.map(({ size }) => size)).toEqual(['35']);
      expect(found?.availableUnits).toBe(3);
      expect(found?.images.map(({ key }) => key)).toEqual([
        'products/product-1-1.webp',
      ]);
      expect(findVariants).toHaveBeenCalledWith({
        where: { productId: In(['product-1']) },
        relations: { stock: true },
        order: { size: 'ASC' },
      });
    });

    it('returns nothing when the database has no active product with that id', async () => {
      findOneBy.mockResolvedValue(null);

      await expect(
        repository.findActiveById('product-1'),
      ).resolves.toBeUndefined();
      expect(findVariants).not.toHaveBeenCalled();
    });
  });
});
