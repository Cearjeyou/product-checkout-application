# Backend

API del proyecto, construida con NestJS 12 sobre Express y TypeScript.

## Requisitos

- [pnpm](https://pnpm.io) 12. El campo `packageManager` de `package.json` fija la versión 12.11.2.
- Node.js 24.24.0, la versión fijada en `.nvmrc`. Un gestor de versiones como [fnm](https://github.com/Schniz/fnm) o [nvm](https://github.com/nvm-sh/nvm) la instala y la activa a partir de ese archivo.
- [Docker](https://www.docker.com) con Docker Compose, para la base de datos local.

## Instalación

```bash
pnpm install
```

## Ejecución

| Comando           | Qué hace                                              |
| ----------------- | ----------------------------------------------------- |
| `pnpm start:dev`  | Levanta la API y la reinicia cuando cambia un archivo |
| `pnpm build`      | Compila el proyecto en `dist/`                        |
| `pnpm start:prod` | Ejecuta la versión compilada                          |

La API escucha en el puerto de la variable `PORT`, descrita en [Configuración](#configuración).

Al arrancar se conecta a la base de datos. Si no lo consigue tras diez intentos, no arranca.

## Configuración

La API toma su configuración de las variables de entorno y del archivo `.env` de esta carpeta, que se crea a partir del ejemplo:

```bash
cp .env.example .env
```

| Variable                           | Obligatoria | Valor por defecto | Qué es                                                                               |
| ---------------------------------- | ----------- | ----------------- | ------------------------------------------------------------------------------------ |
| `PORT`                             | No          | `3000`            | Puerto en el que escucha la API                                                      |
| `TRUSTED_PROXIES`                  | No          | `0`               | Proxies delante de la API que agregan la dirección del cliente                       |
| `DB_HOST`                          | Sí          |                   | Host del servidor de PostgreSQL                                                      |
| `DB_PORT`                          | Sí          |                   | Puerto del servidor de PostgreSQL                                                    |
| `DB_NAME`                          | Sí          |                   | Nombre de la base de datos                                                           |
| `DB_USER`                          | Sí          |                   | Usuario con el que se conecta la API                                                 |
| `DB_PASSWORD`                      | Sí          |                   | Contraseña de ese usuario                                                            |
| `DB_SSL`                           | No          | `false`           | Si es `true`, cifra la conexión y verifica el certificado del servidor               |
| `PRODUCT_IMAGES_BASE_URL`          | Sí          |                   | URL base desde la que se sirven las imágenes de los productos                        |
| `ORDER_EXPIRATION_MINUTES`         | Sí          |                   | Minutos que una orden sin pagar conserva reservadas sus unidades                     |
| `ORDER_ACCESS_TOKEN_SECRET`        | Sí          |                   | Secreto con el que se firma el token de acceso de cada orden, de 32 caracteres o más |
| `PAYMENT_GATEWAY_BASE_URL`         | Sí          |                   | URL base de la API de la pasarela de pago, en su ambiente de sandbox. Solo HTTPS     |
| `PAYMENT_GATEWAY_PUBLIC_KEY`       | Sí          |                   | Llave pública con la que la API consulta los contratos de la pasarela                |
| `PAYMENT_GATEWAY_PRIVATE_KEY`      | Sí          |                   | Llave privada con la que la API envía los pagos                                      |
| `PAYMENT_GATEWAY_INTEGRITY_SECRET` | Sí          |                   | Secreto con el que se firman la referencia y el monto de cada pago                   |

`src/config/env.schema.ts` declara cada variable y sus reglas. La API las valida al arrancar: si una no es válida o falta una obligatoria, no arranca y el error nombra la variable sin mostrar su valor.

## Seguridad de las respuestas

Todas las respuestas llevan las cabeceras de seguridad de NestJS y `Cache-Control: no-store`. Las listas de departamentos y ciudades reemplazan esa última por su propia caché.

Cada dirección IP puede hacer 120 solicitudes por minuto a cada ruta, y 10 a las que crean una orden, crean una transacción o envían un pago. Al pasarse, la API responde 429 y la cabecera `Retry-After` dice cuántos segundos esperar. Las rutas de salud no tienen límite. La cuenta se lleva en la memoria del proceso.

La API toma la dirección IP de la cabecera `X-Forwarded-For`, contando desde el final tantos proxies como diga `TRUSTED_PROXIES`.

## Base de datos

La API usa PostgreSQL 18. Estos comandos crean y preparan una base de datos local en un contenedor de Docker, con los valores `DB_*` del archivo `.env`:

| Comando           | Qué hace                                                                |
| ----------------- | ----------------------------------------------------------------------- |
| `pnpm db:up`      | Levanta PostgreSQL y espera a que acepte conexiones                     |
| `pnpm db:migrate` | Aplica las migraciones pendientes de `database/migrations`              |
| `pnpm db:seed`    | Carga los datos iniciales de `database/seed`. Solo inserta lo que falta |
| `pnpm db:down`    | Detiene PostgreSQL. Los datos se conservan                              |

Las migraciones y los datos iniciales están descritos en [database/README.md](../database/README.md).

## Chequeos de salud

| Ruta                | Qué responde                                                                                                                |
| ------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `GET /health/live`  | 200 mientras el proceso está en ejecución. No consulta la base de datos                                                     |
| `GET /health/ready` | 200 si la base de datos responde y 503 si no. El error de la base de datos queda en el log del servidor, no en la respuesta |

## Departamentos y ciudades

| Ruta                                 | Qué responde                                                                                                                                                               |
| ------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/departments`            | 200 con los departamentos, ordenados por nombre                                                                                                                            |
| `GET /api/v1/departments/:id/cities` | 200 con las ciudades del departamento, ordenadas por nombre. 400 si `:id` no es un UUID y 404, con el código `LOCATION.DEPARTMENT_NOT_FOUND`, si el departamento no existe |

Cada lista llega dentro de `data` y sus elementos tienen `id` y `name`. Las respuestas 200 llevan la cabecera `Cache-Control: public, max-age=3600`.

## Productos

| Ruta                       | Qué responde                                                                                                                       |
| -------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/products`     | 200 con una página de los productos que se venden, ordenados por nombre. 400 si `limit` u `offset` no son válidos                  |
| `GET /api/v1/products/:id` | 200 con el producto. 400 si `:id` no es un UUID y 404, con el código `PRODUCT.NOT_FOUND`, si el producto no existe o está inactivo |

La lista acepta `limit`, de 1 a 100 y 20 por defecto, y `offset`, desde 0. Responde los productos en `data` junto con `total`, `limit` y `offset`.

| Campo                         | Lista                                           | Detalle                                                            | Qué es                                                                       |
| ----------------------------- | ----------------------------------------------- | ------------------------------------------------------------------ | ---------------------------------------------------------------------------- |
| `id`, `name`                  | Sí                                              | Sí                                                                 | Identificador y nombre                                                       |
| `description`                 | No                                              | Sí                                                                 | Descripción                                                                  |
| `priceInCents`, `currency`    | Sí                                              | Sí                                                                 | Precio en centavos, como número, y su moneda                                 |
| `availableUnits`, `isSoldOut` | Sí                                              | Sí                                                                 | Unidades disponibles sumando todas las tallas, y si el producto está agotado |
| `images`                      | Sí                                              | Sí                                                                 | Imágenes en orden, cada una con `url`, `altText`, `width` y `height`         |
| `variants`                    | Solo las tallas con unidades, con `id` y `size` | Todas las tallas, con `id`, `size`, `availableUnits` e `isSoldOut` | Tallas ordenadas                                                             |

Las unidades disponibles de una talla son las que hay en inventario menos las reservadas por órdenes pendientes.

La `url` de una imagen une `PRODUCT_IMAGES_BASE_URL` con la clave que guarda la base de datos, como `products/<uuid>.webp`. Los archivos están en un bucket privado de Amazon S3 y los sirve Amazon CloudFront: esa variable lleva el dominio de la distribución.

## Cotizaciones

`POST /api/v1/quotes` calcula el total de una compra antes de crear la orden. Recibe las tallas (`items`, con `variantId` y `quantity`) y la ciudad (`cityId`), con los mismos límites que una orden. Responde 200 con cada talla, el subtotal, la tarifa base, la tarifa de envío de la zona de la ciudad, el total y la moneda.

No guarda nada, no reserva unidades y no comprueba que alcancen. La orden calcula sus montos con las mismas reglas.

| Respuesta | Cuándo                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| 400       | Los datos no son válidos                                                                                                  |
| 404       | Una talla no existe o su producto no se vende (`ORDER.VARIANT_NOT_FOUND`), o la ciudad no existe (`ORDER.CITY_NOT_FOUND`) |

## Órdenes

`POST /api/v1/orders` crea una orden con sus tallas, su cliente y su entrega, reserva las unidades y crea la transacción con la que se paga, en estado `PENDING`. Responde 201 con el número de la orden y el de la transacción, los montos, la hora límite para pagar y el token de acceso de la orden (`accessToken`).

La cabecera `Idempotency-Key` es obligatoria y lleva un UUID por compra. Repetir la solicitud con la misma clave devuelve la orden que ya existe.

| Respuesta | Cuándo                                                                                                                    |
| --------- | ------------------------------------------------------------------------------------------------------------------------- |
| 400       | Los datos no son válidos, o la solicitud incluye un campo que no existe, como un monto o un dato de tarjeta               |
| 404       | Una talla no existe o su producto no se vende (`ORDER.VARIANT_NOT_FOUND`), o la ciudad no existe (`ORDER.CITY_NOT_FOUND`) |
| 409       | Una talla no tiene unidades suficientes (`ORDER.INSUFFICIENT_STOCK`)                                                      |
| 422       | La clave ya se usó con otra solicitud (`ORDER.IDEMPOTENCY_KEY_REUSED`)                                                    |

Tres rutas consultan una orden. Exigen la cabecera `Authorization: Bearer` con el `accessToken` de la orden:

| Ruta                                          | Qué responde                                                                                                                     |
| --------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `GET /api/v1/orders/:orderReference`          | 200 con el estado, los montos, la hora límite para pagar, las tallas (`items`) y la última transacción de la orden               |
| `GET /api/v1/orders/:orderReference/customer` | 200 con el nombre, el documento, el correo y el teléfono del cliente. Del número de documento solo se ven los últimos caracteres |
| `GET /api/v1/orders/:orderReference/delivery` | 200 con el estado de la entrega, quien recibe, el departamento, la ciudad y la dirección                                         |

El nombre, el correo y el teléfono son los que se escribieron en esa orden, aunque el cliente haya usado otros en otra compra. Las respuestas 200 llevan la cabecera `Cache-Control: no-store`.

| Respuesta | Cuándo                                          |
| --------- | ----------------------------------------------- |
| 401       | Falta el token de acceso o no es el de la orden |
| 404       | La orden no existe (`ORDER.NOT_FOUND`)          |

`POST /api/v1/orders/:orderReference/cancellation` cancela una orden pendiente. Exige la cabecera `Authorization: Bearer` con el `accessToken` de la orden. Responde 200 con el número (`reference`) y el estado (`status`) de la orden. Repetir la solicitud responde lo mismo y no cambia nada.

Al cancelar, la orden y la entrega quedan en `CANCELLED`, igual que la transacción que no se envió, y las unidades de cada talla dejan de estar reservadas. Se aplica todo o nada.

| Respuesta | Cuándo                                                                                                     |
| --------- | ---------------------------------------------------------------------------------------------------------- |
| 401       | Falta el token de acceso o no es el de la orden                                                            |
| 409       | La orden ya se pagó o venció (`ORDER.NOT_CANCELLABLE`), o tiene un pago en proceso (`PAYMENT.IN_PROGRESS`) |

Una tarea busca cada minuto las órdenes pendientes que superaron su hora límite, hasta 50 por vuelta. Cada una queda en `EXPIRED`, y su entrega, su transacción y sus unidades cambian igual que al cancelar. Una orden con un pago en proceso no vence mientras no llegue el resultado. Si una orden falla, no cambia nada en ella, el log del servidor guarda un error con su número y las demás vencen.

Swagger documenta las rutas en `/api/docs`.

## Pagos

`GET /api/v1/payment-gateway` devuelve la dirección (`url`) y la llave pública (`publicKey`) de la pasarela, y la llave con la que se cifra la tarjeta (`encryptionKey`). Con ellas el navegador le envía la tarjeta cifrada a la pasarela, sin pasar por esta API. Responde 503, con el código `PAYMENT.ENCRYPTION_KEY_UNAVAILABLE`, si la pasarela no entrega la llave de cifrado.

`GET /api/v1/payment-contracts` devuelve los dos contratos de la pasarela que el comprador acepta antes de pagar: los términos (`terms`) y el tratamiento de datos (`personalData`), cada uno con la dirección del documento (`url`) y el token que se envía con el pago (`token`). Responde 503, con el código `PAYMENT.CONTRACTS_UNAVAILABLE`, si la pasarela no los entrega.

| Ruta                                                                             | Qué hace                                                                                       |
| -------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- |
| `POST /api/v1/orders/:orderReference/transactions`                               | Crea un nuevo intento de pago. Responde 201 con la transacción, en `PENDING`                   |
| `POST /api/v1/orders/:orderReference/transactions/:transactionReference/payment` | Envía el pago a la pasarela. Responde 200 con la transacción, en `PENDING` mientras se procesa |
| `GET /api/v1/orders/:orderReference/transactions/:transactionReference`          | 200 con el estado de la transacción (`status`) y el de su orden (`orderStatus`)                |

Las tres exigen la cabecera `Authorization: Bearer` con el `accessToken` de la orden. La tarjeta no pasa por la API: el pago recibe el token que da la pasarela, las cuotas y los tokens de los dos contratos que aceptó el comprador. Ninguno se guarda.

Un nuevo intento solo se crea si la orden está pendiente, no ha vencido y no tiene otra transacción en `PENDING`, enviada o no. Cobra el total de la orden y no cambia su hora límite. La cabecera `Idempotency-Key` lleva un UUID por intento: repetir la solicitud con la misma clave devuelve la transacción que ya existe.

| Respuesta | Cuándo                                                                                                                                                                       |
| --------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 400       | Los datos no son válidos, o falta la cabecera `Idempotency-Key`                                                                                                              |
| 401       | Falta el token de acceso o no es el de la orden                                                                                                                              |
| 404       | La transacción no es de la orden (`PAYMENT.TRANSACTION_NOT_FOUND`)                                                                                                           |
| 409       | El pago ya se envió (`PAYMENT.ALREADY_SENT`), la orden tiene otro pago en curso (`PAYMENT.IN_PROGRESS`), o la orden no está pendiente o venció (`PAYMENT.ORDER_NOT_PAYABLE`) |
| 422       | La clave ya se usó con otra solicitud (`ORDER.IDEMPOTENCY_KEY_REUSED`)                                                                                                       |
| 503       | La pasarela no respondió (`PAYMENT.GATEWAY_UNAVAILABLE`)                                                                                                                     |

Una tarea pregunta a la pasarela cada 3 segundos por los pagos enviados que no tienen resultado. Si la pasarela no respondió al cobrar, la tarea busca el pago por el número de la transacción: si existe, guarda su estado, y si no aparece a los 2 minutos, la transacción queda en `ERROR`.

El resultado de un pago se guarda junto con lo que cambia en la compra, todo o nada:

| Resultado                                             | Qué cambia                                                                                                                        |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Aprobado                                              | La orden queda `PAID` y la entrega `ASSIGNED`. Las unidades de cada talla salen del inventario y de las reservadas                |
| Rechazado o con error                                 | Solo la transacción. La orden sigue `PENDING` con sus unidades reservadas                                                         |
| Aprobado, con la orden vencida, cancelada o ya pagada | Solo la transacción. El log del servidor guarda un error con el número de la transacción y el de la orden, para devolver el cobro |

## Resultados y errores

Los casos de uso siguen Railway Oriented Programming: cada paso devuelve un resultado en lugar de lanzar una excepción, y un fallo salta los pasos que quedan.

| Pieza                   | Archivo                                                     | Qué hace                                                                                                                                                                                     |
| ----------------------- | ----------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `Result`                | `src/shared/domain/result.ts`                               | Es un éxito (`ok`) o un fallo (`err`). `andThen` encadena pasos y se detiene en el primer fallo. `ResultAsync` encadena pasos asíncronos y `toPromise()` entrega la promesa con el resultado |
| `DomainError`           | `src/shared/domain/domain-error.ts`                         | Clase base de los errores de dominio. Cada error tiene un código (`code`) y una categoría (`kind`)                                                                                           |
| `DomainErrorKind`       | `src/shared/domain/domain-error-kind.ts`                    | Las categorías: `not_found`, `conflict`, `invalid`, `unprocessable` y `unavailable`                                                                                                          |
| `valueOrThrow`          | `src/shared/infrastructure/http/value-or-throw.ts`          | Devuelve el valor de un resultado o lanza su error de dominio. Es lo que llama un controlador                                                                                                |
| `GlobalExceptionFilter` | `src/shared/infrastructure/http/global-exception.filter.ts` | Convierte en respuesta HTTP todo lo que se lanza al atender una petición                                                                                                                     |

`GlobalExceptionFilter` es el único lugar que traduce errores a HTTP:

| Qué se lanza                                              | Respuesta                                   |
| --------------------------------------------------------- | ------------------------------------------- |
| Un error de dominio de categoría `not_found`              | 404, con el código del error en `errorCode` |
| Un error de dominio de categoría `conflict`               | 409, con el código del error en `errorCode` |
| Un error de dominio de categoría `invalid`                | 400, con el código del error en `errorCode` |
| Un error de dominio de categoría `unprocessable`          | 422, con el código del error en `errorCode` |
| Un error de dominio de categoría `unavailable`            | 503, con el código del error en `errorCode` |
| Una excepción HTTP de NestJS, como un error de validación | La de NestJS, sin cambios                   |
| Cualquier otro error                                      | 500 con el mensaje `Internal server error`  |

Todas las respuestas de error tienen los campos `message`, `error` y `statusCode`, con los mensajes en inglés. En un error de validación, `message` es una lista con un texto por cada regla incumplida. Por ejemplo, la respuesta de un error de dominio:

```json
{
  "message": "Only 2 units left",
  "error": "Conflict",
  "statusCode": 409,
  "errorCode": "PRODUCT.INSUFFICIENT_STOCK"
}
```

De un error inesperado, el log del servidor guarda el método, la ruta sin sus parámetros y la traza. La respuesta no los incluye.

## Pruebas

| Comando           | Qué hace                                                                                                              |
| ----------------- | --------------------------------------------------------------------------------------------------------------------- |
| `pnpm test`       | Ejecuta las pruebas unitarias, que están junto al código en `src/`, y mide la cobertura                               |
| `pnpm test:watch` | Ejecuta las pruebas unitarias cada vez que cambia un archivo, sin medir la cobertura                                  |
| `pnpm test:e2e`   | Ejecuta las pruebas de extremo a extremo, que están en `test/`. Necesitan la base de datos levantada con `pnpm db:up` |

Las pruebas de extremo a extremo corren en una base de datos propia, con el nombre de `DB_NAME` y el sufijo `_test`, que se crea de nuevo en cada ejecución.

`pnpm test` falla si la cobertura global de líneas, sentencias, funciones o ramas es menor de 80%. El reporte navegable queda en `coverage/index.html`.

La prueba `src/architecture.spec.ts` comprueba que las capas `domain` y `application` solo importan archivos de esas capas, sin el framework ni librerías externas, y que ningún controlador usa `try/catch`.

## Calidad del código

| Comando             | Qué hace                                            |
| ------------------- | --------------------------------------------------- |
| `pnpm lint`         | Revisa el código con oxlint                         |
| `pnpm format`       | Da formato a los archivos del proyecto con Prettier |
| `pnpm format:check` | Comprueba el formato sin modificar archivos         |

`pnpm lint` falla con cualquier hallazgo de la categoría `correctness` de oxlint, que incluye reglas basadas en los tipos de TypeScript.

El workflow de GitHub Actions `.github/workflows/ci.yml` ejecuta el lint, la comprobación de formato, las pruebas y la compilación en cada pull request hacia `develop` y `main`. Para las pruebas de extremo a extremo levanta la base de datos, aplica las migraciones y carga el seed.
