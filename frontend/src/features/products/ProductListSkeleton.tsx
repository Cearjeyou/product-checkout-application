const PLACEHOLDER_KEYS = [1, 2, 3, 4, 5, 6, 7, 8];

function ProductListSkeleton() {
  return (
    <div role="status" className="page-container py-8 md:py-12">
      <span className="sr-only">Cargando productos</span>
      <div className="product-grid motion-safe:animate-pulse">
        {PLACEHOLDER_KEYS.map((key) => (
          <div key={key} className="grid gap-3">
            <div className="bg-ink/10 pb-20">
              <div className="aspect-square" />
            </div>
            <div className="h-12 bg-ink/10" />
          </div>
        ))}
      </div>
    </div>
  );
}

export default ProductListSkeleton;
