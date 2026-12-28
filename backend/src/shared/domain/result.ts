export type Result<T, E> = Ok<T, E> | Err<T, E>;

export class Ok<T, E> {
  constructor(readonly value: T) {}

  isOk(): this is Ok<T, E> {
    return true;
  }

  isErr(): this is Err<T, E> {
    return false;
  }

  map<U>(fn: (value: T) => U): Result<U, E> {
    return ok(fn(this.value));
  }

  mapErr<F>(_fn: (error: E) => F): Result<T, F> {
    return ok(this.value);
  }

  andThen<U, F>(fn: (value: T) => Result<U, F>): Result<U, E | F> {
    return fn(this.value);
  }

  asyncAndThen<U, F>(
    fn: (value: T) => PromiseLike<Result<U, F>>,
  ): ResultAsync<U, E | F> {
    return new ResultAsync<U, E | F>((async () => fn(this.value))());
  }

  match<A, B>(onOk: (value: T) => A, _onErr: (error: E) => B): A | B {
    return onOk(this.value);
  }
}

export class Err<T, E> {
  constructor(readonly error: E) {}

  isOk(): this is Ok<T, E> {
    return false;
  }

  isErr(): this is Err<T, E> {
    return true;
  }

  map<U>(_fn: (value: T) => U): Result<U, E> {
    return err(this.error);
  }

  mapErr<F>(fn: (error: E) => F): Result<T, F> {
    return err(fn(this.error));
  }

  andThen<U, F>(_fn: (value: T) => Result<U, F>): Result<U, E | F> {
    return err(this.error);
  }

  asyncAndThen<U, F>(
    _fn: (value: T) => PromiseLike<Result<U, F>>,
  ): ResultAsync<U, E | F> {
    return new ResultAsync<U, E | F>(Promise.resolve(err(this.error)));
  }

  match<A, B>(_onOk: (value: T) => A, onErr: (error: E) => B): A | B {
    return onErr(this.error);
  }
}

export function ok<T, E = never>(value: T): Ok<T, E> {
  return new Ok(value);
}

export function err<T = never, E = unknown>(error: E): Err<T, E> {
  return new Err(error);
}

export class ResultAsync<T, E> {
  constructor(private readonly promise: Promise<Result<T, E>>) {}

  map<U>(fn: (value: T) => U): ResultAsync<U, E> {
    return new ResultAsync(this.promise.then((result) => result.map(fn)));
  }

  mapErr<F>(fn: (error: E) => F): ResultAsync<T, F> {
    return new ResultAsync(this.promise.then((result) => result.mapErr(fn)));
  }

  andThen<U, F>(
    fn: (value: T) => Result<U, F> | PromiseLike<Result<U, F>>,
  ): ResultAsync<U, E | F> {
    return new ResultAsync<U, E | F>(
      this.promise.then((result) =>
        result.isErr() ? err(result.error) : fn(result.value),
      ),
    );
  }

  match<A, B>(onOk: (value: T) => A, onErr: (error: E) => B): Promise<A | B> {
    return this.promise.then((result) => result.match(onOk, onErr));
  }

  toPromise(): Promise<Result<T, E>> {
    return this.promise;
  }
}
