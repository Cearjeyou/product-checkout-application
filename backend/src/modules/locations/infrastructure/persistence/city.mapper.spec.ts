import { CityEntity } from './city.entity';
import { CityMapper } from './city.mapper';

describe('CityMapper', () => {
  it('turns a row of cities into a city of the domain, without its department', () => {
    const entity = new CityEntity();
    entity.id = '019b6a2e-0000-7000-8000-000000005001';
    entity.departmentId = '019b6a2e-0000-7000-8000-000000000005';
    entity.name = 'Medellín';

    expect(CityMapper.toDomain(entity)).toEqual({
      id: '019b6a2e-0000-7000-8000-000000005001',
      name: 'Medellín',
    });
  });
});
