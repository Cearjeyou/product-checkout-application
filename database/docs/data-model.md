# Modelo de datos

Este documento describe las tablas, columnas, relaciones y restricciones que necesita el flujo de compra: ver productos y su disponibilidad, armar una orden con varios productos, pagarla con tarjeta y entregarla a domicilio. El motor es PostgreSQL 18.

El mismo modelo está en [data-model.dbml](data-model.dbml), listo para abrirlo en dbdiagram.io.

## Diagrama entidad-relación

Diagrama completo, con todas las columnas y sus tipos, exportado desde dbdiagram.io a partir del archivo DBML:

![Diagrama entidad-relación con las 15 tablas del modelo y sus relaciones](data-model.png)

El siguiente diagrama muestra lo mismo de forma resumida, con las claves y las columnas principales de cada tabla. El detalle completo está en la sección [Tablas](#tablas).

```mermaid
erDiagram
    countries ||--o{ departments : "tiene"
    shipping_zones ||--o{ departments : "agrupa"
    departments ||--o{ cities : "tiene"
    shipping_zones ||--o{ delivery_fees : "cobra"
    products ||--o{ product_variants : "se ofrece en"
    products ||--o{ product_images : "se muestra con"
    product_variants ||--o| stocks : "tiene disponibles"
    product_variants ||--o{ order_items : "se vende en"
    customers ||--o{ orders : "realiza"
    orders ||--|{ order_items : "incluye"
    orders ||--o{ transactions : "se paga con"
    orders ||--|| deliveries : "se entrega con"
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
        timestamptz valid_from
        timestamptz valid_to
    }
    delivery_fees {
        uuid id PK
        uuid shipping_zone_id FK
        bigint amount_in_cents
        varchar currency
        timestamptz valid_from
        timestamptz valid_to
    }
    products {
        uuid id PK
        text code UK
        text name
        bigint price_in_cents
        boolean is_active
    }
    product_variants {
        uuid id PK
        uuid product_id FK
        text sku UK
        text size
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
        uuid product_variant_id FK, UK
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
    orders {
        uuid id PK
        text reference UK
        uuid idempotency_key UK
        uuid customer_id FK
        text status
        bigint total_in_cents
        timestamptz expires_at
    }
    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_variant_id FK
        integer quantity
        bigint unit_price_in_cents
    }
    transactions {
        uuid id PK
        uuid order_id FK
        text reference UK
        uuid idempotency_key UK
        text status
        bigint amount_in_cents
        text gateway_transaction_id UK
    }
    deliveries {
        uuid id PK
        uuid order_id FK, UK
        uuid city_id FK
        varchar address_line
        text status
    }
```

## Convenciones

- **Nombres.** Tablas en plural y columnas en `snake_case`, en inglés. La clave primaria se llama `id`; una clave foránea lleva el nombre de la tabla en singular más `_id`.
- **Claves primarias.** Todas las tablas usan `id uuid` con valor por defecto `uuidv7()`. La versión 7 lleva la fecha al inicio, así que los registros nuevos quedan ordenados en el índice.
- **Columnas comunes.** Todas las tablas tienen `created_at` y `updated_at`, de tipo `timestamptz` y con valor por defecto `now()`. `updated_at` lo actualiza la aplicación en cada cambio. Las fechas se guardan en UTC.
- **Dinero.** Enteros en centavos (`bigint`) acompañados de una columna `currency` con el código ISO 4217, para que las operaciones sean exactas. No se usan tipos de coma flotante.
- **Texto.** `varchar(n)` solo cuando el dato lo escribe el cliente o un estándar fija su longitud. `text` cuando lo carga el seed, lo escribe el código o lo devuelve la pasarela de pago. No se usa `char(n)`: los códigos de longitud fija son `varchar(n)` con un `CHECK` de formato.
- **Listas de valores.** Las columnas que solo admiten ciertos valores (estados, tipo de documento y similares) no tienen restricción en la base de datos. Los valores permitidos y las transiciones se validan en el código, de modo que agregar un valor no exige una migración y las reglas de transición quedan en el dominio. Están reunidos en [Listas de valores](#listas-de-valores-validadas-en-el-código).
- **Resto de restricciones.** Claves foráneas, unicidad, obligatoriedad, formato y reglas numéricas se declaran en la base de datos.
- **Nombres de restricciones.** Cada restricción e índice tiene nombre propio: `pk_<tabla>`, `fk_<tabla>_<columna>`, `uq_<tabla>_<columnas>`, `chk_<tabla>_<regla>` e `idx_<tabla>_<columnas>`.
- **Borrado.** Ninguna clave foránea borra en cascada. Un producto no se borra: se desactiva con `is_active`.
- **Datos de tarjeta.** No se guarda el número completo, el código de seguridad ni el token de la tarjeta. Solo la marca y los últimos cuatro dígitos.

En las tablas que siguen, la clave primaria de cada una es `id`, con la restricción `pk_<tabla>`, y las columnas `created_at` y `updated_at` son obligatorias.

## Tablas

### countries

Países donde la tienda entrega.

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

Las zonas son datos, no una lista de valores del código.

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

Municipios según la Divipola del DANE.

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

Tarifa base, que se suma a toda orden. Cada fila tiene un periodo de vigencia.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `amount_in_cents` | `bigint` | no | Valor de la tarifa |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `valid_from` | `timestamptz` | no | Inicio de la vigencia. Por defecto `now()` |
| `valid_to` | `timestamptz` | sí | Fin de la vigencia. Vacío mientras la tarifa rige |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `chk_base_fees_amount_non_negative` | `CHECK (amount_in_cents >= 0)` |
| `chk_base_fees_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `chk_base_fees_valid_period` | `CHECK (valid_to IS NULL OR valid_to > valid_from)` |
| `uq_base_fees_current_currency` | Índice único sobre `currency`, solo en filas con `valid_to` vacío. Una sola tarifa base vigente por moneda |

### delivery_fees

Tarifa de envío de cada zona. Cada fila tiene un periodo de vigencia.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `shipping_zone_id` | `uuid` | no | Zona a la que aplica |
| `amount_in_cents` | `bigint` | no | Valor del envío. Cero significa envío gratis |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `valid_from` | `timestamptz` | no | Inicio de la vigencia. Por defecto `now()` |
| `valid_to` | `timestamptz` | sí | Fin de la vigencia. Vacío mientras la tarifa rige |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_delivery_fees_shipping_zone_id` | `shipping_zone_id` existe en `shipping_zones` |
| `chk_delivery_fees_amount_non_negative` | `CHECK (amount_in_cents >= 0)` |
| `chk_delivery_fees_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `chk_delivery_fees_valid_period` | `CHECK (valid_to IS NULL OR valid_to > valid_from)` |
| `uq_delivery_fees_current_zone_currency` | Índice único sobre (`shipping_zone_id`, `currency`), solo en filas con `valid_to` vacío. Una sola tarifa vigente por zona y moneda |

### products

Productos que vende la tienda. Cada uno se ofrece en las tallas de `product_variants`. Se cargan con el seed.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `code` | `text` | no | Código legible del producto, por ejemplo `TEN-001`. Lo usa el seed para no duplicarlo |
| `name` | `text` | no | Nombre |
| `description` | `text` | no | Descripción |
| `price_in_cents` | `bigint` | no | Precio unitario |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `is_active` | `boolean` | no | Por defecto `true`. Indica si el producto se muestra y se vende |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `uq_products_code` | `code` es único |
| `chk_products_code_format` | `CHECK (code ~ '^[A-Z0-9-]+$')` |
| `chk_products_price_positive` | `CHECK (price_in_cents > 0)` |
| `chk_products_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |

El precio es del producto: todas sus tallas cuestan lo mismo.

### product_variants

Tallas de un producto. Cada fila es una talla que se vende, con su propio SKU. Las unidades de cada una están en `stocks`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `product_id` | `uuid` | no | Producto al que pertenece |
| `sku` | `text` | no | Código de la talla, por ejemplo `TEN-001-40`. Lo usa el seed para no duplicarla |
| `size` | `text` | no | Talla, entera o media, por ejemplo `40` o `38.5` |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_product_variants_product_id` | `product_id` existe en `products` |
| `uq_product_variants_sku` | `sku` es único |
| `uq_product_variants_product_size` | (`product_id`, `size`) es único. Un producto no repite talla |
| `chk_product_variants_sku_format` | `CHECK (sku ~ '^[A-Z0-9-]+$')` |
| `chk_product_variants_size_format` | `CHECK (size ~ '^[0-9]{2}(\.5)?$')` |

Las tallas son datos, no una lista de valores del código.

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

Las imágenes se preparan cuadradas, en formato WebP y con un peso menor de 100 KB. Es una regla de producción de las imágenes, no una restricción de la base de datos.

### stocks

Unidades de cada talla, una fila por variante. Lo disponible para la venta es `quantity` menos `reserved_quantity`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `product_variant_id` | `uuid` | no | Variante a la que corresponde |
| `quantity` | `integer` | no | Unidades que hay en inventario |
| `reserved_quantity` | `integer` | no | Por defecto `0`. Unidades apartadas por órdenes pendientes |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_stocks_product_variant_id` | `product_variant_id` existe en `product_variants` |
| `uq_stocks_product_variant_id` | `product_variant_id` es único |
| `chk_stocks_quantity_non_negative` | `CHECK (quantity >= 0)` |
| `chk_stocks_reserved_within_quantity` | `CHECK (reserved_quantity >= 0 AND reserved_quantity <= quantity)` |

Una variante sin fila en `stocks` se trata como agotada.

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

Lo que depende del tipo de documento lo valida el código: razón social y dígito de verificación para un NIT, nombres y apellidos para los demás tipos.

Cada orden guarda su propia copia de los datos de contacto en `orders.customer_email`, `deliveries.recipient_name` y `deliveries.recipient_phone`.

### orders

Lo que el cliente compra: quién, cuánto debe pagar y hasta cuándo se le reservan las unidades. Los productos están en `order_items`, los intentos de pago en `transactions` y el destino en `deliveries`.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `reference` | `text` | no | Número de orden que ve el cliente |
| `idempotency_key` | `uuid` | no | Clave que genera el frontend por cada compra |
| `customer_id` | `uuid` | no | Cliente que compra |
| `customer_email` | `varchar(254)` | no | Copia del correo usado en esta orden |
| `status` | `text` | no | Estado de la orden. Lista de valores validada en el código |
| `terms_accepted_at` | `timestamptz` | no | Momento en que el cliente aceptó los términos y el tratamiento de datos |
| `subtotal_in_cents` | `bigint` | no | Suma de los ítems |
| `base_fee_in_cents` | `bigint` | no | Tarifa base |
| `delivery_fee_in_cents` | `bigint` | no | Tarifa de envío |
| `total_in_cents` | `bigint` | no | Total a pagar |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `expires_at` | `timestamptz` | no | Hora límite para pagar |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_orders_customer_id` | `customer_id` existe en `customers` |
| `uq_orders_reference` | `reference` es único. No hay dos órdenes con el mismo número |
| `uq_orders_idempotency_key` | `idempotency_key` es único. Una compra repetida no crea otra orden |
| `chk_orders_reference_format` | `CHECK (reference ~ '^[A-Z0-9-]+$')` |
| `chk_orders_customer_email_format` | `CHECK (customer_email ~ '^[^@[:space:]]+@[^@[:space:]]+$')` |
| `chk_orders_subtotal_positive` | `CHECK (subtotal_in_cents > 0)` |
| `chk_orders_base_fee_non_negative` | `CHECK (base_fee_in_cents >= 0)` |
| `chk_orders_delivery_fee_non_negative` | `CHECK (delivery_fee_in_cents >= 0)` |
| `chk_orders_total_positive` | `CHECK (total_in_cents > 0)` |
| `chk_orders_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `chk_orders_expires_after_creation` | `CHECK (expires_at > created_at)` |
| `idx_orders_customer_created` | Índice sobre (`customer_id`, `created_at`) |
| `idx_orders_status_expires` | Índice sobre (`status`, `expires_at`) |

### order_items

Tallas compradas en una orden, una fila por variante, con la cantidad y los datos del producto y de la talla tal como estaban al comprar.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `order_id` | `uuid` | no | Orden a la que pertenece |
| `product_variant_id` | `uuid` | no | Variante comprada. El producto se obtiene a través de ella |
| `product_name` | `text` | no | Copia del nombre del producto al momento de la compra |
| `variant_sku` | `text` | no | Copia del SKU de la variante al momento de la compra |
| `variant_size` | `text` | no | Copia de la talla al momento de la compra |
| `quantity` | `integer` | no | Unidades compradas |
| `unit_price_in_cents` | `bigint` | no | Precio unitario cobrado |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_order_items_order_id` | `order_id` existe en `orders` |
| `fk_order_items_product_variant_id` | `product_variant_id` existe en `product_variants` |
| `uq_order_items_order_variant` | (`order_id`, `product_variant_id`) es único. Una variante aparece una sola vez por orden, con su cantidad |
| `chk_order_items_quantity_positive` | `CHECK (quantity > 0)` |
| `chk_order_items_unit_price_positive` | `CHECK (unit_price_in_cents > 0)` |

Los ítems usan la moneda de su orden. El total de una línea no se guarda: es la cantidad por el precio unitario.

### transactions

Un intento de pago de una orden. Una orden puede tener varios.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `order_id` | `uuid` | no | Orden que se intenta cobrar |
| `reference` | `text` | no | Número de transacción que ve el cliente y que se envía a la pasarela de pago |
| `idempotency_key` | `uuid` | no | Clave que genera el frontend por cada intento de pago |
| `status` | `text` | no | Estado de la transacción. Lista de valores validada en el código |
| `amount_in_cents` | `bigint` | no | Monto enviado a cobrar en este intento |
| `currency` | `varchar(3)` | no | Código ISO 4217 |
| `installments` | `smallint` | sí | Número de cuotas |
| `card_brand` | `text` | sí | Marca de la tarjeta. Lista de valores validada en el código |
| `card_last_four` | `varchar(4)` | sí | Últimos cuatro dígitos de la tarjeta |
| `submitted_at` | `timestamptz` | sí | Momento en que el pago se envió a la pasarela. Vacío si todavía no se ha enviado |
| `gateway_transaction_id` | `text` | sí | Identificador del pago en la pasarela |
| `gateway_status` | `text` | sí | Estado tal como lo devolvió la pasarela, sin traducir |
| `gateway_status_message` | `text` | sí | Motivo que devuelve la pasarela en un rechazo o error |
| `finalized_at` | `timestamptz` | sí | Momento en que la transacción llegó a su estado final |
| `created_at` | `timestamptz` | no | |
| `updated_at` | `timestamptz` | no | |

| Restricción | Regla |
|---|---|
| `fk_transactions_order_id` | `order_id` existe en `orders` |
| `uq_transactions_reference` | `reference` es único. No hay dos transacciones con el mismo número |
| `uq_transactions_idempotency_key` | `idempotency_key` es único. Un intento de pago repetido no crea otra transacción |
| `uq_transactions_gateway_transaction_id` | `gateway_transaction_id` es único. Un pago de la pasarela corresponde a una sola transacción |
| `chk_transactions_reference_format` | `CHECK (reference ~ '^[A-Z0-9-]+$')` |
| `chk_transactions_amount_positive` | `CHECK (amount_in_cents > 0)` |
| `chk_transactions_currency_format` | `CHECK (currency ~ '^[A-Z]{3}$')` |
| `chk_transactions_installments_positive` | `CHECK (installments >= 1)` |
| `chk_transactions_card_last_four_format` | `CHECK (card_last_four ~ '^[0-9]{4}$')` |
| `idx_transactions_order_created` | Índice sobre (`order_id`, `created_at`) |

Las columnas de cuotas, tarjeta y pasarela están vacías hasta que se envía el pago. Una transacción se envía una sola vez.

### deliveries

Entrega de una orden, una por orden, con la dirección que escribió el cliente.

| Columna | Tipo | Nulo | Descripción |
|---|---|---|---|
| `id` | `uuid` | no | Clave primaria |
| `order_id` | `uuid` | no | Orden que se entrega |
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
| `fk_deliveries_order_id` | `order_id` existe en `orders` |
| `fk_deliveries_city_id` | `city_id` existe en `cities` |
| `uq_deliveries_order_id` | `order_id` es único. Una entrega por orden |
| `chk_deliveries_recipient_name_not_blank` | `CHECK (btrim(recipient_name) <> '')` |
| `chk_deliveries_recipient_phone_format` | `CHECK (recipient_phone ~ '^\+[1-9][0-9]{6,14}$')` |
| `chk_deliveries_address_line_not_blank` | `CHECK (btrim(address_line) <> '')` |

El cliente de una entrega se obtiene a través de su orden.

## Listas de valores validadas en el código

| Columna | Valores | Transiciones |
|---|---|---|
| `orders.status` | `PENDING`, `PAID`, `CANCELLED`, `EXPIRED` | De `PENDING` a cualquiera de los otros tres. Un estado final no cambia |
| `transactions.status` | `PENDING`, `APPROVED`, `DECLINED`, `ERROR`, `CANCELLED` | De `PENDING` a cualquiera de los otros cuatro. A `CANCELLED` solo si no se envió, cuando la orden queda `CANCELLED` o `EXPIRED`. Un estado final no cambia |
| `deliveries.status` | `PENDING`, `ASSIGNED`, `CANCELLED` | De `PENDING` a `ASSIGNED` cuando la orden queda `PAID`, o a `CANCELLED` cuando queda `CANCELLED` o `EXPIRED` |
| `customers.document_type` | `CC`, `CE`, `NIT`, `PP` | |
| `transactions.card_brand` | `VISA`, `MASTERCARD` | |
| `currency`, en todas las tablas | `COP` | |

`transactions.gateway_status` no es una lista propia: guarda el texto que devuelve la pasarela.

## Cómo reconstruir una compra

| Pregunta | Dónde está la respuesta |
|---|---|
| Quién compró | `orders.customer_id` y `orders.customer_email` |
| Qué compró | `order_items`: variante, con el nombre del producto, el SKU y la talla copiados, cantidad y precio unitario |
| Cuánto pagó | `orders`: `subtotal_in_cents`, `base_fee_in_cents`, `delivery_fee_in_cents` y `total_in_cents` |
| En qué estado quedó el pago | `orders.status` y, por cada intento, `transactions`: `status`, `gateway_status`, `gateway_status_message` y `finalized_at` |
| A dónde se entrega | `deliveries`: destinatario, dirección y ciudad, con su departamento y país |

## Decisiones de diseño

| Decisión | Motivo |
|---|---|
| La compra se separa en una orden y sus transacciones | Una orden es lo que se compra y una transacción es un intento de pagarla. Un reintento no repite productos ni dirección |
| Las tallas son variantes del producto, con SKU y stock propios | Lo que se vende y se cuenta en inventario es la talla. El nombre, la descripción, el precio y las imágenes son del producto y no se repiten por talla |
| El stock vive en su propia tabla | Separa el catálogo, que casi no cambia, del inventario, que cambia en cada venta |
| El stock distingue unidades en inventario y unidades reservadas | Permite apartar las unidades de una orden pendiente sin tocar el inventario, que solo cambia con una venta aprobada |
| El cliente se identifica por documento | Es un dato estable de la persona o empresa. El correo se comparte entre familiares o entre una persona y su empresa |
| Cada orden guarda copia de contacto, precios y nombres | Una compra posterior o un cambio en el catálogo no altera lo que ya se vendió |
| La entrega es una tabla aparte y pertenece a la orden, una por orden | La dirección vive en un solo lugar, no se repite en cada intento de pago, y la entrega tiene su propio estado |
| Departamentos y ciudades son tablas con códigos DANE | El formulario ofrece listas en vez de texto libre y la base de datos garantiza que la ciudad existe |
| El envío se cobra por zonas, con una clave foránea en el departamento | Se mantienen pocos precios, y la base garantiza que cada departamento tenga exactamente una zona |
| La tarifa base y la de envío están en tablas separadas | Cada tabla guarda un solo tipo de dato y todas sus columnas son obligatorias |
| Cada tarifa tiene fechas de vigencia | Queda registrado qué tarifa regía en cada momento, y la base impide dos vigentes a la vez |
