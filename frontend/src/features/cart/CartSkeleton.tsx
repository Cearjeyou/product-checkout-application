function CartSkeleton() {
  return (
    <div role="status">
      <span className="sr-only">Cargando tu compra</span>
      <div className="grid gap-8 motion-safe:animate-pulse md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <div className="h-48 bg-ink/10" />
        <div className="h-36 bg-ink/10" />
      </div>
    </div>
  );
}

export default CartSkeleton;
