import type { ProductImage } from './product.ts';
import ProductPhoto from './ProductPhoto.tsx';

interface ProductGalleryProps {
  images: ProductImage[];
}

function ProductGallery({ images }: ProductGalleryProps) {
  if (images.length === 0) {
    return <ProductPhoto isPriority={false} />;
  }

  return (
    <ul
      aria-label="Fotos del producto"
      className="-mx-gutter flex snap-x snap-mandatory scroll-px-gutter gap-2 overflow-x-auto px-gutter md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0"
    >
      {images.map((image, index) => (
        <li
          key={image.url}
          className="shrink-0 basis-[85%] snap-start only:basis-full md:first:col-span-2"
        >
          <ProductPhoto image={image} isPriority={index === 0} />
        </li>
      ))}
    </ul>
  );
}

export default ProductGallery;
