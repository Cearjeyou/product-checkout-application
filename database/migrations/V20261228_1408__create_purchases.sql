CREATE TABLE customers (
  id uuid NOT NULL DEFAULT uuidv7(),
  document_type text NOT NULL,
  document_number varchar(50) NOT NULL,
  verification_digit varchar(1),
  first_name varchar(100),
  last_name varchar(100),
  business_name varchar(200),
  email varchar(254) NOT NULL,
  phone varchar(16) NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_customers PRIMARY KEY (id),
  CONSTRAINT uq_customers_document UNIQUE (document_type, document_number),
  CONSTRAINT chk_customers_document_number_format CHECK (document_number ~ '^[A-Z0-9]+$'),
  CONSTRAINT chk_customers_verification_digit_format CHECK (verification_digit ~ '^[0-9]$'),
  CONSTRAINT chk_customers_first_name_not_blank CHECK (btrim(first_name) <> ''),
  CONSTRAINT chk_customers_last_name_not_blank CHECK (btrim(last_name) <> ''),
  CONSTRAINT chk_customers_business_name_not_blank CHECK (btrim(business_name) <> ''),
  CONSTRAINT chk_customers_person_or_business CHECK (
    (first_name IS NOT NULL AND last_name IS NOT NULL AND business_name IS NULL)
    OR (first_name IS NULL AND last_name IS NULL AND business_name IS NOT NULL)
  ),
  CONSTRAINT chk_customers_email_format CHECK (email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  CONSTRAINT chk_customers_phone_format CHECK (phone ~ '^\+[1-9][0-9]{6,14}$')
);

CREATE TABLE orders (
  id uuid NOT NULL DEFAULT uuidv7(),
  reference text NOT NULL,
  idempotency_key uuid NOT NULL,
  customer_id uuid NOT NULL,
  customer_email varchar(254) NOT NULL,
  status text NOT NULL,
  terms_accepted_at timestamptz NOT NULL,
  subtotal_in_cents bigint NOT NULL,
  base_fee_in_cents bigint NOT NULL,
  delivery_fee_in_cents bigint NOT NULL,
  total_in_cents bigint NOT NULL,
  currency varchar(3) NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_orders PRIMARY KEY (id),
  CONSTRAINT fk_orders_customer_id FOREIGN KEY (customer_id) REFERENCES customers (id),
  CONSTRAINT uq_orders_reference UNIQUE (reference),
  CONSTRAINT uq_orders_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT chk_orders_reference_format CHECK (reference ~ '^[A-Z0-9-]+$'),
  CONSTRAINT chk_orders_customer_email_format CHECK (customer_email ~ '^[^@[:space:]]+@[^@[:space:]]+$'),
  CONSTRAINT chk_orders_subtotal_positive CHECK (subtotal_in_cents > 0),
  CONSTRAINT chk_orders_base_fee_non_negative CHECK (base_fee_in_cents >= 0),
  CONSTRAINT chk_orders_delivery_fee_non_negative CHECK (delivery_fee_in_cents >= 0),
  CONSTRAINT chk_orders_total_positive CHECK (total_in_cents > 0),
  CONSTRAINT chk_orders_currency_format CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT chk_orders_expires_after_creation CHECK (expires_at > created_at)
);

CREATE INDEX idx_orders_customer_created ON orders (customer_id, created_at);

CREATE INDEX idx_orders_status_expires ON orders (status, expires_at);

CREATE TABLE order_items (
  id uuid NOT NULL DEFAULT uuidv7(),
  order_id uuid NOT NULL,
  product_variant_id uuid NOT NULL,
  product_name text NOT NULL,
  variant_sku text NOT NULL,
  variant_size text NOT NULL,
  quantity integer NOT NULL,
  unit_price_in_cents bigint NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_order_items PRIMARY KEY (id),
  CONSTRAINT fk_order_items_order_id FOREIGN KEY (order_id) REFERENCES orders (id),
  CONSTRAINT fk_order_items_product_variant_id FOREIGN KEY (product_variant_id) REFERENCES product_variants (id),
  CONSTRAINT uq_order_items_order_variant UNIQUE (order_id, product_variant_id),
  CONSTRAINT chk_order_items_quantity_positive CHECK (quantity > 0),
  CONSTRAINT chk_order_items_unit_price_positive CHECK (unit_price_in_cents > 0)
);

CREATE TABLE transactions (
  id uuid NOT NULL DEFAULT uuidv7(),
  order_id uuid NOT NULL,
  reference text NOT NULL,
  idempotency_key uuid NOT NULL,
  status text NOT NULL,
  amount_in_cents bigint NOT NULL,
  currency varchar(3) NOT NULL,
  installments smallint,
  card_brand text,
  card_last_four varchar(4),
  gateway_transaction_id text,
  gateway_status text,
  gateway_status_message text,
  finalized_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_transactions PRIMARY KEY (id),
  CONSTRAINT fk_transactions_order_id FOREIGN KEY (order_id) REFERENCES orders (id),
  CONSTRAINT uq_transactions_reference UNIQUE (reference),
  CONSTRAINT uq_transactions_idempotency_key UNIQUE (idempotency_key),
  CONSTRAINT uq_transactions_gateway_transaction_id UNIQUE (gateway_transaction_id),
  CONSTRAINT chk_transactions_reference_format CHECK (reference ~ '^[A-Z0-9-]+$'),
  CONSTRAINT chk_transactions_amount_positive CHECK (amount_in_cents > 0),
  CONSTRAINT chk_transactions_currency_format CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT chk_transactions_installments_positive CHECK (installments >= 1),
  CONSTRAINT chk_transactions_card_last_four_format CHECK (card_last_four ~ '^[0-9]{4}$')
);

CREATE INDEX idx_transactions_order_created ON transactions (order_id, created_at);

CREATE TABLE deliveries (
  id uuid NOT NULL DEFAULT uuidv7(),
  order_id uuid NOT NULL,
  city_id uuid NOT NULL,
  recipient_name text NOT NULL,
  recipient_phone varchar(16) NOT NULL,
  address_line varchar(200) NOT NULL,
  additional_details varchar(200),
  status text NOT NULL,
  assigned_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_deliveries PRIMARY KEY (id),
  CONSTRAINT fk_deliveries_order_id FOREIGN KEY (order_id) REFERENCES orders (id),
  CONSTRAINT fk_deliveries_city_id FOREIGN KEY (city_id) REFERENCES cities (id),
  CONSTRAINT uq_deliveries_order_id UNIQUE (order_id),
  CONSTRAINT chk_deliveries_recipient_name_not_blank CHECK (btrim(recipient_name) <> ''),
  CONSTRAINT chk_deliveries_recipient_phone_format CHECK (recipient_phone ~ '^\+[1-9][0-9]{6,14}$'),
  CONSTRAINT chk_deliveries_address_line_not_blank CHECK (btrim(address_line) <> '')
);
