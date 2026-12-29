import type { Department } from '../../domain/department';
import type { DepartmentEntity } from './department.entity';

export class DepartmentMapper {
  static toDomain(entity: DepartmentEntity): Department {
    return { id: entity.id, name: entity.name };
  }
}
