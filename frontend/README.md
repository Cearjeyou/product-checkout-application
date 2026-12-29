# Frontend

Aplicación web del proyecto, construida con React 19, Vite 8 y TypeScript, con estilos de Tailwind CSS 4.

## Requisitos

- [pnpm](https://pnpm.io) 12. El campo `packageManager` de `package.json` fija la versión 12.11.2.
- Node.js 24.24.0, la versión fijada en `.nvmrc`. Un gestor de versiones como [fnm](https://github.com/Schniz/fnm) o [nvm](https://github.com/nvm-sh/nvm) la instala y la activa a partir de ese archivo.

## Instalación

```bash
pnpm install
```

## Ejecución

| Comando        | Qué hace                                               |
| -------------- | ------------------------------------------------------ |
| `pnpm dev`     | Levanta la app y la actualiza cuando cambia un archivo |
| `pnpm build`   | Revisa los tipos y compila la app en `dist/`           |
| `pnpm preview` | Sirve la versión compilada                             |

`pnpm dev` deja la app en `http://localhost:5173`.

La app pide los datos a la API en su mismo origen, bajo `/api`. `pnpm dev` y `pnpm preview` reenvían esas peticiones a `http://localhost:3000`, donde debe estar corriendo el [backend](../backend/README.md).

## Pruebas

| Comando           | Qué hace                                                                      |
| ----------------- | ----------------------------------------------------------------------------- |
| `pnpm test`       | Ejecuta las pruebas, que están junto al código en `src/`, y mide la cobertura |
| `pnpm test:watch` | Ejecuta las pruebas cada vez que cambia un archivo, sin medir la cobertura    |

Las pruebas usan Jest y React Testing Library. Los comandos ejecutan Jest con la opción `--experimental-vm-modules` de Node porque React Router solo se publica como módulos ES, y `jest.environment.ts` agrega a jsdom las API del navegador que le faltan. Cada archivo de prueba lleva el nombre del archivo que prueba y termina en `.test.tsx` o `.test.ts`.

`pnpm test` falla si la cobertura global de líneas, sentencias, funciones o ramas es menor de 80%. El reporte navegable queda en `coverage/index.html`.

## Estructura

El código de `src/` se organiza por funcionalidad.

| Ruta                     | Contenido                                                |
| ------------------------ | -------------------------------------------------------- |
| `src/main.tsx`           | Punto de entrada: monta la app en la página              |
| `src/App.tsx`            | Componente raíz                                          |
| `src/index.css`          | Estilos globales; carga Tailwind                         |
| `src/app/`               | Configuración global de la app                           |
| `src/features/<nombre>/` | Componentes, estado y pruebas de una funcionalidad       |
| `src/shared/`            | Componentes y utilidades que usan varias funcionalidades |

Un archivo importa a otro de su misma carpeta con una ruta relativa, y a uno de otra carpeta con el alias `@/`, que apunta a `src/`.

## Estilos

Los estilos se escriben con clases de Tailwind y parten del móvil: una clase sin prefijo aplica a todos los tamaños de pantalla, y una con prefijo, como `md:`, aplica desde ese ancho hacia arriba.

## Calidad del código

| Comando             | Qué hace                                            |
| ------------------- | --------------------------------------------------- |
| `pnpm lint`         | Revisa el código con oxlint                         |
| `pnpm format`       | Da formato a los archivos del proyecto con Prettier |
| `pnpm format:check` | Comprueba el formato sin modificar archivos         |

`pnpm lint` falla con cualquier hallazgo de la categoría `correctness` de oxlint, que incluye reglas basadas en los tipos de TypeScript.

Prettier ordena las clases de Tailwind con `prettier-plugin-tailwindcss`.

El workflow de GitHub Actions `.github/workflows/ci.yml` ejecuta el lint, la comprobación de formato, las pruebas y la compilación en cada pull request hacia `develop` y `main`.
