import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, LessThanOrEqual, MoreThan, Repository } from 'typeorm';
import { CityEntity } from '../../../locations/infrastructure/persistence/city.entity';
import { DepartmentEntity } from '../../../locations/infrastructure/persistence/department.entity';
import type { FeeRepository } from '../../application/ports/fee.repository';
import type { OrderFees } from '../../domain/order-fees';
import { BaseFeeEntity } from './base-fee.entity';
import { DeliveryFeeEntity } from './delivery-fee.entity';

@Injectable()
export class TypeOrmFeeRepository implements FeeRepository {
  constructor(
    @InjectRepository(CityEntity)
    private readonly cities: Repository<CityEntity>,
    @InjectRepository(DepartmentEntity)
    private readonly departments: Repository<DepartmentEntity>,
    @InjectRepository(BaseFeeEntity)
    private readonly baseFees: Repository<BaseFeeEntity>,
    @InjectRepository(DeliveryFeeEntity)
    private readonly deliveryFees: Repository<DeliveryFeeEntity>,
  ) {}

  async findByCityId(
    cityId: string,
    date: Date,
  ): Promise<OrderFees | undefined> {
    const city = await this.cities.findOneBy({ id: cityId });

    if (!city) {
      return undefined;
    }

    const { shippingZoneId } = await this.departments.findOneByOrFail({
      id: city.departmentId,
    });
    const [baseFee, deliveryFee] = await Promise.all([
      this.baseFees.findOneByOrFail(inForce(date)),
      this.deliveryFees.findOneByOrFail(
        inForce(date).map((period) => ({ ...period, shippingZoneId })),
      ),
    ]);

    return {
      baseFeeInCents: baseFee.amountInCents,
      deliveryFeeInCents: deliveryFee.amountInCents,
    };
  }
}

function inForce(date: Date) {
  const validFrom = LessThanOrEqual(date);

  return [
    { validFrom, validTo: IsNull() },
    { validFrom, validTo: MoreThan(date) },
  ];
}
