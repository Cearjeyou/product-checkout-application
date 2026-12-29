import { Column, Entity, PrimaryColumn } from 'typeorm';

@Entity('cities')
export class CityEntity {
  @PrimaryColumn({ type: 'uuid' })
  id: string;

  @Column({ name: 'department_id', type: 'uuid' })
  departmentId: string;

  @Column({ type: 'text' })
  name: string;
}
