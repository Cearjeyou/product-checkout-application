import { useQuery } from '@tanstack/react-query';
import { useLeavePurchase } from '@/features/payment/useLeavePurchase.ts';
import Button from '@/shared/components/Button.tsx';
import StatusMessage from '@/shared/components/StatusMessage.tsx';
import type { ProductSummary } from './product.ts';
import ProductCard from './ProductCard.tsx';
import ProductListSkeleton from './ProductListSkeleton.tsx';
import { productListQuery } from './productQueries.ts';

const PRIORITY_PHOTOS = 4;

function ProductsPage() {
  useLeavePurchase();

  const {
    data: list,
    isPending,
    isLoadingError,
    refetch,
  } = useQuery(productListQuery);

  return (
    <>
      <title>Calzado | Shoes Star</title>
      <div className="bg-ink text-canvas">
        <div className="page-container grid gap-4 pt-6 pb-8 md:pb-12">
          <h1 className="font-display text-hero uppercase">Calzado</h1>
          <p className="min-h-6">{list && formatTotal(list.total)}</p>
        </div>
      </div>
      {isPending && <ProductListSkeleton />}
      {isLoadingError && (
        <StatusMessage
          action={<Button onClick={() => void refetch()}>Reintentar</Button>}
        >
          No pudimos cargar los productos. Inténtalo de nuevo.
        </StatusMessage>
      )}
      {list && <ProductGrid products={list.data} />}
    </>
  );
}

function ProductGrid({ products }: { products: ProductSummary[] }) {
  if (products.length === 0) {
    return <StatusMessage>Aún no hay productos.</StatusMessage>;
  }

  return (
    <ul className="page-container product-grid py-8 md:py-12">
      {products.map((product, index) => (
        <li key={product.id}>
          <ProductCard product={product} isPriority={index < PRIORITY_PHOTOS} />
        </li>
      ))}
    </ul>
  );
}

function formatTotal(total: number) {
  return total === 1 ? '1 producto' : `${total} productos`;
}

export default ProductsPage;
