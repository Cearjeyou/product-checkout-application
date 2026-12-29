import type { Delivery } from '@/features/delivery/deliverySchema.ts';
import { createOrderRequest } from './orderRequest.ts';

const items = [{ productId: 'running', variantId: 'running-38', quantity: 2 }];
const delivery: Delivery = {
  documentType: 'CC',
  documentNumber: '1.020.304.050',
  verificationDigit: '3',
  firstName: 'Ana',
  lastName: 'Pérez',
  businessName: 'Zapatos SAS',
  email: 'ana@example.com',
  phone: '300 123 4567',
  departmentId: 'antioquia',
  cityId: 'medellin',
  addressLine: 'Calle 10 # 20-30',
  additionalDetails: '',
};

describe('createOrderRequest', () => {
  it('sends the names of a person and no empty fields', () => {
    expect(createOrderRequest(items, delivery)).toEqual({
      items: [{ variantId: 'running-38', quantity: 2 }],
      customer: {
        documentType: 'CC',
        documentNumber: '1.020.304.050',
        firstName: 'Ana',
        lastName: 'Pérez',
        email: 'ana@example.com',
        phone: '+573001234567',
      },
      delivery: { cityId: 'medellin', addressLine: 'Calle 10 # 20-30' },
      termsAccepted: true,
    });
  });

  it('sends the business name and the digit of a company', () => {
    const request = createOrderRequest(items, {
      ...delivery,
      documentType: 'NIT',
      documentNumber: '900373115',
      additionalDetails: 'Apto 301',
    });

    expect(request.customer).toEqual({
      documentType: 'NIT',
      documentNumber: '900373115',
      verificationDigit: '3',
      businessName: 'Zapatos SAS',
      email: 'ana@example.com',
      phone: '+573001234567',
    });
    expect(request.delivery).toHaveProperty('additionalDetails', 'Apto 301');
  });
});
