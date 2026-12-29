import { zodResolver } from '@hookform/resolvers/zod';
import { useState, type ChangeEvent } from 'react';
import { useForm, useWatch } from 'react-hook-form';
import Button from '@/shared/components/Button.tsx';
import FormField from '@/shared/components/FormField.tsx';
import SelectField from '@/shared/components/SelectField.tsx';
import CardBrandLogo from './CardBrandLogo.tsx';
import CardDrawing from './CardDrawing.tsx';
import { formatExpiry } from './cardExpiry.ts';
import { detectCardBrand, formatCardNumber, getDigits } from './cardNumber.ts';
import {
  cardSchema,
  MAX_INSTALLMENTS,
  SECURITY_CODE_LENGTH,
  type Card,
  type CardFormValues,
} from './cardSchema.ts';
import { formatInput } from './formatInput.ts';

interface CardFormProps {
  card?: Card;
  onSubmit: (card: Card) => void;
}

const installmentOptions = Array.from(
  { length: MAX_INSTALLMENTS },
  (_, index) => index + 1,
);

function CardForm({ card, onSubmit }: CardFormProps) {
  const [isCardFlipped, setIsCardFlipped] = useState(false);
  const {
    control,
    formState: { errors },
    handleSubmit,
    register,
  } = useForm<CardFormValues, unknown, Card>({
    resolver: zodResolver(cardSchema),
    mode: 'onTouched',
    defaultValues: {
      number: card?.number ?? '',
      holder: card?.holder ?? '',
      expiry: card?.expiry ?? '',
      securityCode: '',
      installments: String(card?.installments ?? 1),
    },
  });
  const [number, holder, expiry, securityCode] = useWatch({
    control,
    name: ['number', 'holder', 'expiry', 'securityCode'],
  });
  const brand = detectCardBrand(number);

  function registerFormatted(
    name: 'number' | 'expiry' | 'securityCode',
    format: (value: string) => string,
  ) {
    const field = register(name);

    return {
      ...field,
      onChange(event: ChangeEvent<HTMLInputElement>) {
        formatInput(event.currentTarget, format);

        return field.onChange(event);
      },
    };
  }

  return (
    <form
      noValidate
      onSubmit={(event) =>
        void handleSubmit((values) => onSubmit(values))(event)
      }
      className="grid gap-4"
    >
      <CardDrawing
        number={number}
        holder={holder}
        expiry={expiry}
        securityCodeLength={securityCode.length}
        isFlipped={isCardFlipped}
      />
      <FormField
        {...registerFormatted('number', formatCardNumber)}
        label="Número de la tarjeta"
        error={errors.number?.message}
        inputMode="numeric"
        autoComplete="cc-number"
        placeholder="0000 0000 0000 0000"
        adornment={
          brand && <CardBrandLogo brand={brand} className="h-4 text-ink" />
        }
      />
      <FormField
        {...register('holder')}
        label="Nombre en la tarjeta"
        error={errors.holder?.message}
        autoComplete="cc-name"
      />
      <div className="grid grid-cols-2 items-start gap-4">
        <FormField
          {...registerFormatted('expiry', formatExpiry)}
          label="Vencimiento"
          error={errors.expiry?.message}
          inputMode="numeric"
          autoComplete="cc-exp"
          placeholder="MM / AA"
        />
        <div
          onFocus={() => setIsCardFlipped(true)}
          onBlur={() => setIsCardFlipped(false)}
        >
          <FormField
            {...registerFormatted('securityCode', formatSecurityCode)}
            type="password"
            label="Código de seguridad"
            error={errors.securityCode?.message}
            inputMode="numeric"
            autoComplete="cc-csc"
            placeholder="•••"
          />
        </div>
      </div>
      <SelectField
        {...register('installments')}
        label="Cuotas"
        error={errors.installments?.message}
      >
        {installmentOptions.map((installments) => (
          <option key={installments} value={installments}>
            {installments === 1 ? '1 cuota' : `${installments} cuotas`}
          </option>
        ))}
      </SelectField>
      <Button type="submit">Continuar</Button>
    </form>
  );
}

function formatSecurityCode(value: string) {
  return getDigits(value).slice(0, SECURITY_CODE_LENGTH);
}

export default CardForm;
