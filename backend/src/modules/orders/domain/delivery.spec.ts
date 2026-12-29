import { Customer } from './customer';
import { CustomerDocument } from './customer-document';
import { Delivery, type DeliveryProps } from './delivery';

const customer = new Customer({
  document: new CustomerDocument({ type: 'CC', number: '1020304050' }),
  firstName: 'Ana',
  lastName: 'Pérez',
  email: 'ana@example.com',
  phone: '+573001234567',
});

const address = {
  cityId: 'city-1',
  addressLine: 'Calle 10 # 20-30',
  additionalDetails: 'Apto 301',
};

const props: DeliveryProps = {
  ...address,
  recipientName: 'Ana Pérez',
  recipientPhone: '+573001234567',
  status: 'PENDING',
};

describe('Delivery', () => {
  it('goes to the customer and starts pending', () => {
    expect(Delivery.to(customer, address)).toEqual(props);
  });

  it('has the same destination as a delivery with the same data, whatever its status', () => {
    const delivery = Delivery.to(customer, address);

    expect(
      delivery.hasSameDestination(
        new Delivery({ ...props, status: 'ASSIGNED' }),
      ),
    ).toBe(true);
  });

  it.each([
    { cityId: 'city-2' },
    { addressLine: 'Calle 1' },
    { additionalDetails: undefined },
    { recipientName: 'Luis Pérez' },
    { recipientPhone: '+573009876543' },
  ])('has another destination with %j', (change) => {
    const delivery = Delivery.to(customer, address);

    expect(
      delivery.hasSameDestination(new Delivery({ ...props, ...change })),
    ).toBe(false);
  });
});
