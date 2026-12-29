CREATE TABLE products (
  id uuid NOT NULL DEFAULT uuidv7(),
  code text NOT NULL,
  name text NOT NULL,
  description text NOT NULL,
  price_in_cents bigint NOT NULL,
  currency varchar(3) NOT NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_products PRIMARY KEY (id),
  CONSTRAINT uq_products_code UNIQUE (code),
  CONSTRAINT chk_products_code_format CHECK (code ~ '^[A-Z0-9-]+$'),
  CONSTRAINT chk_products_price_positive CHECK (price_in_cents > 0),
  CONSTRAINT chk_products_currency_format CHECK (currency ~ '^[A-Z]{3}$')
);

CREATE TABLE product_variants (
  id uuid NOT NULL DEFAULT uuidv7(),
  product_id uuid NOT NULL,
  sku text NOT NULL,
  size text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_variants PRIMARY KEY (id),
  CONSTRAINT fk_product_variants_product_id FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT uq_product_variants_sku UNIQUE (sku),
  CONSTRAINT uq_product_variants_product_size UNIQUE (product_id, size),
  CONSTRAINT chk_product_variants_sku_format CHECK (sku ~ '^[A-Z0-9-]+$'),
  CONSTRAINT chk_product_variants_size_format CHECK (size ~ '^[0-9]{2}(\.5)?$')
);

CREATE TABLE product_images (
  id uuid NOT NULL DEFAULT uuidv7(),
  product_id uuid NOT NULL,
  image_key text NOT NULL,
  alt_text text NOT NULL,
  position smallint NOT NULL,
  width integer NOT NULL,
  height integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_product_images PRIMARY KEY (id),
  CONSTRAINT fk_product_images_product_id FOREIGN KEY (product_id) REFERENCES products (id),
  CONSTRAINT uq_product_images_image_key UNIQUE (image_key),
  CONSTRAINT uq_product_images_product_position UNIQUE (product_id, position),
  CONSTRAINT chk_product_images_alt_text_not_blank CHECK (btrim(alt_text) <> ''),
  CONSTRAINT chk_product_images_position_positive CHECK (position >= 1),
  CONSTRAINT chk_product_images_width_positive CHECK (width > 0),
  CONSTRAINT chk_product_images_height_positive CHECK (height > 0)
);

CREATE TABLE stocks (
  id uuid NOT NULL DEFAULT uuidv7(),
  product_variant_id uuid NOT NULL,
  quantity integer NOT NULL,
  reserved_quantity integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_stocks PRIMARY KEY (id),
  CONSTRAINT fk_stocks_product_variant_id FOREIGN KEY (product_variant_id) REFERENCES product_variants (id),
  CONSTRAINT uq_stocks_product_variant_id UNIQUE (product_variant_id),
  CONSTRAINT chk_stocks_quantity_non_negative CHECK (quantity >= 0),
  CONSTRAINT chk_stocks_reserved_within_quantity CHECK (reserved_quantity >= 0 AND reserved_quantity <= quantity)
);
