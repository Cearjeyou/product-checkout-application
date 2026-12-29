# AGENTS.md

## Commands

`backend/` and `frontend/` are separate pnpm projects. Run each command inside the project's folder.

Each project pins its Node version in `.nvmrc` and nothing checks it: activate that version, for example with `fnm use`, before running the commands.

| Purpose                  | `backend/`                          | `frontend/`                         |
| ------------------------ | ----------------------------------- | ----------------------------------- |
| Install dependencies     | `pnpm install`                      | `pnpm install`                      |
| Unit tests with coverage | `pnpm test`                         | `pnpm test`                         |
| One test file            | `pnpm test <file> --coverage=false` | `pnpm test <file> --coverage=false` |
| End-to-end tests         | `pnpm test:e2e`                     |                                     |
| Lint                     | `pnpm lint`                         | `pnpm lint`                         |
| Format                   | `pnpm format`                       | `pnpm format`                       |
| Format check             | `pnpm format:check`                 | `pnpm format:check`                 |
| Type check and build     | `pnpm build`                        | `pnpm build`                        |
| Start the local database | `pnpm db:up`                        |                                     |
| Apply the migrations     | `pnpm db:migrate`                   |                                     |
| Load the seed            | `pnpm db:seed`                      |                                     |
| Stop the local database  | `pnpm db:down`                      |                                     |

A single test file needs `--coverage=false`: with coverage on, the run fails the 80% threshold even when the test passes.

The `db:*` scripts need Docker running and `backend/.env`. The backend's end-to-end tests need the database started with `pnpm db:up`.

Before reporting a change as done, run the tests, the lint, the format check and the build of each project it touches.

## Dependencies

- Use pnpm for every package-manager command in `backend/` and `frontend/`, registry lookups included (`pnpm view`, `pnpm dlx`). Never npm, npx or yarn.
- Before recommending or using a library, version or API, check the current version in the npm registry and the official documentation. Do not rely on memory.
- Declare exact versions, with no `^` or `~`. `saveExact` in each `pnpm-workspace.yaml` makes `pnpm add` save them that way.
- Adding, removing or upgrading a dependency is the user's decision. Propose the package and the version you checked, and wait for the answer.
- pnpm does not run a dependency's build script unless `allowBuilds` in `pnpm-workspace.yaml` allows it. When a new dependency asks for one, ask before allowing or denying it.

## Database

- Flyway owns the schema. A change to a table, a constraint or an index is a new file in `database/migrations`, named `V<yyyyMMdd>_<HHmm>__<description>.sql` with the date and time it is created. Never edit a migration that is already merged: Flyway compares checksums and refuses to migrate.
- TypeORM only reads and writes: `synchronize` stays `false` and there are no TypeORM migrations.
- Seed files in `database/seed` are Flyway repeatable migrations, named `R__<nn>_<description>.sql`. End every `INSERT` with `ON CONFLICT ... DO NOTHING` on the table's unique key, so that the seed only adds what is missing.
- A column that holds one of a set of allowed values gets no enum type and no `CHECK` on its values: the code validates it. Every other rule of `database/docs/data-model.md` is a named constraint in the database.
- Change `database/docs/data-model.md` and `data-model.dbml` together with the migration. The user exports `data-model.png` from dbdiagram.io.

## Infrastructure

- `infrastructure/` defines the deployed store, its API and its database with Terraform. Its README has the commands. Run `terraform fmt -check` and `terraform validate` there after a change.
- `terraform apply` and `terraform destroy` spend or delete the user's resources: show the plan and its cost, and wait for the answer.
- `terraform.tfvars` holds the values of the user's deployment and git ignores it. Every variable without a default is in `terraform.tfvars.example` with an example value.
- A secret is never a Terraform variable. Terraform generates it with an ephemeral resource, or the user saves it in Secrets Manager.
- A backend variable without a default is also added to `api_environment` or `api_secrets` in `api.tf`: the deployed API does not start without it.

## Git workflow

- `develop` is the integration branch: branches start from it and pull requests target it. `main` is updated only from `develop`.
- One branch per issue, named `<type>/<issue-number>-<short-english-slug>` with type `feat`, `fix`, `chore`, `docs` or `test`. Create it linked to the issue: `gh issue develop <number> --name <branch> --base develop --checkout`.
- Commit messages follow Conventional Commits, in English, on one line. Each stage of the work gets its own commit.
- A pull request takes the title of the issue it closes. Its description starts with `Closes #<number>`, followed by the sections `Qué incluye`, `Criterios de aceptación de la issue`, `Decisiones` when there are any, and `Cómo revisarlo`.
- Pull requests are merged with a merge commit, not squashed, so every commit stays in the history.
- The user creates the commits, pushes and merges. Give the commands and wait. Agree the branch name and the pull request description with the user before creating them.

## Conventions

- Code, commit messages, branch names and these instruction files are in English. README files and other documents, issues and pull requests are in Spanish. The frontend's interface text is in Spanish.
- Refer to the payment provider by its role, not by its name, everywhere: `payment gateway` in code, file names, commit messages and branch names, `pasarela de pago` in documents, issues and pull requests.
- Keys, tokens and credentials never go into a tracked file, an issue or a pull request.
- Write code without comments. To add one, propose its text and place first; this covers comments that a generator or template brings.
- Documents describe what exists. Leave out remarks about what could change or be added later.
- Put each open design decision to the user as a question, one at a time, with a recommendation and its sources, and apply nothing until it is answered.
