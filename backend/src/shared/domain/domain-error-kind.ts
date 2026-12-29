export const DomainErrorKind = {
  NotFound: 'not_found',
  Conflict: 'conflict',
  Invalid: 'invalid',
  Unprocessable: 'unprocessable',
} as const;

export type DomainErrorKind =
  (typeof DomainErrorKind)[keyof typeof DomainErrorKind];
