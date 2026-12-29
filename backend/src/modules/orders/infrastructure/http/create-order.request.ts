import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  Equals,
  IsArray,
  IsDefined,
  IsEmail,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { DocumentType } from '../../domain/document-type';

const DOCUMENT_TYPES = Object.values(DocumentType);

const Trim = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.trim() : (value ?? undefined),
  );

const LowerCase = () =>
  Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.toLowerCase() : value,
  );

export class OrderItemRequest {
  @ApiProperty({ description: 'Identificador de la talla', format: 'uuid' })
  @LowerCase()
  @IsUUID()
  variantId: string;

  @ApiProperty({
    description: 'Unidades de la talla',
    minimum: 1,
    maximum: 10,
    example: 2,
  })
  @IsInt()
  @Min(1)
  @Max(10)
  quantity: number;
}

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
  @ApiProperty({
    description: 'Tallas que se compran, sin repetir ninguna',
    type: [OrderItemRequest],
    minItems: 1,
    maxItems: 20,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(20)
  @ArrayUnique((item?: OrderItemRequest) => item?.variantId, {
    message: 'items must not repeat a variantId',
  })
  @ValidateNested({ each: true })
  @Type(() => OrderItemRequest)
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
