# User fixtures: the code a consumer repo writes

The package builds each consumer's user fixtures, but it doesn't know any app's users, roles or page objects. So
each consumer repo gives it three things: its users, its page objects, and what's visible once a user is signed in.
This file is the code to copy into a new consumer repo, and what to change in it.

The package gives you one function:

| From the package | What it does |
| --- | --- |
| `testWithUsers({ users, pageObjects, visibleWhenSignedIn })` | Returns `test` with one fixture per user in `users`. Each fixture opens a browser context with the user's certificate, creates the page objects, goes to the app, waits for the `visibleWhenSignedIn` locator, and hands the user to the steps |

Signing in needs nothing more: the fixture goes to the app, oauth2-proxy sends the browser to Keycloak, Keycloak reads
the certificate and sends the browser back signed in. For a working example, see `playwright-super-catalog/fixtures.ts`
and `playwright-super-portal/fixtures.ts`.

## Names in this example

The example uses this repo's names. Swap in yours:

| What | Here |
| --- | --- |
| The package's npm name | `our-test-package` |
| Keycloak's address, the certificate folder and the passphrase | `TEST_KEYCLOAK_URL`, `TEST_CERTIFICATE_FOLDER`, `TEST_CERTIFICATE_PASSPHRASE` |
| The page object with the signed-in user menu | `NavbarPage`, with `userMenuButton` |

If your package doesn't have certificate sign-in yet, start with
[CERTIFICATE_SIGN_IN_GUIDE.md](CERTIFICATE_SIGN_IN_GUIDE.md), which builds the package's side.

## 1. `package.json`, the certificates and `.env`

The repo's `package.json` lists only the package, which brings Playwright and playwright-bdd with it, along with the
`playwright` and `bddgen` commands. Don't add your own `@playwright/test` or `playwright-bdd`. Import everything from
the package too, including `createBdd` and types such as `Page`.


Commit each user's encrypted certificate in `certs/` under the name it was issued with, such as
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

## 2. `fixtures.ts`

```ts
import { createBdd, testWithUsers } from 'our-test-package';

import { NavbarPage } from './pages/navbar.page';

export const test = testWithUsers({
  users: {
    standardUser: 'Test User T001.p12',
    adminUser: 'Test Admin T001.p12',
  },
  pageObjects: {
    navbarPage: NavbarPage,
  },
  visibleWhenSignedIn: (user) => user.navbarPage.userMenuButton,
});

export const { Given, When, Then } = createBdd(test);
```

- **`users`** names each user fixture and gives its certificate file. The package finds that file in
  `TEST_CERTIFICATE_FOLDER`.
- **`pageObjects`** lists every page object your steps use. The package creates each one for each user, so a step
  writes `adminUser.navbarPage.userMenuButton`.
- **`visibleWhenSignedIn`** is a locator the app shows only once someone is signed in. The package goes to the app's
  home page (`/`, from the config's `baseURL`), Keycloak signs the user in on the way with no page to fill in, and the
  package waits up to 60 seconds for this locator.

Each user fixture has a 90-second timeout of its own, set by the package, so a slow sign-in doesn't use up the test's
time.

### Page objects that need more than the page

Most page objects take only `page`, so listing the class is enough. For one that takes something else, such as a
dialog's title, write a function instead:

```ts
pageObjects: {
  navbarPage: NavbarPage,
  deleteProductDialog: (page) => new ConfirmDialog(page, 'Delete product'),
},
```

It has to be an arrow function: the package creates a class with `new`, and calls an arrow function.

### Names the app shows

The package doesn't know what the app calls each user. If your steps check that, keep the names in a file of your own,
such as `support/accounts.ts`, under the same names as the fixtures:

```ts
export const accounts = {
  standardUser: { username: 'standard1', name: 'Standard One' },
  adminUser: { username: 'admin1', name: 'Admin One' },
};
```

A step then reads `accounts.adminUser.name`. Leave this file out if no step needs it.

## What to change

| In the example | Change it to |
| --- | --- |
| The users in `users` | One line per user your scenarios use: the fixture's name and its certificate file |
| The page objects in `pageObjects` | Every page and component your app has |
| `user.navbarPage.userMenuButton` | A locator your app shows once someone is signed in, such as the user menu |

Every scenario already gets `scenarioContext` from the package: a `ScenarioContext`, which is a `Map` that starts
empty. To add other fixtures, such as test data, extend the `test` that `testWithUsers()` returns,
then call `createBdd(test)` last, so steps see every fixture:

```ts
type AppFixtures = {
  testProduct: TestProduct;
};

export const test = testWithUsers({ /* as above */ }).extend<AppFixtures>({
  testProduct: async ({}, use) => {
    await use(newTestProduct());
  },
});
```

The same `extend` can also override a user, under the user's own name, to add a rule on top of the package's sign-in.
Super Catalog and Super Portal don't: every scenario that uses `standardSideUser` must be tagged `@side-account`, and
nothing checks it.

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

The failure says which user it was, such as `adminUser is signed in.`, after waiting 60 seconds for the
`visibleWhenSignedIn` locator. Open the failure's trace in the HTML report to see why: Keycloak's error page means it
refused the certificate, oauth2-proxy's error page means the proxy failed, and the app's own page means the app refused
the user. A wrong certificate file name fails at once with `ENOENT: no such file or directory`, and a wrong passphrase
with `Failed to load client certificate`.

The wait doesn't check who is signed in, only that someone is. A certificate listed under the wrong user shows up as a
scenario failing, such as an admin user with no admin links.

## Keeping this file right

This file isn't compiled or tested, so it's updated with every change to the package's user fixtures. See
[UPDATING_USER_FIXTURES_EXAMPLE.md](UPDATING_USER_FIXTURES_EXAMPLE.md) for when and how. If it ever disagrees with
`playwright-super-catalog/fixtures.ts`, that file is right.
