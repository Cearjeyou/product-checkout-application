import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { DeliveryStatus } from '../../domain/delivery-status';

@Entity('deliveries')
export class DeliveryEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'order_id', type: 'uuid' })
  orderId: string;

  @Column({ name: 'city_id', type: 'uuid' })
  cityId: string;

  @Column({ name: 'recipient_name', type: 'text' })
  recipientName: string;

  @Column({ name: 'recipient_phone', type: 'varchar' })
  recipientPhone: string;

  @Column({ name: 'address_line', type: 'varchar' })
  addressLine: string;

  @Column({ name: 'additional_details', type: 'varchar', nullable: true })
  additionalDetails: string | null;

  @Column({ type: 'text' })
  status: DeliveryStatus;

  @Column({ name: 'assigned_at', type: 'timestamptz', nullable: true })
  assignedAt: Date | null;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
