# Modelo de datos

Este documento describe las tablas, columnas, relaciones y restricciones que necesita el flujo de compra: ver productos y su disponibilidad, armar una compra con varios productos, pagarla con tarjeta y entregarla a domicilio. El motor es PostgreSQL 18.

El mismo modelo está en [data-model.dbml](data-model.dbml), listo para abrirlo en dbdiagram.io.

## Diagrama entidad-relación

Diagrama completo, con todas las columnas y sus tipos, exportado desde dbdiagram.io a partir del archivo DBML:

![Diagrama entidad-relación con las 13 tablas del modelo y sus relaciones](data-model.png)

El siguiente diagrama muestra lo mismo de forma resumida, con las claves y las columnas principales de cada tabla. El detalle completo está en la sección [Tablas](#tablas).

```mermaid
erDiagram
    countries ||--o{ departments : "tiene"
    shipping_zones ||--o{ departments : "agrupa"
    departments ||--o{ cities : "tiene"
    shipping_zones ||--o{ delivery_fees : "cobra"
    products ||--o| stocks : "tiene disponibles"
    products ||--o{ product_images : "se muestra con"
    products ||--o{ transaction_items : "se vende en"
    customers ||--o{ transactions : "realiza"
    transactions ||--|{ transaction_items : "incluye"
    transactions ||--|| deliveries : "se entrega con"
    cities ||--o{ deliveries : "es destino de"

    countries {
        uuid id PK
        varchar iso_code UK
        text name
    }
    shipping_zones {
        uuid id PK
        text code UK
        text name
    }
    departments {
        uuid id PK
        uuid country_id FK
        uuid shipping_zone_id FK
        text code
        text name
    }
    cities {
        uuid id PK
        uuid department_id FK
        text code
        text name
    }
    base_fees {
        uuid id PK
        bigint amount_in_cents
        varchar currency
        boolean is_active
    }
    delivery_fees {
        uuid id PK
        uuid shipping_zone_id FK
        bigint amount_in_cents
        varchar currency
        boolean is_active
    }
    products {
        uuid id PK
        text sku UK
        text name
        bigint price_in_cents
        boolean is_active
    }
    product_images {
        uuid id PK
        uuid product_id FK
        text image_key UK
        smallint position
        text alt_text
    }
    stocks {
        uuid id PK
        uuid product_id FK, UK
        integer quantity
        integer reserved_quantity
    }
    customers {
        uuid id PK
        text document_type
        varchar document_number
        varchar first_name
        varchar last_name
        varchar business_name
        varchar email
        varchar phone
    }
    transactions {
        uuid id PK
        text reference UK
        uuid idempotency_key UK
        uuid customer_id FK
        text status
        bigint total_in_cents
        text gateway_transaction_id UK
    }
    transaction_items {
        uuid id PK
        uuid transaction_id FK
        uuid product_id FK
        integer quantity
        bigint unit_price_in_cents
    }
    deliveries {
        uuid id PK
        uuid transaction_id FK, UK
        uuid city_id FK
        varchar address_line
        text status
    }
```

## Convenciones

- **Nombres.** Tablas en plural y columnas en `snake_case`, en inglés. La clave primaria se llama `id`; una clave foránea lleva el nombre de la tabla en singular más `_id`.
- **Claves primarias.** Todas las tablas usan `id uuid` con valor por defecto `uuidv7()`. La versión 7 lleva la fecha al inicio, así que los registros nuevos quedan ordenados en el índice.
- **Columnas comunes.** Todas las tablas tienen `created_at` y `updated_at`, de tipo `timestamptz` y con valor por defecto `now()`. `updated_at` lo actualiza la aplicación en cada cambio. Las fechas se guardan en UTC.
- **Dinero.** Enteros en centavos (`bigint`) acompañados de una columna `currency` con el código ISO 4217. No se usan tipos de coma flotante.
- **Texto.** `varchar(n)` solo cuando el dato lo escribe el cliente o un estándar fija su longitud. `text` cuando lo carga el seed, lo escribe el código o lo devuelve la pasarela de pago. No se usa `char(n)`: los códigos de longitud fija son `varchar(n)` con un `CHECK` de formato.
- **Listas de valores.** Las columnas que solo admiten ciertos valores (estados, tipo de documento y similares) no tienen restricción en la base de datos. Los valores permitidos y las transiciones se validan en el código. Están reunidos en [Listas de valores](#listas-de-valores-validadas-en-el-código).
- **Resto de restricciones.** Claves foráneas, unicidad, obligatoriedad, formato y reglas numéricas se declaran en la base de datos.
- **Nombres de restricciones.** Cada restricción e índice tiene nombre propio: `pk_<tabla>`, `fk_<tabla>_<columna>`, `uq_<tabla>_<columnas>`, `chk_<tabla>_<regla>` e `idx_<tabla>_<columnas>`. El backend usa esos nombres para traducir un rechazo de la base a un error de negocio.
- **Borrado.** Ninguna clave foránea borra en cascada. Un producto no se borra: se desactiva con `is_active`.
- **Datos de tarjeta.** No se guarda el número completo, el código de seguridad ni el token de la tarjeta. Solo la marca y los últimos cuatro dígitos.

En las tablas que siguen, la clave primaria de cada una es `id`, con la restricción `pk_<tabla>`, y las columnas `created_at` y `updated_at` son obligatorias.

## Tablas

### countries

Países donde la tienda entrega. Por ahora solo Colombia.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `iso_code` | `varchar(2)` | no | Código ISO 3166-1 de dos letras, por ejemplo `CO` |
| `name` | `text` | no | Nombre del país |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `uq_countries_iso_code` | `iso_code` es único |
| `chk_countries_iso_code_format` | `CHECK (iso_code ~ '^[A-Z]{2}$')` |

### shipping_zones

Zonas de envío. Cada zona agrupa departamentos que pagan la misma tarifa de envío. El precio de cada zona está en `delivery_fees`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `code` | `text` | no | Identificador estable de la zona. Lo usa el seed para no duplicarla |
| `name` | `text` | no | Nombre visible de la zona |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `uq_shipping_zones_code` | `code` es único |

Las zonas son datos, no una lista de valores del código: agregar una zona es insertar una fila.

### departments

Departamentos del país según la Divipola del DANE. Cada uno pertenece a una zona de envío.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `country_id` | `uuid` | no | País al que pertenece |
| `shipping_zone_id` | `uuid` | no | Zona de envío |
| `code` | `text` | no | Código oficial. En Colombia, el código DANE de dos dígitos, por ejemplo `05`. Es texto para conservar los ceros iniciales |
| `name` | `text` | no | Nombre del departamento |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_departments_country_id` | `country_id` existe en `countries` |
| `fk_departments_shipping_zone_id` | `shipping_zone_id` existe en `shipping_zones` |
| `uq_departments_country_code` | (`country_id`, `code`) es único |

### cities

Municipios según la Divipola del DANE. El formulario de entrega los muestra filtrados por departamento.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `department_id` | `uuid` | no | Departamento al que pertenece |
| `code` | `text` | no | Código oficial. En Colombia, el código DANE de cinco dígitos, por ejemplo `05001` |
| `name` | `text` | no | Nombre del municipio |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_cities_department_id` | `department_id` existe en `departments` |
| `uq_cities_department_code` | (`department_id`, `code`) es único |

### base_fees

Tarifa base, que se suma siempre a cualquier compra. Una fila marcada como activa es la que rige; las anteriores quedan como historial, ordenadas por `created_at`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `amount_in_cents` | `bigint` | no | Valor de la tarifa |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `is_active` | `boolean` | no | Por defecto `true`. Indica si es la tarifa que rige hoy |
| `created_at` | `timestamptz` | no | Desde cuándo rige |
| `updated_at` | `timestamptz` | no | Al desactivarla, cuándo dejó de regir |

| Restricción | Regla |
|---|---|
| `chk_base_fees_amount_non_negative` | `CHECK (amount_in_cents >= 0)` |
| `chk_base_fees_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `uq_base_fees_active_currency` | Índice único sobre `currency`, solo en filas con `is_active` verdadero. Garantiza una sola tarifa base activa por moneda |

Las filas no se editan, se reemplazan: cambiar el valor es desactivar la fila actual e insertar una nueva en la misma operación.

### delivery_fees

Tarifa de envío de cada zona. Mismo diseño que `base_fees`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `shipping_zone_id` | `uuid` | no | Zona a la que aplica |
| `amount_in_cents` | `bigint` | no | Valor del envío. Cero significa envío gratis |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `is_active` | `boolean` | no | Por defecto `true`. Indica si es la tarifa que rige hoy para esa zona |
| `created_at` | `timestamptz` | no | Desde cuándo rige |
| `updated_at` | `timestamptz` | no | Al desactivarla, cuándo dejó de regir |

| Restricción | Regla |
|---|---|
| `fk_delivery_fees_shipping_zone_id` | `shipping_zone_id` existe en `shipping_zones` |
| `chk_delivery_fees_amount_non_negative` | `CHECK (amount_in_cents >= 0)` |
| `chk_delivery_fees_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `uq_delivery_fees_active_zone_currency` | Índice único sobre (`shipping_zone_id`, `currency`), solo en filas con `is_active` verdadero. Garantiza una sola tarifa activa por zona y moneda |

### products

Productos que vende la tienda. Se cargan con el seed; la API no permite crearlos ni editarlos.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `sku` | `text` | no | Código legible del producto, por ejemplo `CAM-001` |
| `name` | `text` | no | Nombre |
| `description` | `text` | no | Descripción |
| `price_in_cents` | `bigint` | no | Precio unitario vigente |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `is_active` | `boolean` | no | Por defecto `true`. En `false` el producto deja de mostrarse y de venderse, y conserva su historial |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `uq_products_sku` | `sku` es único |
| `chk_products_sku_format` | `CHECK (sku ~ '^[A-Z0-9-]+$')` |
| `chk_products_price_positive` | `CHECK (price_in_cents > 0)` |
| `chk_products_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |

El precio se actualiza en la misma fila. El historial lo conserva cada compra, que guarda el precio cobrado.

### product_images

Imágenes de un producto, en orden. La de menor posición es la principal.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `product_id` | `uuid` | no | Producto al que pertenece |
| `image_key` | `text` | no | Clave del archivo en el almacenamiento, por ejemplo `products/<uuid>.webp`. No es una URL: el dominio sale de la configuración |
| `alt_text` | `text` | no | Texto alternativo de la imagen |
| `position` | `smallint` | no | Orden dentro del producto |
| `width` | `integer` | no | Ancho en píxeles |
| `height` | `integer` | no | Alto en píxeles |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_product_images_product_id` | `product_id` existe en `products` |
| `uq_product_images_image_key` | `image_key` es único |
| `uq_product_images_product_position` | (`product_id`, `position`) es único |
| `chk_product_images_alt_text_not_blank` | `CHECK (btrim(alt_text) <> '')` |
| `chk_product_images_position_positive` | `CHECK (position >= 1)` |
| `chk_product_images_width_positive` | `CHECK (width > 0)` |
| `chk_product_images_height_positive` | `CHECK (height > 0)` |

Las imágenes se preparan cuadradas y en formato WebP. Es una regla de producción de las imágenes, no una restricción de la base de datos. El ancho y el alto se guardan para que el navegador reserve el espacio antes de descargar la imagen.

### stocks

Unidades de cada producto, una fila por producto. Lo disponible para la venta es `quantity` menos `reserved_quantity`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `product_id` | `uuid` | no | Producto al que corresponde |
| `quantity` | `integer` | no | Unidades que hay en inventario |
| `reserved_quantity` | `integer` | no | Por defecto `0`. Unidades apartadas por transacciones pendientes |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | Última vez que cambió el inventario |

| Restricción | Regla |
|---|---|
| `fk_stocks_product_id` | `product_id` existe en `products` |
| `uq_stocks_product_id` | `product_id` es único |
| `chk_stocks_quantity_non_negative` | `CHECK (quantity >= 0)` |
| `chk_stocks_reserved_within_quantity` | `CHECK (reserved_quantity >= 0 AND reserved_quantity <= quantity)` |

Un producto sin fila en `stocks` se trata como agotado.

### customers

Personas o empresas que compran. La identidad es el documento: mismo tipo y número significa mismo cliente. El correo y el teléfono son datos de contacto; el correo puede repetirse entre clientes.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `document_type` | `text` | no | Tipo de documento. Lista de valores validada en el código |
| `document_number` | `varchar(50)` | no | Número normalizado: sin puntos, espacios ni guiones, y en mayúsculas. En un NIT, sin el dígito de verificación |
| `verification_digit` | `varchar(1)` | sí | Dígito de verificación del NIT |
| `first_name` | `varchar(100)` | sí | Nombres, si es una persona |
| `last_name` | `varchar(100)` | sí | Apellidos, si es una persona |
| `business_name` | `varchar(200)` | sí | Razón social, si es una empresa |
| `email` | `varchar(254)` | no | Correo de contacto más reciente |
| `phone` | `varchar(16)` | no | Teléfono más reciente, en formato E.164, por ejemplo `+573001234567` |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `uq_customers_document` | (`document_type`, `document_number`) es único |
| `chk_customers_document_number_format` | `CHECK (document_number ~ '^[A-Z0-9]+$')` |
| `chk_customers_verification_digit_format` | `CHECK (verification_digit ~ '^[0-9]$')` |
| `chk_customers_first_name_not_blank` | `CHECK (btrim(first_name) <> '')` |
| `chk_customers_last_name_not_blank` | `CHECK (btrim(last_name) <> '')` |
| `chk_customers_business_name_not_blank` | `CHECK (btrim(business_name) <> '')` |
| `chk_customers_person_or_business` | Está lleno exactamente uno de los dos grupos: `first_name` y `last_name` con `business_name` vacío, o `business_name` con los otros dos vacíos |
| `chk_customers_email_format` | `CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+$')` |
| `chk_customers_phone_format` | `CHECK (phone ~ '^\+[1-9][0-9]{6,14}$')` |

El código valida lo que depende del tipo de documento: que un NIT traiga razón social y dígito de verificación, que los demás tipos traigan nombres y apellidos, y la longitud y el formato propios de cada tipo. También valida el teléfono con una librería de numeración telefónica.

Cuando un cliente existente vuelve a comprar con otros datos de contacto, esta fila se actualiza. El historial no cambia, porque cada compra guarda su propia copia en `transactions.customer_email`, `deliveries.recipient_name` y `deliveries.recipient_phone`.

### transactions

Una compra y su pago. Nace en estado pendiente al pulsar el botón de pago y llega a un estado final una sola vez. Un reintento tras un rechazo es una transacción nueva.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `reference` | `text` | no | Número de transacción que ve el cliente y que se envía a la pasarela de pago |
| `idempotency_key` | `uuid` | no | Clave que genera el frontend por cada intento de pago |
| `customer_id` | `uuid` | no | Cliente que compra |
| `customer_email` | `varchar(254)` | no | Copia del correo usado en esta compra |
| `status` | `text` | no | Estado de la transacción. Lista de valores validada en el código |
| `terms_accepted_at` | `timestamptz` | no | Momento en que el cliente aceptó los términos y el tratamiento de datos |
| `subtotal_in_cents` | `bigint` | no | Suma de los ítems |
| `base_fee_in_cents` | `bigint` | no | Tarifa base cobrada |
| `delivery_fee_in_cents` | `bigint` | no | Tarifa de envío cobrada |
| `total_in_cents` | `bigint` | no | Total cobrado |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `installments` | `smallint` | sí | Número de cuotas |
| `card_brand` | `text` | sí | Marca de la tarjeta. Lista de valores validada en el código |
| `card_last_four` | `varchar(4)` | sí | Últimos cuatro dígitos de la tarjeta |
| `gateway_transaction_id` | `text` | sí | Identificador del pago en la pasarela |
| `gateway_status` | `text` | sí | Estado tal como lo devolvió la pasarela, sin traducir |
| `gateway_status_message` | `text` | sí | Motivo que devuelve la pasarela en un rechazo o error |
| `finalized_at` | `timestamptz` | sí | Momento en que la transacción llegó a su estado final |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_transactions_customer_id` | `customer_id` existe en `customers` |
| `uq_transactions_reference` | `reference` es único |
| `uq_transactions_idempotency_key` | `idempotency_key` es único |
| `uq_transactions_gateway_transaction_id` | `gateway_transaction_id` es único |
| `chk_transactions_reference_format` | `CHECK (reference ~ '^[A-Z0-9-]+$')` |
| `chk_transactions_customer_email_format` | `CHECK (customer_email ~ '^[^@[:space:]]+@[^@[:space:]]+$')` |
| `chk_transactions_subtotal_positive` | `CHECK (subtotal_in_cents > 0)` |
| `chk_transactions_base_fee_non_negative` | `CHECK (base_fee_in_cents >= 0)` |
| `chk_transactions_delivery_fee_non_negative` | `CHECK (delivery_fee_in_cents >= 0)` |
| `chk_transactions_total_positive` | `CHECK (total_in_cents > 0)` |
| `chk_transactions_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `chk_transactions_installments_positive` | `CHECK (installments >= 1)` |
| `chk_transactions_card_last_four_format` | `CHECK (card_last_four ~ '^[0-9]{4}$')` |
| `idx_transactions_customer_created` | Índice sobre (`customer_id`, `created_at`), para listar las compras de un cliente |

Las columnas de cuotas, tarjeta y pasarela están vacías mientras la transacción está pendiente. Se llenan al procesar el pago.

El código valida que el total sea la suma de subtotal, tarifa base y envío, que solo una transacción pendiente pase a un estado final, y que al hacerlo se llene `finalized_at`.

### transaction_items

Productos incluidos en una transacción, una fila por producto, con la cantidad y los datos del producto tal como estaban al comprar.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `transaction_id` | `uuid` | no | Transacción a la que pertenece |
| `product_id` | `uuid` | no | Producto comprado |
| `product_sku` | `text` | no | Copia del SKU al momento de la compra |
| `product_name` | `text` | no | Copia del nombre al momento de la compra |
| `quantity` | `integer` | no | Unidades compradas |
| `unit_price_in_cents` | `bigint` | no | Precio unitario cobrado |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_transaction_items_transaction_id` | `transaction_id` existe en `transactions` |
| `fk_transaction_items_product_id` | `product_id` existe en `products` |
| `uq_transaction_items_transaction_product` | (`transaction_id`, `product_id`) es único. Un producto aparece una sola vez por transacción, con su cantidad |
| `chk_transaction_items_quantity_positive` | `CHECK (quantity > 0)` |
| `chk_transaction_items_unit_price_positive` | `CHECK (unit_price_in_cents > 0)` |

Los ítems usan la moneda de su transacción. El total de una línea no se guarda: es la cantidad por el precio unitario.

### deliveries

Entrega de una transacción. Se crea junto con ella, con la dirección que escribió el cliente, y se asigna solo si el pago se aprueba.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `transaction_id` | `uuid` | no | Transacción que se entrega |
| `city_id` | `uuid` | no | Ciudad de destino. El departamento y el país se obtienen a través de ella |
| `recipient_name` | `text` | no | Copia del nombre o la razón social de quien recibe |
| `recipient_phone` | `varchar(16)` | no | Copia del teléfono de contacto, en formato E.164 |
| `address_line` | `varchar(200)` | no | Dirección |
| `additional_details` | `varchar(200)` | sí | Indicaciones adicionales: apartamento, portería, referencias |
| `status` | `text` | no | Estado de la entrega. Lista de valores validada en el código |
| `assigned_at` | `timestamptz` | sí | Momento en que se asignó la entrega |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_deliveries_transaction_id` | `transaction_id` existe en `transactions` |
| `fk_deliveries_city_id` | `city_id` existe en `cities` |
| `uq_deliveries_transaction_id` | `transaction_id` es único. Una entrega por transacción |
| `chk_deliveries_recipient_name_not_blank` | `CHECK (btrim(recipient_name) <> '')` |
| `chk_deliveries_recipient_phone_format` | `CHECK (recipient_phone ~ '^\+[1-9][0-9]{6,14}$')` |
| `chk_deliveries_address_line_not_blank` | `CHECK (btrim(address_line) <> '')` |

El cliente de una entrega se obtiene a través de su transacción.

## Listas de valores validadas en el código

| Columna | Valores | Transiciones |
|---|---|---|
| `transactions.status` | `PENDING`, `APPROVED`, `DECLINED`, `ERROR` | De `PENDING` a cualquiera de los otros tres. Un estado final no cambia |
| `deliveries.status` | `PENDING`, `ASSIGNED`, `CANCELLED` | De `PENDING` a `ASSIGNED` si el pago se aprueba, o a `CANCELLED` si se rechaza o falla |
| `customers.document_type` | `CC`, `CE`, `NIT`, `PP` | |
| `transactions.card_brand` | `VISA`, `MASTERCARD` | |
| `currency`, en todas las tablas | `COP` | |

`transactions.gateway_status` no es una lista propia: guarda el texto que devuelve la pasarela.

## Reglas que el modelo garantiza

### No vender más unidades de las disponibles

Las unidades se apartan al crear la transacción pendiente, antes de cobrar. La reserva es una sola sentencia condicionada:

```sql
UPDATE stocks
SET reserved_quantity = reserved_quantity + :units
WHERE product_id = :product_id
  AND quantity - reserved_quantity >= :units;
```

Si la sentencia no modifica ninguna fila, no había unidades suficientes y la transacción no se crea. Dos compras simultáneas no pueden apartar las mismas unidades, y `chk_stocks_reserved_within_quantity` es la última barrera.

| Momento | `quantity` | `reserved_quantity` |
|---|---|---|
| Se crea la transacción pendiente | no cambia | sube en las unidades compradas |
| El pago se aprueba | baja en las unidades compradas | baja en las unidades compradas |
| El pago se rechaza o falla | no cambia | baja en las unidades compradas |

El inventario solo cambia cuando el pago se aprueba. Las unidades que tiene apartadas una transacción pendiente son las cantidades de sus `transaction_items`.

### Idempotencia

- **Crear la transacción.** `idempotency_key` es única. Un doble clic o un reintento de red envía la misma clave y recibe la transacción que ya existe.
- **Cobrar.** `reference` y `gateway_transaction_id` son únicas. Una transacción no se envía dos veces a la pasarela.
- **Aplicar el resultado.** El paso a un estado final se hace con una actualización condicionada a que el estado siga siendo `PENDING`. Si no modifica ninguna fila, el resultado ya se había aplicado y el stock no se mueve otra vez.

### Calcular el total

El backend calcula los montos; los que envíe el cliente se ignoran.

1. El subtotal es la suma de cantidad por precio de cada producto.
2. La tarifa base es la fila activa de `base_fees`.
3. La tarifa de envío sale de la ciudad de destino: su departamento pertenece a una zona, y la zona tiene una fila activa en `delivery_fees`.
4. La transacción guarda copia de los tres montos y del total.

Si falta una tarifa activa, el cálculo responde con un error y no cobra cero.

### Reconstruir una compra

| Pregunta | Dónde está la respuesta |
|---|---|
| Quién compró | `transactions.customer_id` y `transactions.customer_email` |
| Qué compró | `transaction_items`: producto, SKU y nombre copiados, cantidad y precio unitario |
| Cuánto pagó | `subtotal_in_cents`, `base_fee_in_cents`, `delivery_fee_in_cents` y `total_in_cents` |
| En qué estado quedó el pago | `status`, `gateway_status`, `gateway_status_message` y `finalized_at` |
| A dónde se entrega | `deliveries`: destinatario, dirección y ciudad, con su departamento y país |

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| La transacción es la compra y su pago, con sus ítems | Coincide con los recursos que debe exponer la API y evita una tabla de órdenes que el flujo no necesita |
| El stock vive en su propia tabla | Separa el catálogo, que casi no cambia, del inventario, que cambia en cada venta |
| Las unidades se reservan antes de cobrar | Evita cobrar un pedido que ya no tiene unidades, y avisa al cliente antes de pagar |
| El cliente se identifica por documento | Es un dato estable de la persona o empresa. El correo se comparte entre familiares o entre una persona y su empresa |
| Cada compra guarda copia de contacto, precios y nombres | Una compra posterior o un cambio en el catálogo no altera lo que ya se vendió |
| La entrega se crea con la transacción | La dirección vive en un solo lugar y la entrega tiene su propio ciclo de vida |
| Departamentos y ciudades son tablas con códigos DANE | El formulario ofrece listas en vez de texto libre y la base de datos garantiza que la ciudad existe |
| El envío se cobra por zonas, con una clave foránea en el departamento | Se mantienen pocos precios, y la base garantiza que cada departamento tenga exactamente una zona |
| La tarifa base y la de envío están en tablas separadas | Cada tabla guarda un solo tipo de dato y todas sus columnas son obligatorias |
| Las tarifas se versionan con un indicador de activa | Una sola columna dice cuál rige, y la base impide dos activas a la vez |
| Las listas de valores se validan en el código | Agregar un estado no exige una migración, y las reglas de transición quedan en el dominio |
| UUID versión 7 generado por la base de datos | Identificadores no adivinables que además mantienen el índice ordenado al crecer |
| Dinero en centavos enteros | Las operaciones son exactas sin librerías de decimales. El adaptador de la pasarela convierte al formato que ella pida |
| Teléfono en formato E.164 | Un mismo número se guarda siempre igual y sirve para cualquier país |
| Se guarda la clave de la imagen, no su URL | La misma base de datos sirve en cualquier ambiente y se puede cambiar de almacenamiento sin tocar datos |
| Varias imágenes por producto, ordenadas por posición | Un solo dato define el orden y cuál es la principal |
