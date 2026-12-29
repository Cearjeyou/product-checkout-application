import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router';
import {
  DOCUMENT_TYPE_NAMES,
  TAX_ID,
} from '@/features/delivery/customerDocument.ts';
import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import {
  citiesQuery,
  departmentsQuery,
  type LocationList,
} from '@/features/delivery/locationQueries.ts';
import { PHONE_PREFIX } from '@/features/delivery/phone.ts';
import { detectCardBrand } from '@/features/payment/cardNumber.ts';
import type { Card } from '@/features/payment/cardSchema.ts';
import { EDIT_PAYMENT_STATE } from '@/features/payment/editPaymentState.ts';
import { getDigits } from '@/shared/getDigits.ts';

const VISIBLE_CARD_DIGITS = 4;

const brandNames = { VISA: 'VISA', MASTERCARD: 'MasterCard' };

interface PaymentDetailsProps {
  delivery: Delivery;
  card: Card;
}

function PaymentDetails({ delivery, card }: PaymentDetailsProps) {
  const departments = useQuery(departmentsQuery);
  const cities = useQuery(citiesQuery(delivery.departmentId));
  const place = [
    findName(cities.data, delivery.cityId),
    findName(departments.data, delivery.departmentId),
  ]
    .filter(Boolean)
    .join(', ');
  const brand = detectCardBrand(card.number);

  return (
    <div className="grid gap-6 md:grid-cols-2">
      <section className="grid content-start gap-1 wrap-anywhere">
        <h3 className="font-medium text-accent">Entrega</h3>
        <p>{formatName(delivery)}</p>
        <p>{formatDocument(delivery)}</p>
        <p>{delivery.email}</p>
        <p>
          {PHONE_PREFIX} {delivery.phone}
        </p>
        <p>
          {[delivery.addressLine, delivery.additionalDetails]
            .filter(Boolean)
            .join(', ')}
        </p>
        <p className="min-h-6">{place}</p>
      </section>
      <section className="grid content-start gap-1">
        <h3 className="font-medium text-accent">Tarjeta de crédito</h3>
        <p>
          {brand && brandNames[brand]} terminada en{' '}
          {getDigits(card.number).slice(-VISIBLE_CARD_DIGITS)}
        </p>
        <p>
          {card.installments === 1 ? '1 cuota' : `${card.installments} cuotas`}
        </p>
      </section>
      <Link
        to="/cart"
        state={EDIT_PAYMENT_STATE}
        className="inline-flex min-h-control items-center justify-self-start text-accent underline underline-offset-4 outline-accent"
      >
        Editar tarjeta y entrega
      </Link>
    </div>
  );
}

function findName(list: LocationList | undefined, id: string) {
  return list?.data.find((location) => location.id === id)?.name;
}

function formatName(delivery: Delivery) {
  return delivery.documentType === TAX_ID
    ? delivery.businessName
    : `${delivery.firstName} ${delivery.lastName}`;
}

function formatDocument(delivery: Delivery) {
  const digit =
    delivery.documentType === TAX_ID ? `-${delivery.verificationDigit}` : '';

  return `${DOCUMENT_TYPE_NAMES[delivery.documentType]} ${delivery.documentNumber}${digit}`;
}

export default PaymentDetails;
