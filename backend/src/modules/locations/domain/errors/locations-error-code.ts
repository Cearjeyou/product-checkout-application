export const LocationErrorCode = {
  DepartmentNotFound: 'LOCATION.DEPARTMENT_NOT_FOUND',
} as const;

export type LocationErrorCode =
  (typeof LocationErrorCode)[keyof typeof LocationErrorCode];
