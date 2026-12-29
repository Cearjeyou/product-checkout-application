import { DepartmentEntity } from './department.entity';
import { DepartmentMapper } from './department.mapper';

describe('DepartmentMapper', () => {
  it('turns a row of departments into a department of the domain', () => {
    const entity = new DepartmentEntity();
    entity.id = '019b6a2e-0000-7000-8000-000000000005';
    entity.name = 'Antioquia';

    expect(DepartmentMapper.toDomain(entity)).toEqual({
      id: '019b6a2e-0000-7000-8000-000000000005',
      name: 'Antioquia',
    });
  });
});
