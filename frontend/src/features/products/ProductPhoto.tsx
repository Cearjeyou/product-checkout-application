import type { ProductImage } from './product.ts';

interface ProductPhotoProps {
  image?: ProductImage;
  isPriority: boolean;
}

function ProductPhoto({ image, isPriority }: ProductPhotoProps) {
  if (!image) {
    return (
      <div className="grid aspect-square place-items-center bg-surface text-sm text-muted">
        Sin imagen
      </div>
    );
  }

  return (
    <img
      src={image.url}
      alt={image.altText}
      width={image.width}
      height={image.height}
      loading={isPriority ? 'eager' : 'lazy'}
      fetchPriority={isPriority ? 'high' : 'auto'}
      className="aspect-square h-auto w-full bg-surface object-cover"
    />
  );
}

export default ProductPhoto;
