import {
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  UseInterceptors,
} from '@nestjs/common';
import {
  ApiBadRequestResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiOperation,
  ApiParam,
  ApiTags,
} from '@nestjs/swagger';
import { CacheControlInterceptor } from '../../../../shared/infrastructure/http/cache-control.interceptor';
import { ErrorResponse } from '../../../../shared/infrastructure/http/error.response';
import { valueOrThrow } from '../../../../shared/infrastructure/http/value-or-throw';
import { ListCitiesByDepartmentUseCase } from '../../application/use-cases/list-cities-by-department.use-case';
import { ListDepartmentsUseCase } from '../../application/use-cases/list-departments.use-case';
import { CityListResponse } from './city.response';
import { DepartmentListResponse } from './department.response';

const CACHE_CONTROL = 'public, max-age=3600';

@ApiTags('Ubicaciones')
@Controller('departments')
@UseInterceptors(new CacheControlInterceptor(CACHE_CONTROL))
export class DepartmentsController {
  constructor(
    private readonly listDepartments: ListDepartmentsUseCase,
    private readonly listCitiesByDepartment: ListCitiesByDepartmentUseCase,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Lista los departamentos' })
  @ApiOkResponse({
    description: 'Los departamentos, ordenados por nombre',
    type: DepartmentListResponse,
  })
  async list(): Promise<DepartmentListResponse> {
    const departments = valueOrThrow(await this.listDepartments.execute());

    return { data: departments.map(({ id, name }) => ({ id, name })) };
  }

  @Get(':id/cities')
  @ApiOperation({ summary: 'Lista las ciudades de un departamento' })
  @ApiParam({
    name: 'id',
    description: 'Identificador del departamento',
    format: 'uuid',
  })
  @ApiOkResponse({
    description: 'Las ciudades del departamento, ordenadas por nombre',
    type: CityListResponse,
  })
  @ApiBadRequestResponse({
    description: 'El identificador no es un UUID',
    type: ErrorResponse,
    example: {
      message: 'Validation failed (uuid is expected)',
      error: 'Bad Request',
      statusCode: 400,
    },
  })
  @ApiNotFoundResponse({
    description: 'El departamento no existe',
    type: ErrorResponse,
    example: {
      message: 'Department not found',
      error: 'Not Found',
      statusCode: 404,
      errorCode: 'LOCATION.DEPARTMENT_NOT_FOUND',
    },
  })
  async listCities(
    @Param('id', ParseUUIDPipe) departmentId: string,
  ): Promise<CityListResponse> {
    const cities = valueOrThrow(
      await this.listCitiesByDepartment.execute(departmentId),
    );

    return { data: cities.map(({ id, name }) => ({ id, name })) };
  }
}
