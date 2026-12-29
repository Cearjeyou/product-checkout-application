import type { Repository } from 'typeorm';
import { DepartmentEntity } from './department.entity';
import { TypeOrmDepartmentRepository } from './typeorm-department.repository';

function entity(id: string, name: string): DepartmentEntity {
  return Object.assign(new DepartmentEntity(), { id, name });
}

describe('TypeOrmDepartmentRepository', () => {
  const find = jest.fn();
  const existsBy = jest.fn();
  const repository = new TypeOrmDepartmentRepository({
    find,
    existsBy,
  } as unknown as Repository<DepartmentEntity>);

  beforeEach(() => {
    find.mockReset();
    existsBy.mockReset();
  });

  describe('findAll', () => {
    it('asks the database for the departments ordered by name', async () => {
      find.mockResolvedValue([]);

      await repository.findAll();

      expect(find).toHaveBeenCalledWith({ order: { name: 'ASC' } });
    });

    it('returns departments of the domain in the order the database gives them', async () => {
      find.mockResolvedValue([
        entity('department-1', 'Amazonas'),
        entity('department-2', 'Antioquia'),
      ]);

      await expect(repository.findAll()).resolves.toEqual([
        { id: 'department-1', name: 'Amazonas' },
        { id: 'department-2', name: 'Antioquia' },
      ]);
    });
  });

  describe('existsById', () => {
    it.each([true, false])(
      'answers %s as the database does',
      async (exists) => {
        existsBy.mockResolvedValue(exists);

        await expect(repository.existsById('department-1')).resolves.toBe(
          exists,
        );
        expect(existsBy).toHaveBeenCalledWith({ id: 'department-1' });
      },
    );
  });
});
