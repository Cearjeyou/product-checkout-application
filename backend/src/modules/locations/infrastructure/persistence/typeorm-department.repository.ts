import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { DepartmentRepository } from '../../application/ports/department.repository';
import type { Department } from '../../domain/department';
import { DepartmentEntity } from './department.entity';
import { DepartmentMapper } from './department.mapper';

@Injectable()
export class TypeOrmDepartmentRepository implements DepartmentRepository {
  constructor(
    @InjectRepository(DepartmentEntity)
    private readonly repository: Repository<DepartmentEntity>,
  ) {}

  async findAll(): Promise<Department[]> {
    const entities = await this.repository.find({ order: { name: 'ASC' } });

    return entities.map((entity) => DepartmentMapper.toDomain(entity));
  }

  existsById(id: string): Promise<boolean> {
    return this.repository.existsBy({ id });
  }
}
