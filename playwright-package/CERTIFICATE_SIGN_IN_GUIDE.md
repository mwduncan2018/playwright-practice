# Certificate sign-in: building it in another package

How to add this package's certificate sign-in to a different test package, such as one at work that has a base page,
a Keycloak page and its own environment variables, but no sign-in yet. It covers the package's side. The consumer
repos' side is in [USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md).

The code below is copied from this package's `src/`. The same files are on GitHub, in `playwright-package/src/` of
the `playwright-practice` repo.

## 1. Find out first

These answers change the code, so get them before starting.

| Question | Why it matters | What changes |
| --- | --- | --- |
| Are the certificates `.pfx` (or `.p12`) files, or PEM files (a certificate and a separate key)? | Playwright takes either, with different options | `Certificate` and `newCertificateContext()`: see "PEM files" below |
| One passphrase for every certificate in a repo, or one per certificate? | `certificate()` reads one passphrase variable | `certificate()`, and the consumer's accounts if each has its own |
| What are the certificate files named? | `certificate()` builds `<username>.pfx` | `certificate()` |
| Does only Keycloak's address ask for the certificate, or the apps' addresses too? | Playwright offers the certificate only to the origins you list | `newCertificateContext()`: add an entry per origin |
| What does an app show once someone is signed in, such as a user menu with their name? | Sign-in waits for it | Each consumer's `fixtures.ts` (`signedIn`, `signedInAs`) |
| Does an app have its own "couldn't sign you in" page? | Sign-in can name the app's reason | Each consumer's `fixtures.ts` (`appSignInError`) |
| What does Keycloak's error page look like with your theme? | Sign-in reads its message | `KeycloakPage.errorMessageText` |
| Does oauth2-proxy use its own default error page? | Sign-in reads its heading and details | `OAuth2ProxyPage` |
| Does Keycloak show a "You will be logged in as …" page? | Sign-in expects no page to click through | `signInWithCertificate()` needs a step that selects Continue |
| Is Keycloak's HTTPS certificate trusted by the test machines? | An untrusted one stops the browser | The config's `use.ignoreHTTPSErrors` |
| Which Playwright version do the repos use? | `clientCertificates` needs Playwright 1.46 or later | Upgrade if older |

## 2. This repo's names, and yours

These names are this repo's. Fill in yours and use them everywhere below.

| What | Here | Yours |
| --- | --- | --- |
| The package's npm name | `@super-apps/test-package` | |
| Keycloak's address | `TEST_KEYCLOAK_URL` | |
| The certificate folder, relative to a consumer repo | `TEST_CERTIFICATE_FOLDER` | |
| The certificates' passphrase | `TEST_CERTIFICATE_PASSPHRASE` | |
| The app's address, Playwright's `baseURL` | `TEST_APP_URL` | |
| The function that makes a repo's config | `definePlaywrightConfig(repoDir)` | |
| The base page every page object extends | `BasePage` | |
| Keycloak's and oauth2-proxy's page objects | `KeycloakPage`, `OAuth2ProxyPage` | |
| Where each consumer keeps its certificates | `certs/` | |

## 3. The order to build it in

1. **The package:** `certificate.ts`, the two errors, the two page objects, `sign-in.ts`, the fixture builders, the
   exports and the config line, in that order. Type-check and lint after each file.
2. **One consumer:** its certificates and `.env`, `support/accounts.ts` and `fixtures.ts`, from
   [USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md).
3. **One scenario:** a step that asks for one user and does one thing. Run it alone, and read section 7 if it fails.
4. **Then the rest:** more users, then more scenarios.

## 4. The package code, file by file

### `src/auth/certificate.ts`

Turns a username into the three facts a browser needs: whose certificate, where its file is, and its passphrase. It
also gives Keycloak's origin, the only address the certificate is offered to.

```ts
import path from 'node:path';

export interface Certificate {
  username: string;
  pfxPath: string;
  passphrase: string;
}

export function certificate(username: string): Certificate {
  return {
    username,
    pfxPath: path.join(process.env.TEST_CERTIFICATE_FOLDER!, `${username}.pfx`),
    passphrase: process.env.TEST_CERTIFICATE_PASSPHRASE!,
  };
}

export function keycloakOrigin(): string {
  return new URL(process.env.TEST_KEYCLOAK_URL!).origin;
}
```

- Change the variable names to yours, and the file name if yours aren't `<username>.pfx`.
- `certificate()` is only a convenience. A consumer whose files don't fit can build a `Certificate` itself.
- The `!` tells TypeScript the variable is set; nothing checks at run time. A missing variable fails later, with a
  less specific error.

### `src/auth/errors/certificate-load.error.ts`

Thrown when Playwright can't open the certificate: a wrong path, a wrong passphrase or a damaged file.

```ts
import type { Certificate } from '../certificate';

export class CertificateLoadError extends Error {
  constructor(certificate: Certificate, cause: unknown) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`Couldn't load the certificate for ${certificate.username} from ${certificate.pfxPath}: ${reason}. Check TEST_CERTIFICATE_FOLDER and TEST_CERTIFICATE_PASSPHRASE.`, { cause });
    this.name = 'CertificateLoadError';
  }
}
```

### `src/auth/errors/sign-in.error.ts`

Thrown when sign-in doesn't finish: nothing answered in time, or Keycloak, oauth2-proxy or the app refused.

```ts
export class SignInError extends Error {
  private constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SignInError';
  }

  static noAnswer(baseURL: string | undefined, username: string, certificatePath: string, cause: unknown): SignInError {
    return new SignInError(
      `Couldn't sign in to ${baseURL} as ${username}: is the app and Keycloak running? ` +
        `Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`,
      { cause },
    );
  }

  static refused(baseURL: string | undefined, username: string, refusal: string): SignInError {
    return new SignInError(`Couldn't sign in to ${baseURL} as ${username}: ${refusal}`);
  }
}
```

Change the variable names in both messages to yours.

### `src/pages/keycloak.page.ts`

Keycloak's error message, for when it refuses a certificate. Your package already has a Keycloak page: add this
locator to it.

```ts
import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class KeycloakPage extends BasePage {
  readonly errorMessageText: Locator;

  constructor(page: Page) {
    super(page);
    this.errorMessageText = page.locator('#kc-error-message .instruction:not(#traceId)');
  }
}
```

The locator fits Keycloak 26's default theme. To check yours, open Keycloak's account page in a private window and
choose no certificate when the browser asks. Keycloak shows its error page; inspect the message and adjust the
locator if it differs.

### `src/pages/oauth2-proxy.page.ts`

oauth2-proxy's error page, for when the proxy refuses or fails.

```ts
import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class OAuth2ProxyPage extends BasePage {
  readonly errorHeading: Locator;
  readonly errorDetailsText: Locator;

  constructor(page: Page) {
    super(page);
    this.errorHeading = page.locator('.error-box h1');
    this.errorDetailsText = page.locator('#more-info .content').first();
  }
}
```

These locators fit oauth2-proxy 7's default error page. If work's proxy uses custom templates, inspect its error page
and adjust them.

### `src/auth/sign-in.ts`

The two functions consumers call.

- `newCertificateContext()` opens a new browser context with the certificate attached, for Keycloak's origin only.
  Playwright opens the certificate file here, so a bad path or passphrase fails here, as a `CertificateLoadError`.
- `signInWithCertificate()` goes to the app's `/`. oauth2-proxy sends the browser to Keycloak, Keycloak reads the
  certificate and sends it back signed in, and the function waits up to 15 seconds for whichever comes first: the
  app's signed-in locator, or an error page. If an error page came, it reads the reason and throws a `SignInError`.
  Then it checks that the signed-in locator shows the user's name.

```ts
import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { KeycloakPage } from '../pages/keycloak.page';
import { OAuth2ProxyPage } from '../pages/oauth2-proxy.page';
import { type Certificate, keycloakOrigin } from './certificate';
import { CertificateLoadError } from './errors/certificate-load.error';
import { SignInError } from './errors/sign-in.error';

export interface SignInChecks {
  signedIn: Locator;
  signedInAs?: string;
  appSignInError?: Locator;
}

export async function newCertificateContext(browser: Browser, certificate: Certificate): Promise<BrowserContext> {
  try {
    return await browser.newContext({ clientCertificates: [{ origin: keycloakOrigin(), pfxPath: certificate.pfxPath, passphrase: certificate.passphrase }] });
  } catch (error) {
    throw new CertificateLoadError(certificate, error);
  }
}

export async function signInWithCertificate(page: Page, certificate: Certificate, checks: SignInChecks, baseURL: string | undefined): Promise<void> {
  const keycloakPage = new KeycloakPage(page);
  const oauth2ProxyPage = new OAuth2ProxyPage(page);

  let signedInOrRefused = checks.signedIn.or(keycloakPage.errorMessageText).or(oauth2ProxyPage.errorHeading);
  if (checks.appSignInError) signedInOrRefused = signedInOrRefused.or(checks.appSignInError);
  try {
    await page.goto('/', { timeout: 15_000 });
    await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
  } catch (error) {
    throw SignInError.noAnswer(baseURL, certificate.username, certificate.pfxPath, error);
  }

  const refusal = await signInRefusal(keycloakPage, oauth2ProxyPage, checks.appSignInError, certificate.pfxPath);
  if (refusal) throw SignInError.refused(baseURL, certificate.username, refusal);

  if (checks.signedInAs) {
    await expect(checks.signedIn, `Signed in as ${checks.signedInAs} (${certificate.username}).`).toContainText(checks.signedInAs);
  }
}

async function signInRefusal(keycloakPage: KeycloakPage, oauth2ProxyPage: OAuth2ProxyPage, appSignInError: Locator | undefined, certificatePath: string): Promise<string | undefined> {
  if (await keycloakPage.errorMessageText.isVisible()) {
    const keycloakErrorMessage = (await keycloakPage.errorMessageText.innerText().catch(() => '')).trim();
    const keycloakRefusal = keycloakErrorMessage ? `Keycloak says "${keycloakErrorMessage}"` : 'Keycloak refused sign-in';
    return `${keycloakRefusal}. Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`;
  }
  if (appSignInError && (await appSignInError.isVisible())) {
    const appErrorMessage = (await appSignInError.innerText().catch(() => '')).trim();
    return `the app says "${appErrorMessage}"`;
  }
  if (await oauth2ProxyPage.errorHeading.isVisible()) {
    const proxyErrorTitle = await oauth2ProxyPage.getTabTitle();
    const proxyErrorDetails = (await oauth2ProxyPage.errorDetailsText.textContent({ timeout: 1_000 }).catch(() => ''))
      ?.replace(/\s+/g, ' ')
      .trim();
    const proxyErrorReason = proxyErrorDetails ? ` and says "${proxyErrorDetails}"` : '';
    return `oauth2-proxy shows "${proxyErrorTitle}"${proxyErrorReason}. Check oauth2-proxy's log.`;
  }
  return undefined;
}
```

- **More origins:** if the apps' addresses ask for the certificate too, add one entry per origin to
  `clientCertificates`, each with the same file and passphrase.
- **A confirmation page:** if Keycloak shows "You will be logged in as …", add its Continue button to `KeycloakPage`,
  and click it after `page.goto` when it appears.
- `getTabTitle()` comes from this repo's `BasePage`. If your base page has no such method, use `page.title()`.

### PEM files

If the certificates are a certificate file and a key file instead of one `.pfx`, change the paths in `Certificate`,
`certificate()` and the `clientCertificates` entry:

```ts
export interface Certificate {
  username: string;
  certPath: string;
  keyPath: string;
  passphrase?: string;
}
```

```ts
clientCertificates: [{ origin: keycloakOrigin(), certPath: certificate.certPath, keyPath: certificate.keyPath, passphrase: certificate.passphrase }]
```

Then use `certificate.certPath` wherever the errors and messages used `pfxPath`.

### `src/fixtures/user-fixtures.ts`

The fixture builders. Each takes what only the consumer knows (the account, its certificate, how to build its page
objects and how to find its signed-in locator) and returns a fixture that uses the two sign-in functions above. That
lets a consumer write each user as one line, such as `adminUser: signedInAs('admin')`; see
[USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md).

```ts
import type { Browser, Locator, Page } from '@playwright/test';

import type { Certificate } from '../auth/certificate';
import { newCertificateContext, signInWithCertificate } from '../auth/sign-in';

export type SignedInUser<Pages, Account> = Pages & { page: Page; account: Account };

export type SignedOutUser<Pages> = Pages & { page: Page };

export interface SignedInUserOptions<Pages, Account> {
  account: Account;
  certificate: Certificate;
  createPages: (page: Page) => Pages;
  signedIn: (pages: Pages) => Locator;
  signedInAs?: string;
  appSignInError?: (pages: Pages) => Locator;
}

export interface SignedOutUserOptions<Pages> {
  certificate: Certificate;
  createPages: (page: Page) => Pages;
}

export function signedInUserFixture<Pages, Account>(options: SignedInUserOptions<Pages, Account>) {
  return async ({ browser, baseURL }: { browser: Browser; baseURL: string | undefined }, use: (user: SignedInUser<Pages, Account>) => Promise<void>) => {
    const browserContext = await newCertificateContext(browser, options.certificate);
    const page = await browserContext.newPage();
    const pages = options.createPages(page);
    await signInWithCertificate(
      page,
      options.certificate,
      { signedIn: options.signedIn(pages), signedInAs: options.signedInAs, appSignInError: options.appSignInError?.(pages) },
      baseURL,
    );
    await use({ ...pages, page, account: options.account });
    await browserContext.close();
  };
}

export function signedOutUserFixture<Pages>(options: SignedOutUserOptions<Pages>) {
  return async ({ browser }: { browser: Browser }, use: (user: SignedOutUser<Pages>) => Promise<void>) => {
    const browserContext = await newCertificateContext(browser, options.certificate);
    const page = await browserContext.newPage();
    await use({ ...options.createPages(page), page });
    await browserContext.close();
  };
}
```

- `<Pages, Account>` are blanks each consumer fills in with its own page objects and account shape, so the package
  knows no app's users.
- `signedIn` and `appSignInError` are functions, because the page objects don't exist until the fixture opens the tab.
- `await use(...)` hands the user to the scenario and waits until it ends; the line after it closes the browser.

### `src/fixtures/test-data-fixture.ts`

Wraps a consumer's "make the data" function as a fixture, with optional cleanup.

```ts
export function testDataFixture<TestData>(create: () => TestData | Promise<TestData>, remove?: (testData: TestData) => Promise<void>) {
  return async ({}, use: (testData: TestData) => Promise<void>) => {
    const testData = await create();
    await use(testData);
    if (remove) await remove(testData);
  };
}
```

### `src/index.ts`

Export what consumers use:

```ts
export { type Certificate, certificate } from './auth/certificate';
export { CertificateLoadError } from './auth/errors/certificate-load.error';
export { SignInError } from './auth/errors/sign-in.error';
export { newCertificateContext, type SignInChecks, signInWithCertificate } from './auth/sign-in';
export { expect, test } from './fixtures/fixtures';
export { testDataFixture } from './fixtures/test-data-fixture';
export { type SignedInUser, signedInUserFixture, type SignedInUserOptions, type SignedOutUser, signedOutUserFixture, type SignedOutUserOptions } from './fixtures/user-fixtures';
export { BasePage } from './pages/base.page';
export { KeycloakPage } from './pages/keycloak.page';
export { OAuth2ProxyPage } from './pages/oauth2-proxy.page';
export { dateFromToday, uniqueSuffix } from './test-data/test-data';
```

### The config: make the certificate folder a full path

Consumers set the certificate folder relative to their repo, such as `certs`. Playwright doesn't always start from
the repo's folder (VS Code's Playwright extension starts from the workspace folder), so the config makes it a full
path once, and the workers inherit it. In the function that makes a consumer's config, where `repoDir` is the
consumer's folder:

```ts
if (process.env.TEST_CERTIFICATE_FOLDER) {
  process.env.TEST_CERTIFICATE_FOLDER = path.resolve(repoDir, process.env.TEST_CERTIFICATE_FOLDER);
}
```

Load the consumer's `.env` before this line. If your config works out the repo's folder from `process.cwd()`, have
each consumer pass its own instead (`yourConfigFunction(__dirname)`), or runs started from VS Code will look in the
wrong folder.

If Keycloak's HTTPS certificate isn't trusted by the test machines, add `ignoreHTTPSErrors: true` to the config's
`use`.

### `package.json`

`@playwright/test` and `playwright-bdd` must be peer dependencies, so each consumer has one copy of each. Two copies
of Playwright cause errors such as "Requiring @playwright/test second time".

```json
"peerDependencies": {
  "@playwright/test": "^1.46.0",
  "playwright-bdd": "^9.2.1"
}
```

Use your repos' versions, at least 1.46 for Playwright.

## 5. Commands, with Yarn

In the package:

```bash
yarn tsc --noEmit -p .
yarn eslint .
```

Then build and publish it the way your package already does.

In a consumer, after installing the new version:

```bash
yarn tsc --noEmit -p .
yarn bddgen
yarn playwright test --grep "@smoke"
```

## 6. What a first run should show

Pick one scenario that asks for one user, such as `adminUser`, and run it alone with `--grep` and its tag. It should
pass, and its trace should show the browser going to the app, then Keycloak's address, then back to the app, with no
page shown in between.

## 7. Reading the first failures

| The error | What it usually means |
| --- | --- |
| `CertificateLoadError` … `ENOENT` | The file isn't where `certificate()` says: check the certificate folder variable and the file names |
| `CertificateLoadError` … `mac verify failure` or "bad decrypt" | The passphrase is wrong, or the file is PEM rather than `.pfx` |
| `SignInError` … "is the app and Keycloak running?" | Nothing answered in 15 seconds: the app or Keycloak is unreachable, or the signed-in locator is wrong and never appears. The trace shows which page it stopped on. |
| `SignInError` … `Keycloak says "…"` | Keycloak refused the certificate: it may not trust the issuer, or no user has the certificate's Common Name |
| `SignInError` … `oauth2-proxy shows "…"` | The proxy failed: check its log |
| `SignInError` … `the app says "…"` | The app refused the signed-in user: read the app's message |
| `Signed in as … (…)` failed | Sign-in worked, but the signed-in locator doesn't show the account's name: check `name` in the consumer's accounts |
| A type error on `clientCertificates` | Playwright is older than 1.46 |
