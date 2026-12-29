import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import type { CityRepository } from '../../application/ports/city.repository';
import type { City } from '../../domain/city';
import { CityEntity } from './city.entity';
import { CityMapper } from './city.mapper';

@Injectable()
export class TypeOrmCityRepository implements CityRepository {
  constructor(
    @InjectRepository(CityEntity)
    private readonly repository: Repository<CityEntity>,
  ) {}

  async findByDepartmentId(departmentId: string): Promise<City[]> {
    const entities = await this.repository.find({
      where: { departmentId },
      order: { name: 'ASC' },
    });

    return entities.map((entity) => CityMapper.toDomain(entity));
  }
}
