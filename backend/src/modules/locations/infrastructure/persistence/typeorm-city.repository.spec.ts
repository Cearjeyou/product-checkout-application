import type { Repository } from 'typeorm';
import { CityEntity } from './city.entity';
import { TypeOrmCityRepository } from './typeorm-city.repository';

function entity(id: string, name: string): CityEntity {
  return Object.assign(new CityEntity(), {
    id,
    departmentId: 'department-1',
    name,
  });
}

describe('TypeOrmCityRepository', () => {
  const find = jest.fn();
  const repository = new TypeOrmCityRepository({
    find,
  } as unknown as Repository<CityEntity>);

  beforeEach(() => {
    find.mockReset();
  });

  it('asks the database for the cities of the department ordered by name', async () => {
    find.mockResolvedValue([]);

    await repository.findByDepartmentId('department-1');

    expect(find).toHaveBeenCalledWith({
      where: { departmentId: 'department-1' },
      order: { name: 'ASC' },
    });
  });

  it('returns cities of the domain in the order the database gives them', async () => {
    find.mockResolvedValue([
      entity('city-1', 'Abejorral'),
      entity('city-2', 'Medellín'),
    ]);

    await expect(
      repository.findByDepartmentId('department-1'),
    ).resolves.toEqual([
      { id: 'city-1', name: 'Abejorral' },
      { id: 'city-2', name: 'Medellín' },
    ]);
  });
});
