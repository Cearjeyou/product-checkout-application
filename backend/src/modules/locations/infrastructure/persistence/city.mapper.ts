import type { City } from '../../domain/city';
import type { CityEntity } from './city.entity';

export class CityMapper {
  static toDomain(entity: CityEntity): City {
    return { id: entity.id, name: entity.name };
  }
}
