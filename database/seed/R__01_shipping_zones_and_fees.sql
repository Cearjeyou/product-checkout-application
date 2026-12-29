INSERT INTO shipping_zones (code, name)
VALUES
  ('REGIONAL', 'Regional'),
  ('NATIONAL', 'Nacional'),
  ('SPECIAL', 'Trayecto especial')
ON CONFLICT (code) DO NOTHING;

INSERT INTO base_fees (amount_in_cents, currency)
VALUES (300000, 'COP')
ON CONFLICT (currency) WHERE valid_to IS NULL DO NOTHING;

INSERT INTO delivery_fees (shipping_zone_id, amount_in_cents, currency)
SELECT shipping_zones.id, fee.amount_in_cents, 'COP'
FROM (
  VALUES
    ('REGIONAL', 800000),
    ('NATIONAL', 1400000),
    ('SPECIAL', 3000000)
) AS fee (zone_code, amount_in_cents)
JOIN shipping_zones ON shipping_zones.code = fee.zone_code
ON CONFLICT (shipping_zone_id, currency) WHERE valid_to IS NULL DO NOTHING;
