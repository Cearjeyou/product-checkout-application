# Backend

API del proyecto, construida con NestJS 12 sobre Express y TypeScript.

## Requisitos

- [pnpm](https://pnpm.io) 12. El campo `packageManager` de `package.json` fija la versión 12.11.2.
- Node.js 24.24.0, la versión fijada en `.nvmrc`. Un gestor de versiones como [fnm](https://github.com/Schniz/fnm) o [nvm](https://github.com/nvm-sh/nvm) la instala y la activa a partir de ese archivo.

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

| Comando             | Qué hace                                            |
| ------------------- | --------------------------------------------------- |
| `pnpm lint`         | Revisa el código con oxlint                         |
| `pnpm format`       | Da formato a los archivos del proyecto con Prettier |
| `pnpm format:check` | Comprueba el formato sin modificar archivos         |

`pnpm lint` falla con cualquier hallazgo de la categoría `correctness` de oxlint, que incluye reglas basadas en los tipos de TypeScript.

El workflow de GitHub Actions `.github/workflows/ci.yml` ejecuta el lint, la comprobación de formato, las pruebas y la compilación en cada pull request hacia `develop` y `main`.
