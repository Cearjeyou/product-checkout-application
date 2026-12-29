import { ok, type Result } from '../../../../shared/domain/result';
import type { Department } from '../../domain/department';
import type { DepartmentRepository } from '../ports/department.repository';

export class ListDepartmentsUseCase {
  constructor(private readonly departments: DepartmentRepository) {}

  async execute(): Promise<Result<Department[], never>> {
    return ok(await this.departments.findAll());
  }
}
