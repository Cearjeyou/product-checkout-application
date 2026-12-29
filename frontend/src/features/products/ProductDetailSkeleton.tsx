function ProductDetailSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando producto</span>
      <div className="product-detail motion-safe:animate-pulse">
        <div className="aspect-square bg-ink/10" />
        <div className="grid content-start gap-6">
          <div className="h-16 bg-ink/10" />
          <div className="h-6 bg-ink/10" />
          <div className="h-24 bg-ink/10" />
          <div className="h-40 bg-ink/10" />
        </div>
      </div>
    </div>
  );
}

export default ProductDetailSkeleton;
