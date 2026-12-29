import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';

export class ErrorResponse {
  @ApiProperty({
    description:
      'Descripción del error, en inglés. Un error de validación lleva una lista con un texto por cada regla incumplida',
    oneOf: [{ type: 'string' }, { type: 'array', items: { type: 'string' } }],
  })
  message: string | string[];

  @ApiProperty({ description: 'Nombre del código HTTP' })
  error: string;

  @ApiProperty({ description: 'Código HTTP de la respuesta' })
  statusCode: number;

  @ApiPropertyOptional({
    description: 'Código del error de dominio. Solo lo llevan esos errores',
  })
  errorCode?: string;
}
