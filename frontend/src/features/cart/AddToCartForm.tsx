import { useState, type SyntheticEvent } from 'react';
import { Link } from 'react-router';
import { useAppDispatch, useAppSelector } from '@/app/hooks.ts';
import type { Product } from '@/features/products/product.ts';
import ProductSizes from '@/features/products/ProductSizes.tsx';
import Button from '@/shared/components/Button.tsx';
import { itemAdded, selectCartItems } from './cartSlice.ts';
import { findAddLimit } from './findAddLimit.ts';

interface AddToCartFormProps {
  product: Product;
}

function AddToCartForm({ product }: AddToCartFormProps) {
  const dispatch = useAppDispatch();
  const items = useAppSelector(selectCartItems);
  const [selectedId, setSelectedId] = useState<string>();
  const [addedSize, setAddedSize] = useState<string>();
  const [isSizeMissing, setIsSizeMissing] = useState(false);
  const selected = product.variants.find(
    (variant) => variant.id === selectedId && !variant.isSoldOut,
  );
  const limit = selected && findAddLimit(items, selected);

  function handleSelect(variantId: string) {
    setSelectedId(variantId);
    setAddedSize(undefined);
    setIsSizeMissing(false);
  }

  function handleSubmit(event: SyntheticEvent) {
    event.preventDefault();

    if (!selected) {
      setIsSizeMissing(true);
      return;
    }

    dispatch(
      itemAdded({
        productId: product.id,
        variantId: selected.id,
        quantity: 1,
      }),
    );
    setAddedSize(selected.size);
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4">
      <ProductSizes
        variants={product.variants}
        selectedId={selected?.id}
        onSelect={handleSelect}
      />
      {!product.isSoldOut && (
        <Button type="submit" disabled={limit !== undefined}>
          Agregar a la compra
        </Button>
      )}
      <div role="status" className="grid gap-1">
        {isSizeMissing && <p className="text-danger">Elige una talla.</p>}
        {addedSize && (
          <p>
            Agregaste la talla {addedSize}.{' '}
            <Link to="/cart" className="underline underline-offset-4">
              Ver compra
            </Link>
          </p>
        )}
        {limit && <p>{limit}</p>}
      </div>
    </form>
  );
}

export default AddToCartForm;
