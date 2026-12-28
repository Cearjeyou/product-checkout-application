# product-checkout-application
Product checkout app with credit card payments. Built with React, Redux Toolkit, NestJS and PostgreSQL

## Modelo de datos

La base de datos es PostgreSQL 18 y tiene 15 tablas. Cubren los productos con sus tallas y su disponibilidad, los clientes, las órdenes con sus transacciones y las entregas, además de las tarifas y el catálogo de departamentos y ciudades.

![Diagrama entidad-relación con las 15 tablas del modelo y sus relaciones](database/docs/data-model.png)

El diseño completo, con las columnas, las restricciones y las decisiones tomadas, está en [database/docs/data-model.md](database/docs/data-model.md).
