import { err, Err, ok, Ok, Result, ResultAsync } from './result';

class ProductNotFound {
  readonly code = 'PRODUCT_NOT_FOUND';
}

class OutOfStock {
  readonly code = 'OUT_OF_STOCK';
}

const productNotFound = new ProductNotFound();
const outOfStock = new OutOfStock();

const double = (value: number) => value * 2;
const describeError = (error: OutOfStock) => `failed with ${error.code}`;

function succeedLater<T>(value: T): Promise<Result<T, never>> {
  return Promise.resolve(ok(value));
}

function failLater<E>(error: E): Promise<Result<never, E>> {
  return Promise.resolve(err(error));
}

describe('Result', () => {
  describe('ok', () => {
    it('creates a success that holds the value', () => {
      const result = ok(5);

      expect(result).toBeInstanceOf(Ok);
      expect(result.value).toBe(5);
      expect(result.isOk()).toBe(true);
      expect(result.isErr()).toBe(false);
    });
  });

  describe('err', () => {
    it('creates a failure that holds the error', () => {
      const result = err(outOfStock);

      expect(result).toBeInstanceOf(Err);
      expect(result.error).toBe(outOfStock);
      expect(result.isOk()).toBe(false);
      expect(result.isErr()).toBe(true);
    });
  });

  describe('map', () => {
    it('transforms the value of a success', () => {
      expect(ok(5).map(double)).toStrictEqual(ok(10));
    });

    it('keeps a failure and skips the function', () => {
      const transform = jest.fn(double);

      const result = err<number, OutOfStock>(outOfStock).map(transform);

      expect(result).toStrictEqual(err(outOfStock));
      expect(transform).not.toHaveBeenCalled();
    });
  });

  describe('mapErr', () => {
    it('transforms the error of a failure', () => {
      const result = err<number, OutOfStock>(outOfStock).mapErr(describeError);

      expect(result).toStrictEqual(err('failed with OUT_OF_STOCK'));
    });

    it('keeps a success and skips the function', () => {
      const transform = jest.fn(describeError);

      const result = ok<number, OutOfStock>(5).mapErr(transform);

      expect(result).toStrictEqual(ok(5));
      expect(transform).not.toHaveBeenCalled();
    });
  });

  describe('andThen', () => {
    it('passes the value of each step to the next one', () => {
      const result = ok(1)
        .andThen((value) => ok(value + 1))
        .andThen((value) => ok(value * 10));

      expect(result).toStrictEqual(ok(20));
    });

    it('stops at the first failure and skips the remaining steps', () => {
      const first = jest.fn((value: number) => ok(value + 1));
      const second = jest.fn((_value: number) => err(outOfStock));
      const third = jest.fn((value: number) => ok(value * 10));

      const result = ok(1).andThen(first).andThen(second).andThen(third);

      expect(result).toStrictEqual(err(outOfStock));
      expect(first).toHaveBeenCalledWith(1);
      expect(second).toHaveBeenCalledWith(2);
      expect(third).not.toHaveBeenCalled();
    });

    it('collects the error types of every step', () => {
      const find = (id: number): Result<number, ProductNotFound> =>
        id > 0 ? ok(id) : err(productNotFound);
      const reserve = (units: number): Result<number, OutOfStock> =>
        units < 5 ? ok(units) : err(outOfStock);

      const result: Result<number, ProductNotFound | OutOfStock> = ok(0)
        .andThen(find)
        .andThen(reserve);

      expect(result).toStrictEqual(err(productNotFound));
    });
  });

  describe('asyncAndThen', () => {
    it('continues a success with an asynchronous step', async () => {
      const result = await ok(1)
        .asyncAndThen((value) => succeedLater(value + 1))
        .toPromise();

      expect(result).toStrictEqual(ok(2));
    });

    it('keeps a failure and skips the asynchronous step', async () => {
      const step = jest.fn((value: number) => succeedLater(value + 1));

      const result = await err<number, OutOfStock>(outOfStock)
        .asyncAndThen(step)
        .toPromise();

      expect(result).toStrictEqual(err(outOfStock));
      expect(step).not.toHaveBeenCalled();
    });

    it('rejects when the step throws', async () => {
      const chain = ok(1).asyncAndThen(() => {
        throw new Error('database is down');
      });

      await expect(chain.toPromise()).rejects.toThrow('database is down');
    });
  });

  describe('match', () => {
    it('returns what the success branch returns', () => {
      const text = ok<number, OutOfStock>(5).match(
        (value) => `value ${value}`,
        (error) => `error ${error.code}`,
      );

      expect(text).toBe('value 5');
    });

    it('returns what the failure branch returns', () => {
      const text = err<number, OutOfStock>(outOfStock).match(
        (value) => `value ${value}`,
        (error) => `error ${error.code}`,
      );

      expect(text).toBe('error OUT_OF_STOCK');
    });
  });
});

describe('ResultAsync', () => {
  describe('toPromise', () => {
    it('returns the promise of the result it wraps', async () => {
      const result = await new ResultAsync(succeedLater(5)).toPromise();

      expect(result).toStrictEqual(ok(5));
    });
  });

  describe('map', () => {
    it('transforms the value of a success', async () => {
      const result = await new ResultAsync(succeedLater(5))
        .map(double)
        .toPromise();

      expect(result).toStrictEqual(ok(10));
    });

    it('keeps a failure and skips the function', async () => {
      const transform = jest.fn(double);

      const result = await new ResultAsync<number, OutOfStock>(
        failLater(outOfStock),
      )
        .map(transform)
        .toPromise();

      expect(result).toStrictEqual(err(outOfStock));
      expect(transform).not.toHaveBeenCalled();
    });
  });

  describe('mapErr', () => {
    it('transforms the error of a failure', async () => {
      const result = await new ResultAsync<number, OutOfStock>(
        failLater(outOfStock),
      )
        .mapErr(describeError)
        .toPromise();

      expect(result).toStrictEqual(err('failed with OUT_OF_STOCK'));
    });

    it('keeps a success and skips the function', async () => {
      const transform = jest.fn(describeError);

      const result = await new ResultAsync<number, OutOfStock>(succeedLater(5))
        .mapErr(transform)
        .toPromise();

      expect(result).toStrictEqual(ok(5));
      expect(transform).not.toHaveBeenCalled();
    });
  });

  describe('andThen', () => {
    it('chains synchronous and asynchronous steps', async () => {
      const result = await new ResultAsync(succeedLater(1))
        .andThen((value) => ok(value + 1))
        .andThen((value) => succeedLater(value * 10))
        .toPromise();

      expect(result).toStrictEqual(ok(20));
    });

    it('stops at the first failure and skips the remaining steps', async () => {
      const first = jest.fn((value: number) => succeedLater(value + 1));
      const second = jest.fn((_value: number) => failLater(outOfStock));
      const third = jest.fn((value: number) => ok(value * 10));
      const fourth = jest.fn((value: number) => succeedLater(value + 100));

      const result = await new ResultAsync(succeedLater(1))
        .andThen(first)
        .andThen(second)
        .andThen(third)
        .andThen(fourth)
        .toPromise();

      expect(result).toStrictEqual(err(outOfStock));
      expect(first).toHaveBeenCalledWith(1);
      expect(second).toHaveBeenCalledWith(2);
      expect(third).not.toHaveBeenCalled();
      expect(fourth).not.toHaveBeenCalled();
    });

    it('collects the error types of every step', async () => {
      const find = (id: number): Promise<Result<number, ProductNotFound>> =>
        id > 0 ? succeedLater(id) : failLater(productNotFound);
      const reserve = (units: number): Result<number, OutOfStock> =>
        units < 5 ? ok(units) : err(outOfStock);

      const result: Result<number, ProductNotFound | OutOfStock> =
        await new ResultAsync(succeedLater(9))
          .andThen(find)
          .andThen(reserve)
          .toPromise();

      expect(result).toStrictEqual(err(outOfStock));
    });

    it('rejects when a step throws', async () => {
      const chain = new ResultAsync(succeedLater(1)).andThen(() => {
        throw new Error('database is down');
      });

      await expect(chain.toPromise()).rejects.toThrow('database is down');
    });
  });

  describe('match', () => {
    it('returns what the success branch returns', async () => {
      const text = await new ResultAsync<number, OutOfStock>(
        succeedLater(5),
      ).match(
        (value) => `value ${value}`,
        (error) => `error ${error.code}`,
      );

      expect(text).toBe('value 5');
    });

    it('returns what the failure branch returns', async () => {
      const text = await new ResultAsync<number, OutOfStock>(
        failLater(outOfStock),
      ).match(
        (value) => `value ${value}`,
        (error) => `error ${error.code}`,
      );

      expect(text).toBe('error OUT_OF_STOCK');
    });
  });
});
