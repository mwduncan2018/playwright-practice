# playwright-package

`@super-apps/test-package`: what every Super Apps test repo shares. It stands in for the package the work
test repos share. `playwright-super-catalog` (Super Catalog) and `playwright-super-portal` (Super Portal) install it the
way a work repo installs the published package.

## What's in it

| Folder in `src/`  | What it holds                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| `config/`         | `definePlaywrightConfig()`, which makes every repo's Playwright config, driven by the `TEST_*` environment variables |
| `reporters/`      | The run history reporter, which keeps each local run's report in the repo's `playwright-history`                 |
| `fixtures/`       | `test` and `expect`, and `testWithUsers()`, which builds a consumer's user fixtures                             |
| `auth/`           | Certificate sign-in through Keycloak, which `testWithUsers()` uses: `certificate()` and `newCertificateContext()` |
| `pages/`          | `BasePage`, which every page object extends                                                                      |
| `test-data/`      | `uniqueSuffix()` and `dateFromToday()`                                                                           |

The package knows no users, roles, apps or test data. Each consumer repo supplies its own accounts,
certificates, page objects and test data, and calls `createBdd()` on its own `test`, so its steps see
every fixture it adds. Anything only one app needs stays in that app's repo.

The package builds each consumer's user fixtures. A consumer calls `testWithUsers()` with three things:

- **`users`:** each user fixture's name and its account. The package needs only the account's
  `certificateFile`; the rest of the account, such as the name the app shows, is the consumer's own.
- **`createPageObjects`:** a function that makes every page object the consumer's steps use, for one page.
- **`checkSignedIn`:** a function that checks the user is signed in, such as the user menu showing their name.

It returns `test` with one fixture per user. For each user the package opens a browser context with the
account's certificate, offered only to Keycloak (`certificate()` finds the file in `TEST_CERTIFICATE_FOLDER`,
with `TEST_CERTIFICATE_PASSPHRASE`, and `newCertificateContext()` opens the context). It makes the page objects,
goes to the app, which signs in through Keycloak by itself, and runs `checkSignedIn`. Then it hands the steps
the user: every page object, plus `page` and `account`, such as `adminUser.productsPage`. It closes the browser
context afterwards. Each user fixture has a 90-second timeout of its own, apart from the test's, for apps
that take a long time to sign in. A consumer extends the returned `test` with its other fixtures, and can
extend a user fixture under the same name to add a rule of its own, such as a tag check. See
[USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md).

## How a consumer uses it

- `package.json` installs a packed version: `"@super-apps/test-package": "file:../playwright-package/releases/super-apps-test-package-9.0.0.tgz"`.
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
