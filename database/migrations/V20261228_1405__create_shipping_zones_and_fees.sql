CREATE TABLE shipping_zones (
  id uuid NOT NULL DEFAULT uuidv7(),
  code text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_shipping_zones PRIMARY KEY (id),
  CONSTRAINT uq_shipping_zones_code UNIQUE (code)
);

CREATE TABLE base_fees (
  id uuid NOT NULL DEFAULT uuidv7(),
  amount_in_cents bigint NOT NULL,
  currency varchar(3) NOT NULL,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_base_fees PRIMARY KEY (id),
  CONSTRAINT chk_base_fees_amount_non_negative CHECK (amount_in_cents >= 0),
  CONSTRAINT chk_base_fees_currency_format CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT chk_base_fees_valid_period CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE UNIQUE INDEX uq_base_fees_current_currency
  ON base_fees (currency)
  WHERE valid_to IS NULL;

CREATE TABLE delivery_fees (
  id uuid NOT NULL DEFAULT uuidv7(),
  shipping_zone_id uuid NOT NULL,
  amount_in_cents bigint NOT NULL,
  currency varchar(3) NOT NULL,
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_to timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_delivery_fees PRIMARY KEY (id),
  CONSTRAINT fk_delivery_fees_shipping_zone_id FOREIGN KEY (shipping_zone_id) REFERENCES shipping_zones (id),
  CONSTRAINT chk_delivery_fees_amount_non_negative CHECK (amount_in_cents >= 0),
  CONSTRAINT chk_delivery_fees_currency_format CHECK (currency ~ '^[A-Z]{3}$'),
  CONSTRAINT chk_delivery_fees_valid_period CHECK (valid_to IS NULL OR valid_to > valid_from)
);

CREATE UNIQUE INDEX uq_delivery_fees_current_zone_currency
  ON delivery_fees (shipping_zone_id, currency)
  WHERE valid_to IS NULL;
