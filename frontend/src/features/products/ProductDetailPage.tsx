import { useQuery } from '@tanstack/react-query';
import { useParams } from 'react-router';
import { ApiError } from '@/shared/api/apiClient.ts';
import Button from '@/shared/components/Button.tsx';
import ProductListLink from '@/shared/components/ProductListLink.tsx';
import StatusMessage from '@/shared/components/StatusMessage.tsx';
import ProductDetail from './ProductDetail.tsx';
import ProductDetailSkeleton from './ProductDetailSkeleton.tsx';
import { productDetailQuery } from './productQueries.ts';

function ProductDetailPage() {
  const { productId = '' } = useParams();
  const {
    data: product,
    error,
    isPending,
    isLoadingError,
    refetch,
  } = useQuery(productDetailQuery(productId));

  if (isLoadingError) {
    return (
      <>
        <title>Producto no disponible | Shoes Star</title>
        {isUnknownProduct(error) ? (
          <StatusMessage action={<ProductListLink />}>
            Este producto no está disponible.
          </StatusMessage>
        ) : (
          <StatusMessage
            action={<Button onClick={() => void refetch()}>Reintentar</Button>}
          >
            No pudimos cargar este producto. Inténtalo de nuevo.
          </StatusMessage>
        )}
      </>
    );
  }

  return (
    <div className="page-container grid gap-4 pt-4 pb-12">
      <title>{`${product?.name ?? 'Calzado'} | Shoes Star`}</title>
      <div>
        <ProductListLink />
      </div>
      {isPending ? (
        <ProductDetailSkeleton />
      ) : (
        <ProductDetail product={product} />
      )}
    </div>
  );
}

function isUnknownProduct(error: Error) {
  return (
    error instanceof ApiError && (error.status === 400 || error.status === 404)
  );
}

export default ProductDetailPage;
