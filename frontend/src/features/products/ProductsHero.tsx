import smallShoe from '@/assets/hero-shoe-800.webp';
import largeShoe from '@/assets/hero-shoe-1600.webp';

function ProductsHero() {
  return (
    <div className="bg-ink">
      <h1 className="sr-only">Calzado</h1>
      <div className="page-container pb-6 md:pb-8">
        <img
          src={largeShoe}
          srcSet={`${smallShoe} 800w, ${largeShoe} 1600w`}
          sizes="(min-width: 768px) 42rem, 100vw"
          alt=""
          width={1600}
          height={1000}
          fetchPriority="high"
          className="mx-auto h-auto w-full max-w-2xl hero-photo"
        />
      </div>
    </div>
  );
}

export default ProductsHero;
