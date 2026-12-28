import { DomainError } from '../../domain/domain-error';
import { Result } from '../../domain/result';

export function valueOrThrow<T, E extends DomainError>(
  result: Result<T, E>,
): T {
  if (result.isErr()) {
    throw result.error;
  }

  return result.value;
}
