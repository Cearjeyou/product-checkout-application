import { ApiProperty } from '@nestjs/swagger';
import { DeliveryStatus } from '../../domain/delivery-status';

export class OrderDeliveryResponse {
  @ApiProperty({
    description:
      'Estado de la entrega. ASSIGNED cuando la orden se paga y CANCELLED cuando se cancela o vence',
    enum: Object.values(DeliveryStatus),
    example: DeliveryStatus.Pending,
  })
  status: DeliveryStatus;

  @ApiProperty({
    description: 'Nombre o razón social de quien recibe',
    example: 'Ana Pérez',
  })
  recipientName: string;

  @ApiProperty({
    description: 'Teléfono de quien recibe, en formato internacional E.164',
    example: '+573001234567',
  })
  recipientPhone: string;

  @ApiProperty({ description: 'Departamento', example: 'Antioquia' })
  department: string;

  @ApiProperty({ description: 'Ciudad', example: 'Medellín' })
  city: string;

  @ApiProperty({ description: 'Dirección', example: 'Calle 10 # 20-30' })
  addressLine: string;

  @ApiProperty({
    description: 'Indicaciones adicionales',
    type: String,
    nullable: true,
    example: 'Apto 301',
  })
  additionalDetails: string | null;

  @ApiProperty({
    description: 'Momento en que se asignó la entrega',
    type: Date,
    nullable: true,
    example: null,
  })
  assignedAt: Date | null;
}
