import type { City } from '../../domain/city';

export interface CityRepository {
  findByDepartmentId(departmentId: string): Promise<City[]>;
}

export const CITY_REPOSITORY = Symbol('CityRepository');
