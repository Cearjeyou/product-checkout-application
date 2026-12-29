import { QueryFailedError } from 'typeorm';

export function violatesConstraint(
  error: unknown,
  constraint: string,
): boolean {
  return (
    error instanceof QueryFailedError &&
    (error.driverError as { constraint?: string }).constraint === constraint
  );
}
