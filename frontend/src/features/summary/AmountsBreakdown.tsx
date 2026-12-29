import { formatPrice } from '@/shared/formatPrice.ts';
import type { Breakdown } from './summaryQueries.ts';

interface AmountsBreakdownProps {
  breakdown: Breakdown;
}

function AmountsBreakdown({ breakdown }: AmountsBreakdownProps) {
  const format = (amountInCents: number) =>
    formatPrice(amountInCents, breakdown.currency);
  const amounts = [
    ['Subtotal', breakdown.subtotalInCents],
    ['Tarifa base', breakdown.baseFeeInCents],
    ['Envío', breakdown.deliveryFeeInCents],
  ] as const;

  return (
    <div className="grid gap-4">
      <ul aria-label="Productos" className="grid gap-4">
        {breakdown.items.map((item) => (
          <li
            key={`${item.productName} ${item.size}`}
            className="flex justify-between gap-4"
          >
            <div className="min-w-0">
              <p className="font-medium wrap-break-word">{item.productName}</p>
              <p className="text-sm text-muted">
                Talla {item.size} · {item.quantity} ×{' '}
                {format(item.unitPriceInCents)}
              </p>
            </div>
            <p className="shrink-0">{format(item.totalInCents)}</p>
          </li>
        ))}
      </ul>
      <dl className="grid gap-2 border-t border-ink/20 pt-4">
        {amounts.map(([label, amountInCents]) => (
          <div key={label} className="flex justify-between gap-4">
            <dt>{label}</dt>
            <dd>{format(amountInCents)}</dd>
          </div>
        ))}
        <div className="flex flex-wrap justify-between gap-x-4 border-t border-ink/20 pt-4 text-xl font-medium">
          <dt>Total</dt>
          <dd>{format(breakdown.totalInCents)}</dd>
        </div>
      </dl>
    </div>
  );
}

export default AmountsBreakdown;
