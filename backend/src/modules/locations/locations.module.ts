import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  CITY_REPOSITORY,
  type CityRepository,
} from './application/ports/city.repository';
import {
  DEPARTMENT_REPOSITORY,
  type DepartmentRepository,
} from './application/ports/department.repository';
import { ListCitiesByDepartmentUseCase } from './application/use-cases/list-cities-by-department.use-case';
import { ListDepartmentsUseCase } from './application/use-cases/list-departments.use-case';
import { DepartmentsController } from './infrastructure/http/departments.controller';
import { CityEntity } from './infrastructure/persistence/city.entity';
import { DepartmentEntity } from './infrastructure/persistence/department.entity';
import { TypeOrmCityRepository } from './infrastructure/persistence/typeorm-city.repository';
import { TypeOrmDepartmentRepository } from './infrastructure/persistence/typeorm-department.repository';

@Module({
  imports: [TypeOrmModule.forFeature([DepartmentEntity, CityEntity])],
  controllers: [DepartmentsController],
  providers: [
    { provide: DEPARTMENT_REPOSITORY, useClass: TypeOrmDepartmentRepository },
    { provide: CITY_REPOSITORY, useClass: TypeOrmCityRepository },
    {
      provide: ListDepartmentsUseCase,
      useFactory: (departments: DepartmentRepository) =>
        new ListDepartmentsUseCase(departments),
      inject: [DEPARTMENT_REPOSITORY],
    },
    {
      provide: ListCitiesByDepartmentUseCase,
      useFactory: (departments: DepartmentRepository, cities: CityRepository) =>
        new ListCitiesByDepartmentUseCase(departments, cities),
      inject: [DEPARTMENT_REPOSITORY, CITY_REPOSITORY],
    },
  ],
})
export class LocationsModule {}
