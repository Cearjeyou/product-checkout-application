import { IsNull, LessThanOrEqual, MoreThan, type Repository } from 'typeorm';
import type { CityEntity } from '../../../locations/infrastructure/persistence/city.entity';
import type { DepartmentEntity } from '../../../locations/infrastructure/persistence/department.entity';
import type { BaseFeeEntity } from './base-fee.entity';
import type { DeliveryFeeEntity } from './delivery-fee.entity';
import { TypeOrmFeeRepository } from './typeorm-fee.repository';

const DATE = new Date('2026-12-29T03:00:00.000Z');
const VALID_FROM = LessThanOrEqual(DATE);

describe('TypeOrmFeeRepository', () => {
  const findCity = jest.fn();
  const findDepartment = jest.fn();
  const findBaseFee = jest.fn();
  const findDeliveryFee = jest.fn();
  const repository = new TypeOrmFeeRepository(
    { findOneBy: findCity } as unknown as Repository<CityEntity>,
    {
      findOneByOrFail: findDepartment,
    } as unknown as Repository<DepartmentEntity>,
    { findOneByOrFail: findBaseFee } as unknown as Repository<BaseFeeEntity>,
    {
      findOneByOrFail: findDeliveryFee,
    } as unknown as Repository<DeliveryFeeEntity>,
  );

  it('returns the base fee and the delivery fee of the zone in force that date', async () => {
    findCity.mockResolvedValue({ id: 'city-1', departmentId: 'department-1' });
    findDepartment.mockResolvedValue({ shippingZoneId: 'zone-1' });
    findBaseFee.mockResolvedValue({ amountInCents: 300000 });
    findDeliveryFee.mockResolvedValue({ amountInCents: 800000 });

    await expect(repository.findByCityId('city-1', DATE)).resolves.toEqual({
      baseFeeInCents: 300000,
      deliveryFeeInCents: 800000,
    });
    expect(findCity).toHaveBeenCalledWith({ id: 'city-1' });
    expect(findDepartment).toHaveBeenCalledWith({ id: 'department-1' });
    expect(findBaseFee).toHaveBeenCalledWith([
      { validFrom: VALID_FROM, validTo: IsNull() },
      { validFrom: VALID_FROM, validTo: MoreThan(DATE) },
    ]);
    expect(findDeliveryFee).toHaveBeenCalledWith([
      { validFrom: VALID_FROM, validTo: IsNull(), shippingZoneId: 'zone-1' },
      {
        validFrom: VALID_FROM,
        validTo: MoreThan(DATE),
        shippingZoneId: 'zone-1',
      },
    ]);
  });

  it('returns nothing when the city does not exist', async () => {
    findCity.mockResolvedValue(null);

    await expect(
      repository.findByCityId('city-2', DATE),
    ).resolves.toBeUndefined();
  });
});
