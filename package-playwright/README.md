# package-playwright

`@super-apps/test-package`: what every Super Apps test repo shares. It stands in for the package the work
test repos share. `charlie-playwright` (Super Catalog) and `epsilon-playwright` (Super Portal) install it the
way a work repo installs the published package.

## What's in it

| Folder in `src/`  | What it holds                                                                                                   |
| ----------------- | --------------------------------------------------------------------------------------------------------------- |
| `config/`         | The Playwright config every repo re-exports, driven by the `TEST_*` environment variables                        |
| `reporters/`      | The run history reporter, which keeps each local run's report in the repo's `playwright-history`                 |
| `fixtures/`       | `test` and `expect`, and the fixture builders `signedInUserFixture()`, `signedOutUserFixture()` and `testDataFixture()` |
| `auth/`           | Certificate sign-in through Keycloak: `certificate()`, `newCertificateContext()`, `signInWithCertificate()` and their errors |
| `pages/`          | `BasePage`, which every page object extends, and `KeycloakPage` and `OAuth2ProxyPage`                            |
| `test-data/`      | `uniqueSuffix()` and `dateFromToday()`                                                                           |

The package knows no users, roles, apps or test data. Each consumer repo supplies its own accounts,
certificates, page objects and test data, and calls `createBdd()` on its own `test`, so its steps see
every fixture it adds. Anything only one app needs stays in that app's repo.

A **fixture builder** is a function that returns a fixture. The package owns how a user signs in, and
the consumer says who, in one line: `adminUser: signedInAs('admin')`, where `signedInAs` hands the
account, its certificate, the app's page objects and its user menu to `signedInUserFixture()`.

## How a consumer uses it

- `package.json` installs a packed version: `"@super-apps/test-package": "file:../package-playwright/releases/super-apps-test-package-1.0.0.tgz"`.
- `playwright.config.ts` is two lines:

  ```ts
  import config from '@super-apps/test-package/playwright.config';

  export default config;
  ```

- The repo has the layout the config expects: `features/*.feature`, `steps/*.steps.ts` and
  `fixtures.ts` at its root, and a `.env` with the `TEST_*` variables (see a consumer's `.env.example`).
  Paths in the config are the consumer's, from the folder Playwright runs in; only the reporter is
  the package's own file.

## Releasing a version

Playwright doesn't compile TypeScript inside `node_modules`, so the package ships JavaScript: `tsc`
builds `src/` into `dist/`, with `.d.ts` files so consumers keep their types.

1. Change `src/`, then run `npm run typecheck` and `npm run lint`.
2. Raise `version` in `package.json`.
3. `npm run release` builds `dist/` and packs it into `releases/super-apps-test-package-<version>.tgz`.
4. In each consumer, point `package.json` at the new `.tgz`, run `npm install`, and run its scenarios.

`@playwright/test` and `playwright-bdd` are peer dependencies, so a consumer has one copy of each; they're
also dev dependencies here, for type checking.

Unlike at work, there's no registry: `releases/` plays its part, and each consumer pins a version by
its `.tgz` file name.
