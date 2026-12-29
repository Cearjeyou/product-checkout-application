import {
  err,
  ok,
  ResultAsync,
  type Result,
} from '../../../../shared/domain/result';
import type { City } from '../../domain/city';
import { DepartmentNotFoundError } from '../../domain/errors/department-not-found.error';
import type { CityRepository } from '../ports/city.repository';
import type { DepartmentRepository } from '../ports/department.repository';

export class ListCitiesByDepartmentUseCase {
  constructor(
    private readonly departments: DepartmentRepository,
    private readonly cities: CityRepository,
  ) {}

  execute(
    departmentId: string,
  ): Promise<Result<City[], DepartmentNotFoundError>> {
    return new ResultAsync(this.findDepartment(departmentId))
      .andThen((id) => this.findCities(id))
      .toPromise();
  }

  private async findDepartment(
    departmentId: string,
  ): Promise<Result<string, DepartmentNotFoundError>> {
    const exists = await this.departments.existsById(departmentId);

    return exists ? ok(departmentId) : err(new DepartmentNotFoundError());
  }

  private async findCities(
    departmentId: string,
  ): Promise<Result<City[], never>> {
    return ok(await this.cities.findByDepartmentId(departmentId));
  }
}
