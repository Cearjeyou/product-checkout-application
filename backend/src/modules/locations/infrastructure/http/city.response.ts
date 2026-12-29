import { ApiProperty } from '@nestjs/swagger';

export class CityResponse {
  @ApiProperty({ description: 'Identificador de la ciudad', format: 'uuid' })
  id: string;

  @ApiProperty({ description: 'Nombre de la ciudad', example: 'Medellín' })
  name: string;
}

export class CityListResponse {
  @ApiProperty({
    description: 'Ciudades del departamento ordenadas por nombre',
    type: [CityResponse],
  })
  data: CityResponse[];
}
