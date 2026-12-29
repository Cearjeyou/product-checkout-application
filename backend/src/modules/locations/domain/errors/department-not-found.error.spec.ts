import { DomainError } from '../../../../shared/domain/domain-error';
import { DepartmentNotFoundError } from './department-not-found.error';

describe('DepartmentNotFoundError', () => {
  const error = new DepartmentNotFoundError();

  it('is a domain error', () => {
    expect(error).toBeInstanceOf(DomainError);
  });

  it('says that the department was not found', () => {
    expect(error.message).toBe('Department not found');
  });

  it('carries the code of the locations module and the not found kind', () => {
    expect(error.code).toBe('LOCATION.DEPARTMENT_NOT_FOUND');
    expect(error.kind).toBe('not_found');
  });
});
