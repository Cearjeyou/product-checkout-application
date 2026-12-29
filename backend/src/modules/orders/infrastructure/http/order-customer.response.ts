import { ApiProperty } from '@nestjs/swagger';
import { DocumentType } from '../../domain/document-type';

export class OrderCustomerResponse {
  @ApiProperty({
    description: 'Nombre completo o razón social',
    example: 'Ana Pérez',
  })
  name: string;

  @ApiProperty({
    description: 'Tipo de documento',
    enum: Object.values(DocumentType),
    example: DocumentType.CitizenshipCard,
  })
  documentType: DocumentType;

  @ApiProperty({
    description:
      'Número de documento, del que solo se ven los últimos caracteres',
    example: '******4050',
  })
  documentNumber: string;

  @ApiProperty({
    description: 'Correo de contacto',
    example: 'ana@example.com',
  })
  email: string;

  @ApiProperty({
    description: 'Teléfono en formato internacional E.164',
    example: '+573001234567',
  })
  phone: string;
}
