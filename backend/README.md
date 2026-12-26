# Backend

API del proyecto, construida con NestJS 12 sobre Express y TypeScript.

## Requisitos

- [pnpm](https://pnpm.io) 12.
- Node.js 24. pnpm descarga la versión fijada en `package.json` al instalar las dependencias; no hace falta instalarla aparte.

## Instalación

```bash
pnpm install
```

## Ejecución

| Comando           | Qué hace                                              |
| ----------------- | ----------------------------------------------------- |
| `pnpm start:dev`  | Levanta la API y la reinicia cuando cambia un archivo |
| `pnpm build`      | Compila el proyecto en `dist/`                        |
| `pnpm start:prod` | Ejecuta la versión compilada                          |

La API escucha en el puerto de la variable de entorno `PORT`. Si no está definida, usa el 3000.

## Pruebas

| Comando           | Qué hace                                                                                |
| ----------------- | --------------------------------------------------------------------------------------- |
| `pnpm test`       | Ejecuta las pruebas unitarias, que están junto al código en `src/`, y mide la cobertura |
| `pnpm test:watch` | Ejecuta las pruebas unitarias cada vez que cambia un archivo, sin medir la cobertura    |
| `pnpm test:e2e`   | Ejecuta las pruebas de extremo a extremo, que están en `test/`                          |

`pnpm test` falla si la cobertura global de líneas, sentencias, funciones o ramas es menor de 80%. El reporte navegable queda en `coverage/index.html`.

La prueba `src/architecture.spec.ts` comprueba que las capas `domain` y `application` solo importan archivos de esas capas, sin el framework ni librerías externas.

## Calidad del código

| Comando       | Qué hace                          |
| ------------- | --------------------------------- |
| `pnpm lint`   | Revisa el código con oxlint       |
| `pnpm format` | Da formato al código con Prettier |
