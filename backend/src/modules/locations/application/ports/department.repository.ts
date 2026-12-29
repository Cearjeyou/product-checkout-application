import type { Department } from '../../domain/department';

export interface DepartmentRepository {
  findAll(): Promise<Department[]>;
  existsById(id: string): Promise<boolean>;
}

export const DEPARTMENT_REPOSITORY = Symbol('DepartmentRepository');
