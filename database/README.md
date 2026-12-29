# Base de datos

La tienda usa PostgreSQL 18. Esta carpeta reúne el diseño de la base de datos, las migraciones que la crean y sus datos iniciales.

| Ruta | Contenido |
|---|---|
| [docs/data-model.md](docs/data-model.md) | Modelo de datos: diagrama entidad-relación, tablas, restricciones y decisiones de diseño |
| [docs/data-model.dbml](docs/data-model.dbml) | El mismo modelo en DBML, para verlo como diagrama en dbdiagram.io |
| [docs/data-model.png](docs/data-model.png) | Diagrama exportado desde dbdiagram.io. Se vuelve a exportar cada vez que cambia el DBML |
| [compose.yaml](compose.yaml) | Servicios de Docker Compose: PostgreSQL 18.7 y Flyway 13.15.0 |
| [migrations/](migrations) | Migraciones de Flyway que crean las 15 tablas del modelo, con sus restricciones e índices |
| [seed/](seed) | Datos iniciales, como migraciones repetibles de Flyway |
| [Dockerfile](Dockerfile) | Imagen de Flyway con las migraciones y los datos iniciales, para la base de datos desplegada |
| [certs/](certs) | Certificados públicos con los que se verifica la conexión a Amazon RDS |

Los comandos que levantan la base de datos, aplican las migraciones y cargan los datos iniciales están en [backend/README.md](../backend/README.md#base-de-datos).

## Migraciones

Cada archivo de `migrations/` se llama `V<AAAAMMDD>_<HHMM>__<descripción>.sql`, con la fecha y la hora en que se creó. Flyway los aplica en ese orden, cada uno en una transacción, y anota los aplicados en la tabla `flyway_schema_history`. Si un archivo ya aplicado cambia, Flyway se detiene con un error.

## Datos iniciales

Los archivos de `seed/` son migraciones repetibles: Flyway las aplica en orden alfabético y las vuelve a aplicar solo cuando su contenido cambia. Cada `INSERT` termina con `ON CONFLICT ... DO NOTHING` sobre la clave única de su tabla, así que el seed inserta lo que falta y no modifica lo que ya existe. Su historial está en la tabla `flyway_seed_history`.

| Archivo | Qué carga |
|---|---|
| `R__01_shipping_zones_and_fees.sql` | Las tres zonas de envío, la tarifa base y la tarifa de envío de cada zona |
| `R__02_locations.sql` | Colombia, sus 33 departamentos con su zona de envío y 1.122 municipios |
| `R__03_catalog.sql` | 21 productos, sus 133 tallas y el stock de cada talla |
| `R__04_product_images.sql` | 105 imágenes, cinco por producto: de lado, en tres cuartos, desde arriba, por detrás y la suela |

Los departamentos y municipios provienen del conjunto de datos [DIVIPOLA- Códigos municipios](https://www.datos.gov.co/d/gdxc-w37w) del Departamento Administrativo Nacional de Estadística (DANE), con corte al 30 de diciembre de 2024 y licencia Creative Commons Atribución-CompartirIgual 4.0. Son 1.103 municipios, 18 áreas no municipalizadas y la isla de San Andrés. La fuente publica los nombres en mayúsculas; aquí se guardan con mayúscula inicial.
