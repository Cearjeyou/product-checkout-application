# Shoes Star

Shoes Star es un e-commerce de zapatos integrado con una pasarela de pago. El cliente elige sus tallas, paga con tarjeta de crédito e ingresa la dirección donde recibe su compra.

La aplicación tiene una web en React, una API en NestJS y una base de datos PostgreSQL, y está desplegada en AWS.

![Lista de productos de la tienda en escritorio](docs/screenshots/store-desktop.webp)

| Producto | Tarjeta | Resumen | Pago aprobado |
|---|---|---|---|
| ![Detalle de un producto con su foto, precio y tallas](docs/screenshots/product.webp) | ![Formulario de la tarjeta de crédito con su vista previa](docs/screenshots/card.webp) | ![Resumen de la compra con el subtotal, la tarifa base, el envío y el total](docs/screenshots/summary.webp) | ![Pago aprobado con el número de la orden y de la transacción](docs/screenshots/payment.webp) |

## Enlaces

| Qué | Dirección |
|---|---|
| Tienda | https://d1tt04zua5c8kp.cloudfront.net |
| Documentación de la API (Swagger) | https://d1tt04zua5c8kp.cloudfront.net/api/docs |
| Tablero del proyecto | https://github.com/users/Cearjeyou/projects/4 |
| Issues | https://github.com/Cearjeyou/product-checkout-application/issues?q=is%3Aissue |

## Probar una compra

Los pagos usan el ambiente de pruebas de la pasarela, así que no se cobra dinero real. Sirve cualquier nombre, cualquier vencimiento futuro y cualquier código de 3 dígitos.

| Tarjeta | Resultado |
|---|---|
| 4242 4242 4242 4242 | Aprobado |
| 4111 1111 1111 1111 | Rechazado |

1. Elegir un producto y una talla, y agregarla a la compra.
2. En la compra, pulsar "Pay with credit card" y completar la tarjeta y la entrega.
3. Revisar el resumen, aceptar los contratos y pagar.
4. Esperar el resultado, que tarda unos segundos. Si el pago se rechaza, se puede intentar de nuevo con otra tarjeta.

## Tecnologías

| Parte | Tecnologías |
|---|---|
| Web | React 19, TypeScript, Vite, Redux Toolkit, TanStack Query, React Router, React Hook Form, Zod y Tailwind CSS |
| API | NestJS 12, TypeScript, TypeORM y Swagger |
| Base de datos | PostgreSQL 18, con migraciones de Flyway |
| Pruebas y calidad | Jest, React Testing Library, oxlint, Prettier y GitHub Actions |
| Infraestructura | Terraform y AWS: CloudFront, S3, ECS, RDS y Secrets Manager |

## Arquitectura

```mermaid
flowchart LR
  N[Navegador] --> C[CloudFront]
  C -->|web| S[S3]
  C -->|/api| A[API en ECS]
  A --> D[(PostgreSQL en RDS)]
  A -->|cobra y consulta| P[Pasarela de pago]
  N -->|tarjeta cifrada| P
```

La web y la API responden desde el mismo dominio. Los datos de la tarjeta van cifrados del navegador a la pasarela, que devuelve un token. La API cobra con ese token y nunca recibe la tarjeta.

La API usa arquitectura hexagonal. Cada módulo separa tres capas:

- **Dominio:** las reglas de la tienda, sin depender del framework ni de la base de datos.
- **Aplicación:** los casos de uso y los puertos, que son las interfaces de lo que necesitan.
- **Infraestructura:** los controladores HTTP, la base de datos, la pasarela y las tareas programadas.

Los errores esperados, como una talla sin unidades, se devuelven como resultados y no como excepciones (Railway Oriented Programming).

## Estructura de carpetas

```text
├── backend/
│   ├── src/
│   │   ├── config/          Variables de entorno
│   │   ├── modules/         health, locations, orders y products
│   │   │   └── orders/
│   │   │       ├── domain/
│   │   │       ├── application/
│   │   │       └── infrastructure/
│   │   └── shared/          Lo que usan varios módulos
│   └── test/                Pruebas de extremo a extremo
├── frontend/
│   └── src/
│       ├── app/             Configuración global
│       ├── features/        products, cart, payment, delivery y summary
│       └── shared/          Componentes y utilidades comunes
├── database/
│   ├── migrations/          Esquema, en SQL
│   ├── seed/                Datos iniciales
│   └── docs/                Modelo de datos
├── infrastructure/          Despliegue en AWS con Terraform
├── docs/                    Capturas de la tienda
├── .github/workflows/       Integración continua con GitHub Actions
├── .claude/                 Permisos de Claude Code
└── AGENTS.md, CLAUDE.md     Instrucciones para los agentes de IA
```

## Cómo funciona la compra

1. **Total.** Es la suma de los productos, la tarifa base y el envío, que depende de la zona de la ciudad. Lo calcula la API: la web nunca envía montos.
2. **Reserva.** Al crear la orden se reservan sus unidades y se crea una transacción en `PENDING`. El cliente tiene 15 minutos para pagar.
3. **Pago.** La API envía el cobro a la pasarela y consulta el resultado:

| Resultado | Qué pasa |
|---|---|
| Aprobado | La orden queda pagada, la entrega asignada y las unidades salen del inventario |
| Rechazado o con error | La orden sigue pendiente con sus unidades reservadas, y se puede intentar de nuevo |
| Cancelada o vencida sin pagar | Las unidades vuelven a estar disponibles |

**Sin compras ni cobros duplicados.** Cada compra y cada nuevo intento de pago llevan una clave única (`Idempotency-Key`). Si la solicitud se repite, la API devuelve lo que ya existe. Una transacción se envía a cobrar una sola vez.

**Polling en lugar de webhook.** La API consulta a la pasarela cada 3 segundos hasta tener el resultado. La alternativa es un webhook, con el que la pasarela avisa cuando el pago termina. Se usó polling porque no se tenía acceso a la configuración del webhook en la cuenta de la pasarela. Además, funciona igual en local y desplegado, sin exponer una ruta pública ni verificar la firma de cada aviso.

## Modelo de datos

La base de datos es PostgreSQL 18 y tiene 15 tablas. Cubren los productos con sus tallas y su disponibilidad, los clientes, las órdenes con sus transacciones y las entregas, además de las tarifas y el catálogo de departamentos y ciudades.

![Diagrama entidad-relación con las 15 tablas del modelo y sus relaciones](database/docs/data-model.png)

El diseño completo, con las columnas, las restricciones y las decisiones tomadas, está en [database/docs/data-model.md](database/docs/data-model.md).

## Correr el proyecto en local

Se necesitan Node.js 24.24.0, pnpm 12 y Docker.

1. Preparar la API y su base de datos, en `backend/`:

   ```bash
   pnpm install
   cp .env.example .env
   pnpm db:up
   pnpm db:migrate
   pnpm db:seed
   pnpm start:dev
   ```

2. Levantar la web, en `frontend/` y en otra terminal:

   ```bash
   pnpm install
   pnpm dev
   ```

La tienda queda en `http://localhost:5173` y Swagger en `http://localhost:3000/api/docs`.

Con los valores de ejemplo de `.env` se puede recorrer el catálogo y armar la compra. Para pagar hay que poner en las variables `PAYMENT_GATEWAY_*` la dirección y las llaves del ambiente de pruebas de la pasarela.

## Pruebas y cobertura

Cobertura de las pruebas unitarias, con Jest:

| Proyecto | Pruebas | Sentencias | Ramas | Funciones | Líneas |
|---|---|---|---|---|---|
| Backend | 600 | 100% | 100% | 100% | 100% |
| Frontend | 241 | 99,68% | 97,81% | 99,61% | 99,67% |

`pnpm test` ejecuta las pruebas y mide la cobertura en cada carpeta, y falla si baja de 80%. El backend tiene además pruebas de extremo a extremo contra una base de datos real, con `pnpm test:e2e`.

## Organización del trabajo

El trabajo se dividió en issues, cada una con su alcance y sus criterios de aceptación, y se siguió en un tablero de GitHub Projects. Cada issue tiene su rama y su pull request hacia `develop`, y `main` se actualiza desde `develop`.

## Integración continua

El workflow [ci.yml](.github/workflows/ci.yml) corre en GitHub Actions con cada pull request y cada cambio en `develop` y `main`:

| Trabajo | Qué revisa |
|---|---|
| `backend` | Lint, formato, pruebas unitarias con cobertura, pruebas de extremo a extremo con PostgreSQL y compilación |
| `frontend` | Lint, formato, pruebas con cobertura y compilación |
| `secret-scan` | Que los commits del pull request no contengan llaves ni contraseñas |

## Configuración de Claude Code

El proyecto se desarrolló con ayuda de Claude Code, y su configuración está en el repositorio:

- [.claude/settings.json](.claude/settings.json) le impide leer los archivos `.env`, donde están las llaves.
- [AGENTS.md](AGENTS.md) reúne los comandos, las convenciones y el flujo de trabajo con Git. `backend/` y `frontend/` tienen el suyo, y cada `CLAUDE.md` lo carga.

## Imágenes

Las fotos de los productos, la imagen del encabezado y el ícono de la tienda se generaron con inteligencia artificial, con el MCP de Higgsfield conectado a Claude.

## Seguridad

- **Tarjeta:** va cifrada del navegador a la pasarela. No pasa por la API ni se guarda.
- **Órdenes:** cada una tiene su propio token de acceso, necesario para consultarla, pagarla o cancelarla.
- **Datos de entrada:** la API valida cada solicitud y rechaza los campos que no espera.
- **Abuso:** hay un límite de solicitudes por dirección IP, más estricto al crear órdenes y pagar.
- **Navegador:** todo va por HTTPS, y las cabeceras de seguridad solo permiten el código y las conexiones de la tienda.
- **Llaves:** en AWS están en Secrets Manager, fuera del código.
- **Calificación:** A+ en [Mozilla Observatory](https://developer.mozilla.org/en-US/observatory/analyze?host=d1tt04zua5c8kp.cloudfront.net), con 130 puntos, medida el 29 de diciembre de 2026.

## Más detalle

| Carpeta | Qué explica |
|---|---|
| [backend](backend/README.md) | Variables, rutas de la API, errores y pruebas |
| [frontend](frontend/README.md) | Comandos, estructura y estilos |
| [database](database/README.md) | Migraciones y datos iniciales |
| [infrastructure](infrastructure/README.md) | Despliegue en AWS |
