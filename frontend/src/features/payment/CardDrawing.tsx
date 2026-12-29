import { getDigits } from '@/shared/getDigits.ts';
import CardBrandLogo from './CardBrandLogo.tsx';
import {
  CARD_NUMBER_LENGTH,
  detectCardBrand,
  groupByFour,
} from './cardNumber.ts';

interface CardDrawingProps {
  number: string;
  holder: string;
  expiry: string;
  securityCodeLength: number;
  isFlipped: boolean;
}

const sideClasses =
  'absolute inset-0 overflow-hidden rounded-xl bg-linear-to-br from-ink from-40% to-deep text-canvas backface-hidden';

function CardDrawing({
  number,
  holder,
  expiry,
  securityCodeLength,
  isFlipped,
}: CardDrawingProps) {
  const brand = detectCardBrand(number);

  return (
    <div
      aria-hidden="true"
      className="mx-auto aspect-[1.586] w-full max-w-80 perspective-distant"
    >
      <div
        data-testid="card-sides"
        data-flipped={isFlipped}
        className="relative size-full transform-3d data-[flipped=true]:rotate-y-180 motion-safe:transition-transform motion-safe:duration-500"
      >
        <div className={sideClasses}>
          <svg
            viewBox="0 0 120 80"
            className="absolute top-0 left-0 w-2/5 fill-accent"
          >
            <path d="M0 0h84c6 10-2 16-8 20c8 10-2 24-16 20c-4 14-20 16-28 6c-10 10-26 8-32 0z" />
            <circle cx="92" cy="42" r="9" />
          </svg>
          <div className="absolute inset-0 grid grid-rows-[1fr_auto_auto] gap-3 p-5">
            <div className="justify-self-end">
              {brand && <CardBrandLogo brand={brand} className="h-6" />}
            </div>
            <p className="text-lg whitespace-nowrap tabular-nums min-[375px]:text-xl">
              {groupByFour(getDigits(number).padEnd(CARD_NUMBER_LENGTH, '•'))}
            </p>
            <div className="flex items-end justify-between gap-4 text-sm">
              <p className="min-w-0 truncate uppercase">
                {holder || 'Nombre en la tarjeta'}
              </p>
              <p className="shrink-0 tabular-nums">{expiry || 'MM / AA'}</p>
            </div>
          </div>
        </div>
        <div className={`${sideClasses} rotate-y-180`}>
          <div className="mt-6 h-10 bg-canvas/20" />
          <div className="mx-5 mt-5 flex items-center gap-3">
            <div className="h-9 grow bg-canvas/70" />
            <p className="grid h-9 min-w-14 place-items-center bg-canvas px-2 text-ink">
              {'•'.repeat(securityCodeLength)}
            </p>
          </div>
          <div className="absolute right-5 bottom-5">
            {brand && <CardBrandLogo brand={brand} className="h-6" />}
          </div>
        </div>
      </div>
    </div>
  );
}

export default CardDrawing;
