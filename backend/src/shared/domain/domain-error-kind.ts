export const DomainErrorKind = {
  NotFound: 'not_found',
  Conflict: 'conflict',
} as const;

export type DomainErrorKind =
  (typeof DomainErrorKind)[keyof typeof DomainErrorKind];
