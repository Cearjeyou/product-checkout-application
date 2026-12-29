import { getMetadataArgsStorage } from 'typeorm';
import { OrderEntity } from './order.entity';
import { TransactionEntity } from './transaction.entity';

describe('relation between a transaction and its order', () => {
  it('joins the transaction to its order through order_id', () => {
    const { relations, joinColumns } = getMetadataArgsStorage();
    const [relation] = relations.filter(
      ({ target, propertyName }) =>
        target === TransactionEntity && propertyName === 'order',
    );

    expect((relation.type as () => unknown)()).toBe(OrderEntity);
    expect(
      joinColumns.find(({ target }) => target === TransactionEntity),
    ).toMatchObject({ propertyName: 'order', name: 'order_id' });
  });
});
