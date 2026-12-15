# User fixtures: the code a consumer repo writes

The package builds each consumer's user fixtures, but it doesn't know any app's users, roles or page objects. So
each consumer repo gives it three things: its accounts, a function that makes its page objects, and a check that a
user is signed in. This file is the code to copy into a new consumer repo, and what to change in it.

The package gives you one function:

| From the package | What it does |
| --- | --- |
| `testWithUsers({ users, createPageObjects, checkSignedIn })` | Returns `test` with one fixture per user in `users`. Each fixture opens a browser context with the account's certificate, makes the page objects, goes to the app, runs `checkSignedIn`, and hands the user to the steps |

Signing in needs nothing more: the fixture goes to the app, oauth2-proxy sends the browser to Keycloak, Keycloak reads
the certificate and sends the browser back signed in. For a working example, see `playwright-super-catalog/fixtures.ts`
and `playwright-super-portal/fixtures.ts`.

## Names in this example

The example uses this repo's names. Swap in yours:

| What | Here |
| --- | --- |
| The package's npm name | `@super-apps/test-package` |
| Keycloak's address, the certificate folder and the passphrase | `TEST_KEYCLOAK_URL`, `TEST_CERTIFICATE_FOLDER`, `TEST_CERTIFICATE_PASSPHRASE` |
| The page object with the signed-in user menu | `NavbarPage`, with `userMenuButton` |

If your package doesn't have certificate sign-in yet, start with
[CERTIFICATE_SIGN_IN_GUIDE.md](CERTIFICATE_SIGN_IN_GUIDE.md), which builds the package's side.

## 1. `package.json`, the certificates and `.env`

The repo's `package.json` lists only the package, which brings Playwright and playwright-bdd with it, along with the
`playwright` and `bddgen` commands. Don't add your own `@playwright/test` or `playwright-bdd`. Import everything from
the package too, including `createBdd` and types such as `Page`.


Commit each account's encrypted certificate in `certs/` under the name it was issued with, such as
`certs/Test Admin T001.p12`, and set these variables. Locally they go in
`.env`; in a pipeline they're CI variables, with the passphrase masked.

```bash
TEST_KEYCLOAK_URL=https://keycloak.example.com
TEST_CERTIFICATE_FOLDER=certs
TEST_CERTIFICATE_PASSPHRASE=the certificates' passphrase
```

`TEST_CERTIFICATE_FOLDER` is relative to the repo: the package's config turns it into a full path.

Two lines keep this safe in git:

- `.gitignore`: `.env`, so the passphrase is never committed.
- `.gitattributes`: `*.p12 binary`, so line-ending conversion can never change a certificate file.

## 2. `support/accounts.ts`

The repo's own accounts. The package never sees this list, so each repo has the roles and users it needs.

```ts
export type Role = 'admin' | 'standard';

export interface Account {
  readonly role: Role;
  readonly username: string;
  readonly name: string;
  readonly certificateFile: string;
}

const ACCOUNTS = {
  admin: { role: 'admin', username: 'admin1', name: 'Admin One', certificateFile: 'Test Admin T001.p12' },
  standard: { role: 'standard', username: 'standard1', name: 'Standard One', certificateFile: 'Test User T001.p12' },
} as const satisfies Record<string, Account>;

export type AccountName = keyof typeof ACCOUNTS;

export function account(accountName: AccountName): Account {
  return ACCOUNTS[accountName];
}
```

`certificateFile` is the account's certificate in `certs/`, named as it was issued. `username` is the account's
username, and `name` is what the app shows in its user menu once that user is signed in.

## 3. `fixtures.ts`

```ts
import { createBdd, expect, type Page, testWithUsers } from '@super-apps/test-package';

import { account } from './support/accounts';
import { NavbarPage } from './pages/navbar.page';

function createAppPages(page: Page) {
  return {
    navbarPage: new NavbarPage(page),
  };
}

export const test = testWithUsers({
  users: {
    standardUser: account('standard'),
    adminUser: account('admin'),
  },
  createPageObjects: createAppPages,
  checkSignedIn: async (user) => {
    await expect(user.navbarPage.userMenuButton, `Signed in as ${user.account.name}.`).toContainText(user.account.name);
  },
});

export const { Given, When, Then } = createBdd(test);
```

- **`users`** names each user fixture and gives its account. The package reads only the account's `certificateFile`,
  and finds that file in `TEST_CERTIFICATE_FOLDER`. The rest of the account is yours: steps read it as
  `adminUser.account.name`.
- **`createPageObjects`** makes every page object your steps use, for one page. Each user gets their own set, so a step
  writes `adminUser.navbarPage.userMenuButton`.
- **`checkSignedIn`** runs once the user's browser has gone to the app's home page (`/`, from the config's `baseURL`).
  Keycloak signs the user in on the way, with no page to fill in. Checking that the user menu shows the account's name
  confirms both that sign-in worked and that it's the right account.

Each user fixture has a 90-second timeout of its own, set by the package, so a slow sign-in doesn't use up the test's
time. If the app takes long to show the user menu after sign-in, give the check a longer timeout too, such as
`toContainText(user.account.name, { timeout: 60_000 })`.

## What to change

| In the example | Change it to |
| --- | --- |
| `App` in `createAppPages` | Your app's name, such as `createCatalogPages` |
| The page objects in `createAppPages` | Every page and component your app has |
| The users in `users` | One line per account your scenarios use: the fixture's name and its account |
| `user.navbarPage.userMenuButton` in `checkSignedIn` | The locator your app shows once someone is signed in, such as the user menu |
| `user.account.name` in `checkSignedIn` | The text that locator shows for the signed-in user |

To add other fixtures, such as test data or a `scenarioContext`, extend the `test` that `testWithUsers()` returns,
then call `createBdd(test)` last, so steps see every fixture:

```ts
type AppFixtures = {
  scenarioContext: AppScenarioContext;
};

export const test = testWithUsers({ /* as above */ }).extend<AppFixtures>({
  scenarioContext: async ({}, use) => {
    await use({} as AppScenarioContext);
  },
});
```

The same `extend` can add a rule to one user, under the user's own name. Super Catalog and Super Portal do that for
`standardSideUser`, which fails any scenario without the `@side-account` tag.

Step files import `Given`, `When` and `Then` from this file, and `expect` from the package: only the package exports it.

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

## When sign-in fails

The `Signed in as …` check fails. Open the failure's trace in the HTML report to see why: Keycloak's
error page means it refused the certificate, oauth2-proxy's error page means the proxy failed, and the app's own page
means the app refused the user. A wrong certificate path or passphrase fails earlier, when the package opens the
user's browser context, with Playwright's "Failed to load client certificate".

## Keeping this file right

This file isn't compiled or tested, so it's updated with every change to the package's user fixtures. See
[UPDATING_USER_FIXTURES_EXAMPLE.md](UPDATING_USER_FIXTURES_EXAMPLE.md) for when and how. If it ever disagrees with
`playwright-super-catalog/fixtures.ts`, that file is right.
