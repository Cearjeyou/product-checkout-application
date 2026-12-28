CREATE TABLE countries (
  id uuid NOT NULL DEFAULT uuidv7(),
  iso_code varchar(2) NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_countries PRIMARY KEY (id),
  CONSTRAINT uq_countries_iso_code UNIQUE (iso_code),
  CONSTRAINT chk_countries_iso_code_format CHECK (iso_code ~ '^[A-Z]{2}$')
);

CREATE TABLE departments (
  id uuid NOT NULL DEFAULT uuidv7(),
  country_id uuid NOT NULL,
  shipping_zone_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_departments PRIMARY KEY (id),
  CONSTRAINT fk_departments_country_id FOREIGN KEY (country_id) REFERENCES countries (id),
  CONSTRAINT fk_departments_shipping_zone_id FOREIGN KEY (shipping_zone_id) REFERENCES shipping_zones (id),
  CONSTRAINT uq_departments_country_code UNIQUE (country_id, code)
);

CREATE TABLE cities (
  id uuid NOT NULL DEFAULT uuidv7(),
  department_id uuid NOT NULL,
  code text NOT NULL,
  name text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT pk_cities PRIMARY KEY (id),
  CONSTRAINT fk_cities_department_id FOREIGN KEY (department_id) REFERENCES departments (id),
  CONSTRAINT uq_cities_department_code UNIQUE (department_id, code)
);
