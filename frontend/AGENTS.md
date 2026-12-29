# AGENTS.md

The versions of Vite, React, TypeScript, Tailwind CSS and Jest in this app are likely newer than what you know. https://vite.dev/llms.txt and https://react.dev/llms.txt index the documentation of Vite and React.

`README.md` defines where new code goes and how files import each other. Read its `Estructura` section before adding a file: the folders it lists are created with their first file.

Vite exposes a variable to browser code only when its name starts with `VITE_`, and the value of each one the code reads is written into the built files, where anyone can read it. Use that prefix only for public values, and do not expose other variables through `define` in `vite.config.ts`.
