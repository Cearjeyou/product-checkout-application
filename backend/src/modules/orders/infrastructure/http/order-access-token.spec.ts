import { OrderAccessToken } from './order-access-token';

const ORDER = 'ORD-7K3M9QX2TV';

describe('OrderAccessToken', () => {
  const accessToken = new OrderAccessToken('example-secret');

  it('is the same every time for the same order', () => {
    expect(accessToken.sign(ORDER)).toBe(accessToken.sign(ORDER));
  });

  it('matches its own order', () => {
    expect(accessToken.matches(ORDER, accessToken.sign(ORDER))).toBe(true);
  });

  it('does not match another order', () => {
    expect(accessToken.matches('ORD-0000000000', accessToken.sign(ORDER))).toBe(
      false,
    );
  });

  it('does not match a token signed with another secret', () => {
    const token = new OrderAccessToken('another-secret').sign(ORDER);

    expect(accessToken.matches(ORDER, token)).toBe(false);
  });

  it.each(['', 'short', ORDER])('does not match %j', (token) => {
    expect(accessToken.matches(ORDER, token)).toBe(false);
  });
});
