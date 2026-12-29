import { Column, Entity, PrimaryGeneratedColumn } from 'typeorm';
import type { DocumentType } from '../../domain/document-type';

@Entity('customers')
export class CustomerEntity {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ name: 'document_type', type: 'text' })
  documentType: DocumentType;

  @Column({ name: 'document_number', type: 'varchar' })
  documentNumber: string;

  @Column({ name: 'verification_digit', type: 'varchar', nullable: true })
  verificationDigit: string | null;

  @Column({ name: 'first_name', type: 'varchar', nullable: true })
  firstName: string | null;

  @Column({ name: 'last_name', type: 'varchar', nullable: true })
  lastName: string | null;

  @Column({ name: 'business_name', type: 'varchar', nullable: true })
  businessName: string | null;

  @Column({ type: 'varchar' })
  email: string;

  @Column({ type: 'varchar' })
  phone: string;

  @Column({ name: 'updated_at', type: 'timestamptz' })
  updatedAt: Date;
}
