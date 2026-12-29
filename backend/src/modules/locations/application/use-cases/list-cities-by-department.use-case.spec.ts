import type { City } from '../../domain/city';
import { DepartmentNotFoundError } from '../../domain/errors/department-not-found.error';
import { ListCitiesByDepartmentUseCase } from './list-cities-by-department.use-case';

describe('ListCitiesByDepartmentUseCase', () => {
  const existsById = jest.fn<Promise<boolean>, [string]>();
  const findByDepartmentId = jest.fn<Promise<City[]>, [string]>();
  const useCase = new ListCitiesByDepartmentUseCase(
    { findAll: () => Promise.resolve([]), existsById },
    { findByDepartmentId },
  );

  beforeEach(() => {
    existsById.mockReset();
    findByDepartmentId.mockReset();
  });

  it('returns the cities of a department that exists', async () => {
    const cities: City[] = [
      { id: 'city-1', name: 'Abejorral' },
      { id: 'city-2', name: 'Medellín' },
    ];
    existsById.mockResolvedValue(true);
    findByDepartmentId.mockResolvedValue(cities);

    const result = await useCase.execute('department-1');

    expect(result.isOk() && result.value).toEqual(cities);
    expect(existsById).toHaveBeenCalledWith('department-1');
    expect(findByDepartmentId).toHaveBeenCalledWith('department-1');
  });

  it('fails when the department does not exist', async () => {
    existsById.mockResolvedValue(false);

    const result = await useCase.execute('department-1');

    expect(result.isErr() && result.error).toBeInstanceOf(
      DepartmentNotFoundError,
    );
  });

  it('does not ask for the cities of a department that does not exist', async () => {
    existsById.mockResolvedValue(false);

    await useCase.execute('department-1');

    expect(findByDepartmentId).not.toHaveBeenCalled();
  });
});
