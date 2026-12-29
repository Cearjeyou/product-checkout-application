import { Stock } from './stock';

describe('Stock', () => {
  it('has every unit available when none is reserved', () => {
    expect(new Stock(8, 0).availableUnits).toBe(8);
  });

  it('does not count the reserved units as available', () => {
    expect(new Stock(8, 3).availableUnits).toBe(5);
  });

  it('has no unit available when all of them are reserved', () => {
    expect(new Stock(4, 4).availableUnits).toBe(0);
  });
});
