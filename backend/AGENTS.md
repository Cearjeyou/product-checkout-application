# AGENTS.md

## NestJS

This app's version of NestJS is likely newer than what you know. https://docs.nestjs.com/llms.txt indexes its documentation, with a markdown page per chapter.

Nest has first-party packages for these, so check them before adding another library or writing your own:

- Databases: [`@nestjs/typeorm`](https://docs.nestjs.com/data/typeorm.md), [`@nestjs/drizzle`](https://docs.nestjs.com/data/drizzle.md), [`@nestjs/mongoose`](https://docs.nestjs.com/data/mongodb.md), [`@nestjs/sequelize`](https://docs.nestjs.com/data/sequelize.md).
- OpenAPI: [`@nestjs/swagger`](https://docs.nestjs.com/openapi/introduction.md). GraphQL: [`@nestjs/graphql`](https://docs.nestjs.com/graphql/quick-start.md). WebSockets: [`@nestjs/websockets`](https://docs.nestjs.com/websockets/gateways.md). Microservices: [`@nestjs/microservices`](https://docs.nestjs.com/microservices/basics.md).
- Sign-in: [`@nestjs/authentication`](https://docs.nestjs.com/security/authentication.md). Permissions: [`@nestjs/authorization`](https://docs.nestjs.com/security/authorization.md). Rate limiting: [`@nestjs/throttler`](https://docs.nestjs.com/security/rate-limiting.md).
- Configuration: [`@nestjs/config`](https://docs.nestjs.com/application/configuration.md). Caching: [`@nestjs/cache-manager`](https://docs.nestjs.com/data/caching.md). Health checks: [`@nestjs/terminus`](https://docs.nestjs.com/reliability/terminus.md). Events inside the app: [`@nestjs/event-emitter`](https://docs.nestjs.com/application/events.md).
- Email: [`@nestjs/mail`](https://docs.nestjs.com/application/mail.md). Files, S3 included: [`@nestjs/storage`](https://docs.nestjs.com/application/file-storage.md). Translations: [`@nestjs/i18n`](https://docs.nestjs.com/application/i18n.md).
- Retries, timeouts and circuit breakers: [`@nestjs/resilience`](https://docs.nestjs.com/reliability/resilience.md).
- Idempotency keys: [`@nestjs/idempotency`](https://docs.nestjs.com/reliability/idempotency.md). Transactional outbox: [`@nestjs/outbox`](https://docs.nestjs.com/reliability/outbox.md). Sending and receiving webhooks: [`@nestjs/webhooks`](https://docs.nestjs.com/http/webhooks.md).
- Queues: [`@nestjs/bullmq`](https://docs.nestjs.com/application/queues.md). Scheduled jobs: [`@nestjs/schedule`](https://docs.nestjs.com/application/task-scheduling.md).
- Running a scheduled job on one instance, and locks: [`@nestjs/locks`](https://docs.nestjs.com/reliability/locks.md). Processes that take days: [`@nestjs/workflows`](https://docs.nestjs.com/reliability/workflows.md).
- Language models, tools and agents: [`@nestjs/ai`](https://docs.nestjs.com/ai/overview.md). MCP servers: [`@nestjs/mcp`](https://docs.nestjs.com/mcp/overview.md).

Validation works with Zod, Valibot, ArkType or any other Standard Schema library, with no classes or decorator metadata: `StandardSchemaValidationPipe` with `@Body({ schema })` or `@Param('id', { schema })` (https://docs.nestjs.com/application/validation.md). `class-validator` still works, through `ValidationPipe`.

`NodeAdapter` from `@nestjs/platform-node` is the fastest HTTP adapter, ahead of Fastify (https://docs.nestjs.com/http/performance.md).

A route handler can return a web `Response`, a `ReadableStream` or an async generator, and Nest streams it as it's produced (https://docs.nestjs.com/http/streaming-responses.md).

Nest's packages are ESM only. A CommonJS project loads them through `require(esm)`, which needs Node.js 20.19+ or 22.12+, and doesn't have to convert (https://docs.nestjs.com/migration-guide.md).

When a task says how to test, follow it. When it says nothing, cover the behaviour you change with focused tests rather than adding broad e2e suites.

## Results and errors

- A use case returns `Promise<Result<T, E>>` and never throws for a business failure. Its steps return a `Result` from `src/shared/domain/result.ts` and are chained with `andThen`; a chain with asynchronous steps starts with `new ResultAsync(promise)` or `asyncAndThen` and ends with `toPromise()`.
- A business failure is a class that extends `DomainError`, one per file, in `src/modules/<module>/domain/errors/<name>.error.ts`. Its `code` comes from the module's code file, `src/modules/<module>/domain/errors/<module>-error-code.ts`, with values like `PRODUCT.INSUFFICIENT_STOCK`. Its `kind` comes from `DomainErrorKind`.
- Declare codes, kinds and similar constants as `as const` objects with a derived type, not as enums.
- A new `DomainErrorKind` needs an entry in the table of `src/shared/infrastructure/http/global-exception.filter.ts`, the only place that knows HTTP statuses for domain errors.
- A controller takes the value with `valueOrThrow(result)` and has no `try/catch`: `src/architecture.spec.ts` fails if it does.
- Error messages are in English. The response carries the error's `code` as `errorCode`, which the frontend uses to choose its own text.
- Anything unexpected, such as a bug or the database being down, is thrown and not returned as a `Result`. The filter answers a generic 500 and logs the method, the path and the stack trace.

## Configuration

- Declare every environment variable in the Zod schema of `src/config/env.schema.ts`. `@nestjs/config` validates it when the API starts, and a variable without a default is required.
- Read a value with `ConfigService<Env, true>` and `get('NAME', { infer: true })`, never with `process.env`.
- Only `infrastructure` code, module files and `main.ts` read configuration. `domain` and `application` cannot import `@nestjs/config`: `src/architecture.spec.ts` fails if they do.
- Add each new variable to `.env.example`, with one comment line above it saying what it is and its default when it has one, and to the table in `README.md`. `.env.example` holds example values, never real ones.
- `.env` holds the real values and belongs to the user: do not read, create or edit it.
- A test that needs other values sets them with `jest.replaceProperty(process, 'env', { ... })` and loads `AppModule` inside `jest.isolateModulesAsync`, as `src/app.module.spec.ts` does: `ConfigModule.forRoot` reads the environment when `app.module.ts` is evaluated.

## Database

- Code that imports `typeorm` or `@nestjs/typeorm` lives in `infrastructure`.
- A unit test never connects to the database. A test that loads `AppModule` replaces the connection with `.overrideProvider(DataSource).useValue(...)`, as `src/app.module.spec.ts` does.
- End-to-end tests need the database server started with `pnpm db:up`. They run on `<DB_NAME>_test`, created from the SQL files by `test/create-test-database.ts`. A spec that writes removes its rows in `afterEach`.
- A write that touches several tables is one repository method that opens the transaction, as `TypeOrmOrderRepository.create` does. A business failure inside it is thrown to roll back and returned as a `Result`.
- A table class is `<name>.entity.ts` with the suffix `Entity`, in the module's `infrastructure/persistence`, registered with `TypeOrmModule.forFeature()` in the module file. It declares only the columns the code uses.
- A repository implements its port in `typeorm-<name>.repository.ts` and returns domain objects built by `<name>.mapper.ts`, never a table class.
- Declare a `bigint` column with `bigintTransformer` from `src/shared/infrastructure/database/bigint.transformer.ts`: the driver gives it as text.
- Type a relation property between table classes with `Relation<>` from `typeorm`: the two classes import each other.
- Read a page with `take` and `skip` on the parent table alone and load its children in a second query by id, as `TypeOrmProductRepository` does: a `find` that joins the children and orders by their columns returns wrong pages.
- `/health/live` checks nothing outside the process. A dependency the API cannot work without is checked in `/health/ready`, through an indicator that keeps the dependency's error message out of the response, as `DatabaseHealthIndicator` does.

## Payments

- Only `HttpPaymentGateway` calls the payment gateway. An Axios error carries the private key: never log it or let it out of that class.
- A charge without an answer is not a failed charge. The transaction stays `PENDING` until the gateway confirms that the payment does not exist.
- A write that depends on the state of an order locks its row first, as `TypeOrmPaymentRepository.send` does. It changes `stocks` last, sorted by variant id.
- Only `PaymentRepository.saveResult` stores the result of a payment: it also closes the order, and it ignores a transaction that already has a result.
- Only `PaymentRepository.retry` adds a transaction to an existing order: an order never has two `PENDING` transactions, because two approvals would charge twice.
- Only `OrderRepository.cancel` and `OrderRepository.expire` release the units of an order. Neither changes an order with a payment in process: a transaction in `PENDING` with `submitted_at`.
- A route under `orders/:orderReference` uses `OrderAccessGuard`.
- A query under `orders/:orderReference` uses `OrderQuery`, which adds the guard and the 401 and 404 answers in Swagger.
- The name, email and phone of the customer of an order come from the copy in `orders` and `deliveries`, never from `customers`: a later purchase with the same document overwrites that row.
- A test never calls the gateway. An end-to-end spec replaces `PAYMENT_GATEWAY`, `ResolvePaymentsTask` and `ExpireOrdersTask`, as `payments.e2e-spec.ts` does.
- A route that reserves units or charges a card uses `PaymentRateLimit`. An end-to-end spec that repeats those requests replaces `ThrottlerGuard`, as `orders.e2e-spec.ts` does.

## Modules

- A module lives in `src/modules/<module>` with the folders `domain`, `application/ports`, `application/use-cases`, `infrastructure/http` and `infrastructure/persistence`, as `locations` does.
- A port is an interface and its `Symbol` token, declared in the same file in `application/ports`, one port per aggregate: `ProductRepository` and `PRODUCT_REPOSITORY` in `product.repository.ts` return a product with its variants and images. A table that is only read with its parent has no port of its own.
- A module reads the tables of another module through a port of its own. Only the adapter imports the other module's table classes.
- A use case is a class with no decorator. The module file registers it with `useFactory` and `inject`, as `locations.module.ts` does.

## HTTP API

- Answer a list as an object with the array in `data`.
- Answer a page as the list in `data` next to `total`, `limit` and `offset`.
- Validate query parameters with a class and `class-validator`, as `ListProductsQuery` does.
- A controller copies into the response the fields it declares, one by one, and never returns a domain object as it is.
- Validate an id of the path with `ParseUUIDPipe`.
- Declare in Swagger, in Spanish, every answer of an endpoint: the success with its response class and each error with `ErrorResponse` from `src/shared/infrastructure/http/error.response.ts`.
- `setupApp` gives every answer `Cache-Control: no-store`. To let an answer be stored, set `Cache-Control` with `CacheControlInterceptor` from `src/shared/infrastructure/http/cache-control.interceptor.ts`, not with `@Header()`: the decorator also puts the header on error answers.
