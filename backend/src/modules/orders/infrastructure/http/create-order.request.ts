import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  Equals,
  IsDefined,
  IsEmail,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from 'class-validator';
import { DocumentType } from '../../domain/document-type';
import { LowerCase } from './lower-case.decorator';
import { OrderItemRequest } from './order-item.request';
import { OrderItems } from './order-items.decorator';

const DOCUMENT_TYPES = Object.values(DocumentType);

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : (value ?? undefined),
  );

export class OrderCustomerRequest {
  @ApiProperty({ description: 'Tipo de documento', enum: DOCUMENT_TYPES })
  @IsIn(DOCUMENT_TYPES)
  documentType: DocumentType;

  @ApiProperty({
    description:
      'Número de documento. Se aceptan puntos, espacios y guiones, que no se guardan. En un NIT, sin el dígito de verificación',
    maxLength: 50,
    example: '1020304050',
  })
  @IsString()
  @MaxLength(50)
  documentNumber: string;

  @ApiPropertyOptional({
    description: 'Dígito de verificación. Obligatorio en un NIT',
    pattern: '^[0-9]$',
  })
  @Trim()
  @IsOptional()
  @Matches(/^[0-9]$/)
  verificationDigit?: string;

  @ApiPropertyOptional({
    description: 'Nombres. Obligatorio si el documento no es un NIT',
    maxLength: 100,
    example: 'Ana',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  firstName?: string;

  @ApiPropertyOptional({
    description: 'Apellidos. Obligatorio si el documento no es un NIT',
    maxLength: 100,
    example: 'Pérez',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  lastName?: string;

  @ApiPropertyOptional({
    description: 'Razón social. Obligatoria en un NIT',
    maxLength: 200,
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  businessName?: string;

  @ApiProperty({
    description: 'Correo de contacto',
    maxLength: 254,
    example: 'ana@example.com',
  })
  @Trim()
  @IsEmail()
  @Matches(/^[^@\s]+@[^@\s]+$/)
  @MaxLength(254)
  email: string;

  @ApiProperty({
    description: 'Teléfono en formato internacional E.164',
    pattern: '^\\+[1-9][0-9]{6,14}$',
    example: '+573001234567',
  })
  @Trim()
  @Matches(/^\+[1-9][0-9]{6,14}$/)
  phone: string;
}

export class OrderDeliveryRequest {
  @ApiProperty({
    description: 'Identificador de la ciudad de destino',
    format: 'uuid',
  })
  @LowerCase()
  @IsUUID()
  cityId: string;

  @ApiProperty({
    description: 'Dirección',
    maxLength: 200,
    example: 'Calle 10 # 20-30',
  })
  @Trim()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  addressLine: string;

  @ApiPropertyOptional({
    description: 'Indicaciones adicionales',
    maxLength: 200,
    example: 'Apto 301',
  })
  @Trim()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(200)
  additionalDetails?: string;
}

export class CreateOrderRequest {
  @OrderItems()
  items: OrderItemRequest[];

  @ApiProperty({
    description: 'Persona o empresa que compra y recibe la entrega',
  })
  @IsDefined()
  @ValidateNested()
  @Type(() => OrderCustomerRequest)
  customer: OrderCustomerRequest;

  @ApiProperty({ description: 'Destino de la entrega' })
  @IsDefined()
  @ValidateNested()
  @Type(() => OrderDeliveryRequest)
  delivery: OrderDeliveryRequest;

  @ApiProperty({
    description:
      'Aceptación de los términos y del tratamiento de datos. Tiene que ser true',
    example: true,
  })
  @Equals(true)
  termsAccepted: boolean;
}
