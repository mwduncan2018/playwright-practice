# playwright-package

`@super-apps/test-package`: what every Super Apps test repo shares. It stands in for the package the work
test repos share. `playwright-super-catalog` (Super Catalog) and `playwright-super-portal` (Super Portal) install it the
way a work repo installs the published package.

## What's in it

| Folder in `src/`  | What it holds                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| `config/`         | `definePlaywrightConfig()`, which makes every repo's Playwright config, driven by the `TEST_*` environment variables |
| `reporters/`      | The run history reporter, which keeps each local run's report in the repo's `playwright-history`                 |
| `fixtures/`       | `test` and `expect`, which every consumer extends with its own fixtures                                         |
| `auth/`           | Certificate sign-in through Keycloak: `certificate()` and `newCertificateContext()`                              |
| `pages/`          | `BasePage`, which every page object extends                                                                      |
| `test-data/`      | `uniqueSuffix()` and `dateFromToday()`                                                                           |

The package knows no users, roles, apps or test data. Each consumer repo supplies its own accounts,
certificates, page objects and test data, and calls `createBdd()` on its own `test`, so its steps see
every fixture it adds. Anything only one app needs stays in that app's repo.

The package attaches a user's certificate to a browser: `certificate()` finds a certificate file by its name, with the passphrase, and
`newCertificateContext()` opens a browser context with it, offered only to Keycloak. Each consumer builds its own
users in its `fixtures.ts`: it opens that context, goes to the app, which signs in through Keycloak by itself, and
checks that the user menu shows the user's name. See [USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md).

## How a consumer uses it

- `package.json` installs a packed version: `"@super-apps/test-package": "file:../playwright-package/releases/super-apps-test-package-6.0.0.tgz"`.
- `playwright.config.ts` is two lines, and passes the repo's own folder:

  ```ts
  import { definePlaywrightConfig } from '@super-apps/test-package/playwright.config';

  export default definePlaywrightConfig(__dirname);
  ```

- The repo has the layout the config expects: `features/*.feature`, `steps/*.steps.ts` and
  `fixtures.ts` at its root, and a `.env` with the `TEST_*` variables (see a consumer's `.env.example`).
  Every path in the config, including `TEST_CERTIFICATE_FOLDER`, is worked out from the folder the
  repo passes in, never from the folder Playwright was started from. That matters because VS Code's
  Playwright extension starts Playwright from the workspace folder, which can be a parent of the repo.
  Only the reporter is the package's own file.
- The package's config file is named `define-playwright-config.ts`, not `playwright.config.ts`, so
  VS Code's Playwright extension doesn't mistake it for a repo's config: the extension loads every
  `*playwright*.config.*` file outside `node_modules`.

## Releasing a version

Playwright doesn't compile TypeScript inside `node_modules`, so the package ships JavaScript: `tsc`
builds `src/` into `dist/`, with `.d.ts` files so consumers keep their types.

1. Change `src/`, then run `npm run typecheck` and `npm run lint`.
2. Raise `version` in `package.json`.
3. `npm run release` builds `dist/` and packs it into `releases/super-apps-test-package-<version>.tgz`.
4. In each consumer, point `package.json` at the new `.tgz`, run `npm install`, and run its scenarios.

Everything a consumer needs comes from the package. `@playwright/test` and `playwright-bdd` are the package's own
dependencies, so a consumer lists only the package and gets both, with their `playwright` and `bddgen` commands. A
consumer never adds its own copy of either. The package re-exports `createBdd` and the Playwright types consumers use,
such as `Page` and `Locator`, so consumers import nothing straight from `@playwright/test` or `playwright-bdd`.

Unlike at work, there's no registry: `releases/` plays its part, and each consumer pins a version by
its `.tgz` file name.
