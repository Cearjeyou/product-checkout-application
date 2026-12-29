import { bigintTransformer } from './bigint.transformer';

describe('bigintTransformer', () => {
  it('turns the text the driver gives for a bigint into a number', () => {
    expect(bigintTransformer.from('45990000')).toBe(45990000);
  });

  it('sends a number to the database as it is', () => {
    expect(bigintTransformer.to(45990000)).toBe(45990000);
  });
});
