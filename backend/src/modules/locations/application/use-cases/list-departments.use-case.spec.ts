import type { Department } from '../../domain/department';
import type { DepartmentRepository } from '../ports/department.repository';
import { ListDepartmentsUseCase } from './list-departments.use-case';

function repositoryWith(departments: Department[]): DepartmentRepository {
  return {
    findAll: () => Promise.resolve(departments),
    existsById: () => Promise.resolve(true),
  };
}

describe('ListDepartmentsUseCase', () => {
  it('returns the departments in the order the repository gives them', async () => {
    const departments: Department[] = [
      { id: 'department-1', name: 'Amazonas' },
      { id: 'department-2', name: 'Antioquia' },
    ];
    const useCase = new ListDepartmentsUseCase(repositoryWith(departments));

    const result = await useCase.execute();

    expect(result.isOk()).toBe(true);
    expect(result.isOk() && result.value).toEqual(departments);
  });

  it('returns an empty list when there are no departments', async () => {
    const useCase = new ListDepartmentsUseCase(repositoryWith([]));

    const result = await useCase.execute();

    expect(result.isOk() && result.value).toEqual([]);
  });
});
