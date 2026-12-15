# Certificate sign-in: building it in another package

How to add certificate sign-in to a different test package, such as one at work that has its own config and
environment variables but no sign-in yet. The package's part is two small files: one attaches a certificate to a
browser, and one builds each consumer's user fixtures. Each consumer repo's part is in
[USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md).

The code below is copied from this package's `src/`. The same files are on GitHub, in `playwright-package/src/` of
the `playwright-practice` repo.

## How it works

1. The consumer calls the package's `testWithUsers()` with its accounts, its page objects and a sign-in check. The
   package returns `test` with one fixture per user.
2. Each user fixture opens a browser context with the user's certificate attached, offered only to Keycloak's address.
3. It goes to the app. oauth2-proxy sends the browser to Keycloak, Keycloak reads the certificate and sends the
   browser back signed in, with no page to fill in.
4. It runs the consumer's check, such as the app's user menu showing the user's name, and hands the user to the steps.

## 1. Find out first

| Question | What it changes |
| --- | --- |
| Are the certificates `.pfx` (or `.p12`) files, or PEM files (a certificate and a separate key)? | `Certificate` and `newCertificateContext()`: see "PEM files" below |
| One passphrase for every certificate in a repo, or one per certificate? | `certificate()` reads one passphrase variable |
| Does only Keycloak's address ask for the certificate, or the apps' addresses too? | `newCertificateContext()`: one `clientCertificates` entry per address |
| What does an app show once someone is signed in, such as a user menu with their name? | Each consumer's `checkSignedIn` |
| Does Keycloak show a "You will be logged in as …" page? | `testWithUsers()` needs a step that selects Continue |
| Is Keycloak's HTTPS certificate trusted by the test machines? | If not, the config needs `use.ignoreHTTPSErrors: true` |
| Which Playwright version do the repos use? | `clientCertificates` needs Playwright 1.46 or later |
| Does Keycloak limit how many sessions one user can have at once? | Every test signs its users in afresh, so tests running at the same time sign the same account in many times. With a limit, run fewer tests at once, or give them different accounts. |

## 2. This repo's names, and yours

| What | Here | Yours |
| --- | --- | --- |
| The package's npm name | `@super-apps/test-package` | |
| Keycloak's address | `TEST_KEYCLOAK_URL` | |
| The certificate folder, relative to a consumer repo | `TEST_CERTIFICATE_FOLDER` | |
| The certificates' passphrase | `TEST_CERTIFICATE_PASSPHRASE` | |
| The app's address, Playwright's `baseURL` | `TEST_APP_URL` | |
| The function that makes a repo's config | `definePlaywrightConfig(repoDir)` | |
| Where each consumer keeps its certificates | `certs/` | |

## 3. The package code

### `src/auth/certificate.ts`

```ts
import path from 'node:path';

import type { Browser, BrowserContext } from '@playwright/test';

export interface Certificate {
  pfxPath: string;
  passphrase: string;
}

export function certificate(fileName: string): Certificate {
  return {
    pfxPath: path.join(process.env.TEST_CERTIFICATE_FOLDER!, fileName),
    passphrase: process.env.TEST_CERTIFICATE_PASSPHRASE!,
  };
}

export function newCertificateContext(browser: Browser, userCertificate: Certificate): Promise<BrowserContext> {
  const keycloakOrigin = new URL(process.env.TEST_KEYCLOAK_URL!).origin;
  return browser.newContext({
    clientCertificates: [{ origin: keycloakOrigin, pfxPath: userCertificate.pfxPath, passphrase: userCertificate.passphrase }],
  });
}
```

- `certificate()` turns a certificate's file name, such as `Test Admin T001.p12`, into its full path and passphrase.
  Each consumer passes the name its file was issued with, so the package assumes nothing about how files are named.
  `.p12` and `.pfx` are the same format, and Playwright's `pfxPath` takes either.
- `newCertificateContext()` opens a new browser context, a private browser with its own cookies, with the certificate
  attached. Playwright offers it only to Keycloak's origin (scheme, host and port). Playwright opens the file here,
  so a wrong path or passphrase fails here.
- Change the variable names to yours. The `!` tells TypeScript the variable is set; nothing checks it at run time.

### `src/fixtures/users.ts`

```ts
import type { Browser, Fixtures, Page } from '@playwright/test';

import { certificate, newCertificateContext } from '../auth/certificate';
import { test } from './fixtures';

export type User<PageObjects, Account> = PageObjects & { page: Page; account: Account };

export interface UsersOptions<UserName extends string, PageObjects, Account extends { certificateFile: string }> {
  users: Record<UserName, Account>;
  createPageObjects: (page: Page) => PageObjects;
  checkSignedIn: (user: User<PageObjects, Account>) => Promise<void>;
}

export function testWithUsers<UserName extends string, PageObjects, Account extends { certificateFile: string }>(options: UsersOptions<UserName, PageObjects, Account>) {
  const userFixtures: Record<string, unknown> = {};
  for (const [userName, account] of Object.entries<Account>(options.users)) {
    userFixtures[userName] = [async ({ browser }: { browser: Browser }, use: (user: User<PageObjects, Account>) => Promise<void>) => {
      const browserContext = await newCertificateContext(browser, certificate(account.certificateFile));
      const page = await browserContext.newPage();
      const user = { ...options.createPageObjects(page), page, account };
      await page.goto('/');
      await options.checkSignedIn(user);
      await use(user);
      await browserContext.close();
    }, { timeout: 90_000 }];
  }
  return test.extend<Record<UserName, User<PageObjects, Account>>>(userFixtures as Fixtures<Record<UserName, User<PageObjects, Account>>>);
}
```

- `test` is the package's own `test`, the one it already exports (here, playwright-bdd's).
- `testWithUsers()` makes one fixture per entry in `users`, named by its key, such as `adminUser`. Each consumer names
  its own users and accounts, so the package assumes no roles or users. It needs only each account's `certificateFile`.
- The generics (`UserName`, `PageObjects`, `Account`) carry each consumer's own names and page objects into the types,
  so a step's `adminUser.productsPage` is type-checked and autocompleted.
- The fixtures are built in a loop, which TypeScript can't check against Playwright's fixture types, so the last line
  tells it what they are (`as Fixtures<…>`).
- Each fixture's first parameter must stay `{ browser }`, written out like that: Playwright reads it to know which
  fixtures this one needs.
- `{ timeout: 90_000 }` gives each user fixture its own 90 seconds, apart from the test's 30, for apps that take long
  to sign in. Change it to suit yours.

### `src/index.ts`

Export the function and its types, alongside whatever your package already exports:

```ts
export { type User, type UsersOptions, testWithUsers } from './fixtures/users';
```

`certificate()` and `newCertificateContext()` are used only inside the package, so they aren't exported.

### PEM files

If the certificates are a certificate file and a key file instead of one `.p12` or `.pfx` file:

```ts
export interface Certificate {
  certPath: string;
  keyPath: string;
  passphrase?: string;
}
```

```ts
clientCertificates: [{ origin: keycloakOrigin, certPath: userCertificate.certPath, keyPath: userCertificate.keyPath, passphrase: userCertificate.passphrase }],
```

and have `certificate()` return both paths.

### More addresses

If the apps' addresses ask for the certificate too, add one entry per address to `clientCertificates`, each with the
same file and passphrase.

### The config: make the certificate folder a full path

Consumers set the certificate folder relative to their repo, such as `certs`. Playwright doesn't always start from
the repo's folder (VS Code's Playwright extension starts from the workspace folder), so the config makes it a full
path once, and the test workers inherit it. In the function that makes a consumer's config, after loading the
consumer's `.env`, where `repoDir` is the consumer's folder:

```ts
if (process.env.TEST_CERTIFICATE_FOLDER) {
  process.env.TEST_CERTIFICATE_FOLDER = path.resolve(repoDir, process.env.TEST_CERTIFICATE_FOLDER);
}
```

If your config works out the repo's folder from `process.cwd()`, have each consumer pass its own folder instead
(`yourConfigFunction(__dirname)`), or runs started from VS Code look in the wrong folder.

### The config: what sign-in relies on

```ts
use: {
  baseURL: process.env.TEST_APP_URL,
  trace: 'retain-on-failure',
},
```

- `baseURL`: each user fixture goes to `/`, so this must be the app's address.
- `trace`: a failed sign-in is diagnosed from the failure's trace, which shows every page the user's browser visited,
  so keep traces of failed tests. Playwright's failure screenshots don't help here: sign-in runs while the fixture is
  set up, before any step, and Playwright takes those screenshots only when a step fails. This repo sets
  `TEST_TRACE=retain-on-failure` in `.env`; its config's default, `on-first-retry`, records nothing without retries.
- `ignoreHTTPSErrors: true`, only if Keycloak's HTTPS certificate isn't trusted by the test machines.

### `package.json`

Everything a consumer needs comes from the package. The package lists `@playwright/test` and `playwright-bdd` as
regular dependencies, so installing the package installs them, along with their `playwright` and `bddgen` commands:

```json
"dependencies": {
  "@playwright/test": "^1.46.0",
  "playwright-bdd": "^9.2.1"
}
```

Use your versions, at least 1.46 for Playwright. A consumer's `package.json` lists only the package, and must never
add its own `@playwright/test` or `playwright-bdd`: a second, different copy of Playwright causes errors such as
"Requiring @playwright/test second time".

The package also re-exports what consumers would otherwise import from those two, so consumers import only from the
package:

```ts
export type { APIRequestContext, APIResponse, BrowserContext, Download, Locator, Page } from '@playwright/test';
export { createBdd } from 'playwright-bdd';
```

Add any other Playwright type your consumers use to the first line.

If the package is TypeScript built into JavaScript, ship the `.d.ts` files too: set `"declaration": true` in the
build's tsconfig, and point `"types"` in `package.json` at the built `index.d.ts`. Without them, consumers lose type
checking and autocomplete for these functions.

## 4. The order to build it in

1. **The package:** `certificate.ts`, `users.ts`, the export and the config line. Type-check and lint.
2. **One consumer:** its certificates and `.env`, `support/accounts.ts` and `fixtures.ts`, from
   [USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md). In its pipeline, set the three sign-in variables as CI
   variables, with the passphrase masked.
3. **One scenario:** a step that asks for one user and does one thing. Run it alone.
4. **Then the rest:** more users, then more scenarios.

## 5. Commands, with Yarn

In the package:

```bash
yarn tsc --noEmit -p .
yarn eslint .
```

Then build and publish it the way your package already does. In a consumer, after installing the new version:

```bash
yarn tsc --noEmit -p .
yarn bddgen
yarn playwright test --grep "@smoke"
```

## 6. Reading the first failures

| The error | What it usually means |
| --- | --- |
| `ENOENT: no such file or directory, open '…\Test Admin T001.p12'` | The file isn't there: check the certificate folder variable, and the account's `certificateFile` |
| `browser.newContext: Failed to load client certificate: mac verify failure` | The passphrase is wrong, or the file is PEM rather than `.p12` or `.pfx` |
| `page.goto: net::ERR_ABORTED` | The browser had no certificate for Keycloak's address: check `TEST_KEYCLOAK_URL` |
| `Signed in as <name>.` failed, with the user menu never found | Sign-in didn't finish. Open the failure's trace in the HTML report: Keycloak's error page means it refused the certificate, oauth2-proxy's means the proxy failed, the app's own page means the app refused the user, and a confirmation page means `testWithUsers()` needs to select Continue. If the app is still loading, the check's 5 seconds were too short for that environment: give it a timeout, such as `toContainText(user.account.name, { timeout: 15_000 })`. |
| `Signed in as <name>.` failed, with a different name | Sign-in worked, but as someone else: the certificate is matched to the wrong account |
| A type error on `clientCertificates` | Playwright is older than 1.46 |
