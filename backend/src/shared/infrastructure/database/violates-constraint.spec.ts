import { QueryFailedError } from 'typeorm';
import { violatesConstraint } from './violates-constraint';

const VIOLATION = new QueryFailedError(
  'INSERT',
  [],
  Object.assign(new Error('duplicate key'), { constraint: 'uq_a' }),
);

describe('violatesConstraint', () => {
  it('recognises the constraint that a query violates', () => {
    expect(violatesConstraint(VIOLATION, 'uq_a')).toBe(true);
  });

  it.each([
    ['another constraint', VIOLATION, 'uq_b'],
    ['an error that is not of a query', new Error('uq_a'), 'uq_a'],
  ])('does not recognise %s', (_case, error, constraint) => {
    expect(violatesConstraint(error, constraint)).toBe(false);
  });
});
