# User fixtures: the code a consumer repo writes

The package signs users in with a client certificate. It doesn't know any app's users, roles or page objects,
so each consumer repo writes its own user fixtures. This file is the code to copy into a new consumer repo, and what
to change in it.

The package gives you three things:

| From the package | What it does |
| --- | --- |
| `certificate(username)` | Returns `{ username, pfxPath, passphrase }` for `<TEST_CERTIFICATE_FOLDER>/<username>.pfx`, with `TEST_CERTIFICATE_PASSPHRASE` |
| `newCertificateContext(browser, certificate)` | Opens a new browser context with the certificate attached, for `TEST_KEYCLOAK_URL`'s address only |
| `signInWithCertificate(page, certificate, checks, baseURL)` | Goes to the app, lets Keycloak sign the user in, waits for the app to show it's signed in, and explains any refusal |

Everything else below is the consumer's own. For a working example, see
`playwright-super-catalog/fixtures.ts` and `playwright-super-portal/fixtures.ts`.

## Names in this example

The example uses this repo's names. Swap in yours:

| What | Here |
| --- | --- |
| The package's npm name | `@super-apps/test-package` |
| Keycloak's address, the certificate folder and the passphrase | `TEST_KEYCLOAK_URL`, `TEST_CERTIFICATE_FOLDER`, `TEST_CERTIFICATE_PASSPHRASE` |
| The page object with the signed-in user menu | `NavbarPage`, with `userMenuButton` |
| The page object for the app's own sign-in error | `AppSignInErrorPage`, with `errorMessageText` |

If your package doesn't have certificate sign-in yet, start with
[CERTIFICATE_SIGN_IN_GUIDE.md](CERTIFICATE_SIGN_IN_GUIDE.md), which builds the package's side and has a fuller name
map to fill in.

## 1. The certificates and `.env`

Commit each account's encrypted certificate as `certs/<username>.pfx`, and set these variables. Locally they go in
`.env`; in a pipeline the passphrase is a masked variable.

```bash
TEST_KEYCLOAK_URL=https://keycloak.example.com
TEST_CERTIFICATE_FOLDER=certs
TEST_CERTIFICATE_PASSPHRASE=the certificates' passphrase
```

`TEST_CERTIFICATE_FOLDER` is relative to the repo: the package's config turns it into a full path.

## 2. `support/accounts.ts`

The repo's own accounts. The package never sees this list, so each repo has the roles and users it needs.

```ts
export type Role = 'admin' | 'standard';

export interface Account {
  readonly role: Role;
  readonly username: string;
  readonly name: string;
}

const ACCOUNTS = {
  admin: { role: 'admin', username: 'admin1', name: 'Admin One' },
  standard: { role: 'standard', username: 'standard1', name: 'Standard One' },
} as const satisfies Record<string, Account>;

export type AccountName = keyof typeof ACCOUNTS;

export function account(accountName: AccountName): Account {
  return ACCOUNTS[accountName];
}
```

Each `username` is the certificate's Common Name, and its file is `certs/<username>.pfx`. `name` is what the app
shows in its user menu once that user is signed in.

## 3. `fixtures.ts`

```ts
import type { Browser, BrowserContext, Page } from '@playwright/test';
import { certificate, newCertificateContext, signInWithCertificate, test as base } from '@super-apps/test-package';
import { createBdd } from 'playwright-bdd';

import { type Account, account, type AccountName } from './support/accounts';
import { AppSignInErrorPage } from './pages/app-sign-in-error.page';
import { NavbarPage } from './pages/navbar.page';

function createAppPages(page: Page) {
  return {
    navbarPage: new NavbarPage(page),
    appSignInErrorPage: new AppSignInErrorPage(page),
  };
}

type AppPages = ReturnType<typeof createAppPages>;

interface SignedOutAppUser extends AppPages {
  page: Page;
}

interface AppUser extends SignedOutAppUser {
  account: Account;
}

function newUserContext(browser: Browser, accountName: AccountName): Promise<BrowserContext> {
  return newCertificateContext(browser, certificate(account(accountName).username));
}

async function signIn(browserContext: BrowserContext, accountName: AccountName, baseURL: string | undefined): Promise<AppUser> {
  const userAccount = account(accountName);
  const page = await browserContext.newPage();
  const appPages = createAppPages(page);
  await signInWithCertificate(
    page,
    certificate(userAccount.username),
    {
      signedIn: appPages.navbarPage.userMenuButton,
      signedInAs: userAccount.name,
      appSignInError: appPages.appSignInErrorPage.errorMessageText,
    },
    baseURL,
  );
  return { ...appPages, page, account: userAccount };
}

type AppFixtures = {
  standardUser: AppUser;
  adminUser: AppUser;
  signedOutUser: SignedOutAppUser;
};

export const test = base.extend<AppFixtures>({
  standardUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const standardUser = await signIn(browserContext, 'standard', baseURL);
    await use(standardUser);
    await browserContext.close();
  },

  adminUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'admin');
    const adminUser = await signIn(browserContext, 'admin', baseURL);
    await use(adminUser);
    await browserContext.close();
  },

  signedOutUser: async ({ browser }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const page = await browserContext.newPage();
    await use({ ...createAppPages(page), page });
    await browserContext.close();
  },
});

export const { Given, When, Then } = createBdd(test);

export { expect } from '@super-apps/test-package';
```

## What to change

| In the example | Change it to |
| --- | --- |
| `App` in `createAppPages`, `AppPages`, `AppUser`, `SignedOutAppUser` and `AppFixtures` | Your app's name, such as `createCatalogPages` and `CatalogUser` |
| The page objects in `createAppPages` | Every page and component your app has. Each user gets their own set. |
| `signedIn` | The locator your app shows once someone is signed in, such as the user menu |
| `signedInAs` | The text that locator must contain for this user. Leave it out to skip the check. |
| `appSignInError` | Where your app shows its own "couldn't sign you in" message. Leave it out if it has none. |
| The user fixtures | One per account your scenarios use: the same five lines with the fixture's name and its account |
| `signedOutUser` | Keep it if a scenario tests signing in: the browser has a certificate but hasn't opened the app |

Add your other fixtures, such as test data or a `scenarioContext`, to `AppFixtures` and `base.extend`, then call
`createBdd(test)` last, so steps see every fixture.

## How a scenario uses a user

A step asks for a user by its fixture's name. Playwright then runs that fixture, which signs the user in, before the
scenario's first step:

```ts
When('the admin user opens the Products page', async ({ adminUser }) => {
  await adminUser.navbarPage.productsLink.click();
});
```

Each user has their own browser, so a step can ask for two users and act as each of them in turn. When the scenario
ends, each fixture closes its browser.

## Keeping this file right

This file isn't compiled or tested, so it's updated with every change to the package's sign-in. See
[UPDATING_USER_FIXTURES_EXAMPLE.md](UPDATING_USER_FIXTURES_EXAMPLE.md) for when and how. If it ever disagrees with
`playwright-super-catalog/fixtures.ts`, that file is right.
