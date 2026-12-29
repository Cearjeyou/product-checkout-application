import type { CartItem } from '@/features/cart/cartSlice.ts';
import { TAX_ID } from '@/features/delivery/customerDocument.ts';
import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import { PHONE_PREFIX } from '@/features/delivery/phone.ts';
import { getDigits } from '@/shared/getDigits.ts';

export function createOrderRequest(items: CartItem[], delivery: Delivery) {
  return {
    items: items.map(({ variantId, quantity }) => ({ variantId, quantity })),
    customer: {
      documentType: delivery.documentType,
      documentNumber: delivery.documentNumber,
      ...(delivery.documentType === TAX_ID
        ? {
            verificationDigit: delivery.verificationDigit,
            businessName: delivery.businessName,
          }
        : { firstName: delivery.firstName, lastName: delivery.lastName }),
      email: delivery.email,
      phone: `${PHONE_PREFIX}${getDigits(delivery.phone)}`,
    },
    delivery: {
      cityId: delivery.cityId,
      addressLine: delivery.addressLine,
      ...(delivery.additionalDetails && {
        additionalDetails: delivery.additionalDetails,
      }),
    },
    termsAccepted: true,
  };
}
