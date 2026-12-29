import { ApiProperty } from '@nestjs/swagger';

export class DepartmentResponse {
  @ApiProperty({
    description: 'Identificador del departamento',
    format: 'uuid',
  })
  id: string;

  @ApiProperty({ description: 'Nombre del departamento', example: 'Antioquia' })
  name: string;
}

export class DepartmentListResponse {
  @ApiProperty({
    description: 'Departamentos ordenados por nombre',
    type: [DepartmentResponse],
  })
  data: DepartmentResponse[];
}
