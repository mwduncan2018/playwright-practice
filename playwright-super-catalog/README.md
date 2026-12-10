# playwright-super-catalog

Playwright end-to-end tests for Super Catalog. This folder started on 2026-11-17 as `charlie-playwright`, a copy of
`alpha-playwright`, and tested both apps until 2026-12-08, when Super Portal's tests moved to their own
repo. It was renamed `playwright-super-catalog` the same day.

## The app

This repo tests Super Catalog. Super Portal's tests are in `playwright-super-portal`, and what both share is
the test package in `playwright-package`.

Super Catalog runs in the repo's local Docker environment at `http://localhost:3001/` and signs in
through its Keycloak, with a client certificate and no password. Start it from the repo root with
`docker compose up -d --wait`, which also creates the certificates (see `pki/README.md` at the repo
root). The tests follow the manual test plan, `SUPER_CATALOG_TEST_PLAN.md`. It's Markdown, so GitHub
shows it as a page, and each ID in its Cases table links to its case.

## The test package

This repo is a consumer of `@super-apps/test-package`, built in `playwright-package` (see its README).
It's installed from a packed version, `playwright-package/releases/super-apps-test-package-<version>.tgz`,
the way a work repo installs the published package, and imported by name, never by a path.

- **`playwright.config.ts` is two lines:** it calls the package's `definePlaywrightConfig(__dirname)`,
  passing this repo's folder. The config sets everything from the environment variables below, and
  expects this repo's layout: `features/*.feature`, `steps/*.steps.ts` and `fixtures.ts`. Its paths come
  from that folder, not from where Playwright was started, so it works from VS Code's Playwright
  extension when VS Code has the whole practice repo open.
- **`fixtures.ts` extends the package's `test`** with this app's users, test data and `scenarioContext`,
  then calls `createBdd(test)` itself, so steps see all of them.
- **Each user is written out in `fixtures.ts`,** the way Playwright's docs write fixtures: open a browser with the
  account's certificate (the package's `newCertificateContext()`), sign in (`signIn()`), hand the user to the steps
  with `use`, and close the browser afterwards. The package owns how a certificate signs in (`newCertificateContext()`
  and `signInWithCertificate()`); this repo says who, with its accounts in `support/accounts.ts`.
- **What only this app needs stays here:** its page objects (including its "couldn't sign you in"
  page), its test data and `uniqueSku()`.

To take a new version of the package, release it in `playwright-package`, then point this repo's
`package.json` at the new `.tgz` and run `npm install`.

## Gherkin scenarios

The tests are written in Gherkin with [playwright-bdd](https://vitalets.github.io/playwright-bdd/), which runs them
with Playwright's own test runner.

- **Features** are in the `features` folder, such as `features/dashboard.feature`, and follow
  [GHERKIN_BEST_PRACTICES.md](../GHERKIN_BEST_PRACTICES.md): each scenario shows one behavior, so a plan case
  becomes one or more scenarios. Each is named after its behavior, briefly, and tagged with its case's plan tag and
  ID, such as `@smoke @SC-002`. Scenarios that illustrate one business rule sit under `Rule:`, such as
  "Category names are unique".
- **Step definitions** are in the `steps` folder, one file per feature. They import `Given`, `When`, `Then` and
  `expect` from `fixtures.ts`, and ask for users by name, the same way a test does:
  `When('the standard user opens the Dashboard', async ({ standardUser }) => { ... })`. Steps never go in page objects.
- **Givens are facts, set up through the API**: `Given the admin user has added a product` creates the product
  with `addProduct()` in `support/catalog-api.ts`, through the admin's own signed-in browser, so it passes the
  same `oauth2-proxy` sign-in the pages do. A Given goes through the pages only for what the API can't set up,
  such as a filter on the Products page.
- **One When per scenario, saying what the user does, not which button they click**:
  `When the admin user deletes the product`.
  Moving between pages and clicking controls is the step definition's job, written out there.
- **Every step names its user**: the standard user, the admin user, the standard side user or the signed-out user.
  A Given that only makes data names none, such as
  `Given a category name no other category uses`.
- **Then steps say what the user observes, and the exact text is in the check**: `Then the admin user is told the
  SKU is taken` checks for "Another product already uses SKU ELE-1001."
- **Steps have fixed text.** A parameter such as `{string}` or `{word}` comes in only when two scenarios need the
  same step with different values, such as a Scenario Outline's rows, and the check's message then uses it:
  `Then('the standard user sees {string} at {word} first', …)` checks with the message
  `` `The standard user sees "${productName}" at ${productPrice} first.` ``.
- **A step asks only for the user its text names.** Playwright opens a browser for every user a step asks for, so a
  Then step that asked for a different user would check that user's empty page.
- **Checks keep their messages**: the Then step's text as a sentence, inside `expect(`.
- **Test data several scenarios need from the start is a fixture**, such as `testProduct`, written out in
  `fixtures.ts`. Every step in a scenario that asks for one gets the same one. Test data for one scenario is
  made by its Given step, which keeps it in `scenarioContext`: `Given the admin user has added a category` keeps
  the category in `scenarioContext.testCategory`.
- **A value one step makes for a later step goes in `scenarioContext`**, which starts empty in each scenario. The
  When step that exports the products keeps the download in `scenarioContext.csvDownload`, and the Then steps
  check its name and rows.
- **Brackets and slashes are escaped in a step definition's text**, because Cucumber expressions use `(` and `)`
  for optional text and `/` for alternatives. The feature says `goes to the address /products/new` and the step
  definition says `'… goes to the address \\/products\\/new'`.
- **The ID tag links scenarios to their case**: every scenario tagged `@SC-002` shows that tag in the HTML
  report, and `--grep @SC-002` runs all of that case's scenarios.

Playwright runs specs that bddgen generates from the features, so generate them before each run. `npm test` does
both, and passes anything after `--` to `playwright test`:

```bash
npm test
npm test -- --grep @SC-002
```

`npx bddgen` on its own regenerates them, after a change to a feature or a step, before running with
`npx playwright test` or from VS Code's Playwright extension. Each one goes beside its feature, such as
`features/dashboard.feature.spec.js`. Git and ESLint ignore them, and they're never edited by hand. Before writing
them, bddgen deletes every `.spec.js` file in `features`, so never keep a hand-written one there.

## Environment variables

Every setting is an environment variable. For local runs, copy `.env.example` to `.env` and put in
your values. Git ignores `.env`.

A variable set in the shell overrides `.env`. A pipeline has no `.env`, so it must set these itself.

| Variable               | What it sets                                   | Values                                              | If not set                       |
| ---------------------- | ---------------------------------------------- | --------------------------------------------------- | -------------------------------- |

| `TEST_APP_URL`         | The app's address, which `page.goto('/')` uses | A full URL, like `http://localhost:3001/`           | `page.goto('/')` doesn't work    |
| `TEST_BROWSER`         | The browser to run in                          | `chromium`, `firefox`, `webkit`, `msedge`, `chrome` | "No tests found"                 |
| `TEST_PARALLEL`        | Whether tests in the same file run at one time | `true` turns it on; anything else is off            | Off                              |
| `TEST_RETRIES`         | How many times a failing test is retried       | A whole number                                      | `0`                              |
| `TEST_WORKERS`         | How many tests run at once                     | A whole number, not a percentage                    | Half the CPU cores               |
| `TEST_TRACE`           | When a test's trace is recorded and kept       | A trace mode, listed in `.env.example`              | `on-first-retry`                 |
| `TEST_HISTORY_KEEP`    | How many local runs `playwright-history` keeps | A whole number                                      | `20`                             |
| `TEST_KEYCLOAK_URL`    | Keycloak's address, which asks for certificates | A full URL, like `https://localhost:8443`          | Signing in fails                 |
| `TEST_CERTIFICATE_FOLDER` | The folder of the accounts' `.pfx` files    | A path from this folder: `certs`                     | Signing in fails                 |
| `TEST_CERTIFICATE_PASSPHRASE` | The passphrase of the `.pfx` files      | The local one is in `.env.example`                  | Signing in fails                 |


- Each test account signs in with its own client certificate, `<username>.pfx` in
  `TEST_CERTIFICATE_FOLDER`, such as `admin1.pfx`. Super Catalog's tests use admin1,
  standard1 and standard2. The browser presents the certificate to `TEST_KEYCLOAK_URL` and to no other
  site. Keycloak's own HTTPS certificate comes from the local test CA, so the package's config sets
  `ignoreHTTPSErrors`.
- `msedge` and `chrome` run the Microsoft Edge and Google Chrome installed on the machine. The other
  three are browsers Playwright downloads, which aren't digitally signed, so Windows Smart App Control
  can block them. Where it's turned on, use `msedge` or `chrome`.
- The accounts' `.pfx` files are committed in `certs/`, each encrypted with its passphrase. Only the local
  Docker environment's passphrase is written down, in `.env.example`; any other environment's never goes
  in the repo: it's in `.env` locally, and a masked variable in a pipeline. The files are copies of
  the ones the local Docker environment creates in `pki/certs`. If that folder is made again, copy the
  new files into `certs/` and commit them, as you would renewed certificates at work.
- No test types a secret: the passphrase is only passed to the browser context, never typed into a
  page. A trace still records each signed-in user's access token, in `/api/me`'s response and each
  API call's `Authorization` header, and their sign-in cookies: the app's `oauth2-proxy` cookie, and
  Keycloak's own, which signs in as that user to every app in the realm without the certificate.
  Closing the browser doesn't sign out, so the cookies keep working until the sessions time out (30
  minutes after their last use, with Keycloak's defaults). Keep traces and HTML reports out of public
  places and give pipeline artifacts a short expiry.
- `CI` isn't set by you: most pipelines set it automatically. When it's set, a run that contains
  `test.only` fails.

## Run history

Each local run saves its HTML report in a folder of its own under `playwright-history`, with a
`summary.json` of the results. `playwright-history/index.html` lists the saved runs, newest first.
Each run also deletes the oldest runs beyond `TEST_HISTORY_KEEP`. `npx playwright test --list` only
lists the tests, so it isn't saved.

Each report's title shows the repo's name and the run's `TEST_BROWSER` and `TEST_APP_URL` as they were
set, and the list shows them in its App and Browser columns.

The list uses the same light or dark theme as Playwright's reports: the one picked with the gear icon
in any run's report, or else the system's.

To see the list and open a run's report:

```bash
npm run report:history
```

Open reports this way, not from the files on disk: traces only load when the report is served.

It serves on port 9432 (http://localhost:9432), not Playwright's usual 9323, so it can run while
`npx playwright show-report` serves another report.

In a GitLab pipeline, where `GITLAB_CI` is `true`, none of this happens. The run writes one HTML report
to `playwright-report` instead.

## Linting

ESLint checks every `.ts` file with three rules:

- `no-floating-promises`, from typescript-eslint: any Playwright call that isn't awaited, such as a
  `click()` with no `await`. Playwright's
  [Lint your tests](https://playwright.dev/docs/best-practices#lint-your-tests) recommends it. It reads
  the TypeScript project (`tsconfig.json`) to know which calls return promises.
- `missing-playwright-await`, from `eslint-plugin-playwright`: a retrying check or a `test.step` that
  isn't awaited, with a clearer message for those two. Without the `await` in front, the test moves on
  without waiting.
- `prefer-web-first-assertions`, from `eslint-plugin-playwright`: a check on a value read from the
  page, such as `expect(await locator.isVisible()).toBe(true)`. Use the retrying check, `toBeVisible()`,
  instead.

```bash
npm run lint
```

`npx eslint . --fix` fixes what it can. The settings are in `eslint.config.mjs`.

## Page objects

Every page object class extends `BasePage` from the test package: pages, and components such as
the navbar, alerts, wizards and dialogs. The base page gives each one:

- `getCurrentUrl()`: the address the browser is on now. It reads the address once, without waiting, so
  to check where a test ended up, use `await expect(adminUser.page).toHaveURL(...)`, which waits for it.
- `getTabTitle()`: the browser tab's title now. It reads the title once, without waiting, so to check
  it, use `await expect(adminUser.page).toHaveTitle(...)`, which waits for it.
- `takeScreenshot(name)`: a full-page screenshot, added to the test's report under that name. It only
  works while a test is running.

Page objects go in the `pages` folder. For example, `pages/products.page.ts` is the Products page. Parts that appear on many
pages, such as the menu, a dialog or a wizard, are component classes in the same folder. `fixtures.ts` lists every page and component a user has.

### What goes in a page object

Page objects hold locators, and tests act on them with Playwright directly, so every click, fill and
check shows up in the test and its report. Each line names the user first:
`<user>.<pageObject>.<locator>.<playwrightMethod>`.

```ts
await adminUser.navbarPage.productsLink.click();
await adminUser.productsPage.newProductLink.click();
await adminUser.productFormPage.nameInput.fill(testProduct.name);
await adminUser.productFormPage.createButton.click();
```

- **Locators are properties**: buttons, fields, headings, and fixed sets of values such as a product's
  `priceValue` or a request's `statusValue`.
- **Location strategies belong in page objects, not tests.** `getByRole`, `getByLabel`, `getByText`,
  `filter`, `first()` and the like are written in the page object, and the test only names the
  locator. Anything that's the same on every run gets a property of its own, even one of a set: each
  radio button (`highPriorityRadio`, `urgentPriorityRadio`), each Review step section
  (`softwareReviewRegion`), each fixed message (`settingsSavedAlert`), the first row
  (`firstProductRow`).
- **Pages are opened from the navbar**, the way a person moves around the app:
  `await adminUser.navbarPage.productsLink.click()`. The `NavbarPage` has a property for every link in
  its menu. A page the menu doesn't link to is opened from the page that does: the New product form from
  Products, and a request's page from its number on My requests or Approvals. Page objects have no `path`.
  `page.goto` is only for a plan step that goes to an address, such as "Go to the address /products/new.",
  and for the signed-out user's first visit.
- **A dialog that's still open blocks the navbar.** A submitted request wizard stays open until it's
  closed, so the plan selects Done before the user moves on.
- **Methods only for dynamic tables and lists**: rows that come and go, found by a value a test
  creates or loops over, such as `adminUser.productsPage.productRow(sku)`,
  `adminUser.approvalsPage.approveButton(requestNumber)` or
  `adminUser.categoriesPage.productCountLink(categoryName)`.
- **Lookup methods never read the page**: they build a locator and return it, so they're never
  `async`. A method that read the page first, such as finding a column's position from its headings,
  would fix what it read into the locator, and Playwright's retrying couldn't correct it.
- **No methods for flows**, such as signing in or filling in a form. Those steps go in the test, even
  when they're long.
- **No nested page objects**: a page object holds locators, never another page object or component.
  Wizards and dialogs sit beside the pages on each user, named for what they're for:
  `adminUser.announcementWizard.titleInput`, `adminUser.rejectDialog.confirmButton` or
  `adminUser.deleteProductDialog.confirmButton`. Only one dialog is open at a time, so a dialog titled
  with a name or number, such as "Edit Electronics" or "Reject REQ-1016", matches whichever is open:
  `adminUser.editCategoryDialog`. In the same way, `standardUser.requestWizard` is whichever request wizard is
  open, for the steps the plan writes the same way for all three, such as "Select View request.".
- **One class per file**: every page object, dialog, wizard or other component has a file of its own,
  named after it and ending in what it is: `home.page.ts` for a page, `announcement.wizard.ts` for a
  wizard, and `confirm.dialog.ts` for a dialog.
- **Text that depends on the test's own data is checked, not searched for.** A message that names
  what the test created is the newest message on the page, so the test checks its text with
  ``toContainText(`Approved ${requestNumber}.`)`` on `adminUser.alertsPage.newestAlertMessage`.
  Playwright keeps retrying, and a failure shows the message that appeared instead. New messages
  stack at the end, so `newestAlertMessage` is right whenever the check comes straight after the
  action that shows the message. Rows found by the test's data, such as a new product's Updated
  entries in the activity log, come from a lookup method, `updatedEntryRows(itemName)`, and the test
  checks that one of them has the expected text: `toContainText(['Price: 19.99 → 24.50; …'])`.
  Page objects never return true or false.
- **A table cell is found by its column's heading, not its position.** All requests lets people hide
  and reorder its columns, so `allRequestsPage.statusCell(requestNumber, requesterName)` is the cell
  under the Status heading in the row whose Number and Requester cells hold those values. Each value
  is matched in its own column: REQ-1093 is Admin Two's request and Admin One decided it, so a row
  match that looked for "Admin One" in any cell would find it. ARIA doesn't tie a cell to its
  heading, so the page object uses XPath that counts the headings before the named one each time
  Playwright looks. It follows the columns when they move, finds nothing when the column is hidden,
  and retries like any other locator.
- **The user is written out every time**: `standardUser.equipmentWizard.itemSelect`, not a shortcut
  such as `const wizard = standardUser.equipmentWizard`, so every line says whose browser it acts in.
- **Every locator says what it is**, by the element it finds, or for a plain `div` or `span`, by what
  it is to the person using the app:

  | It finds                                              | Its name ends in      | For example                                       |
  | ----------------------------------------------------- | --------------------- | ------------------------------------------------- |
  | an `<input>`: text, number, date, search or file      | `Input`               | `skuInput`, `searchInput`, `imageInput`           |
  | a `<textarea>`                                        | `Textarea`            | `descriptionTextarea`, `reasonTextarea`           |
  | a `<select>`                                          | `Select`              | `categorySelect`, `itemSelect`                    |
  | a checkbox                                            | `Checkbox`            | `lowStockOnlyCheckbox`, `pinnedCheckbox`          |
  | a button or a link                                    | `Button`, `Link`      | `exportCsvButton`, `newProductLink`               |
  | a heading, table, list or image                       | `Heading`, `Table`…   | `submittedHeading`, `productsTable`, `photoImage` |
  | a row or list item, or several                        | `Row(s)`, `ListItems` | `productRows`, `historyListItems`                 |
  | a table's column headings, or a cell in one column    | `Headers`, `Cell`     | `columnHeaders`, `statusCell(requestNumber, …)`   |
  | the value beside a label, such as Price: $19.99       | `Value`               | `priceValue`, `statusValue`                       |
  | a badge or an alert                                   | `Badge`, `Alert`      | `audienceBadge`, `decisionAlert`                  |
  | a line of text, such as "Showing 1–10 of 60 products" | `Text`                | `summaryText`, `progressText`, `bylineText`       |
  | the number on a dashboard card                        | `CardNumber`          | `productsCardNumber`                              |

  Methods that find a locator are named the same way: `productRow(sku)`, `productCountLink(name)`.

- **Every name says what it is**: users end in `User` (`standardUser`, `adminUser`), page objects in
  `Page` (`productsPage`, `keycloakPage`), wizards in `Wizard` and dialogs in `Dialog`. A test's own
  variables say what they hold, such as `testProduct`, `rejectionReason` or `deliveryAddress`.
- **Assertions keep Playwright's shape**:
  `await expect(adminUser.requestPage.statusValue).toHaveText('Rejected')`.
- **A check's message is written inside `expect(`**: it's the Then step's text as a sentence, as the second
  argument:
  `await expect(adminUser.requestPage.statusValue, 'The admin user sees the request as Rejected, with the reason.').toHaveText('Rejected')`.
  It's never kept in a variable. When several checks share an expected result, each one repeats it.
- **A value read from the page is checked first**: when a step needs a value the page shows, it first checks that
  the page shows it, then reads it. A read such as `innerText()` waits for the element, not for its text.

The base page's three methods are the team's agreed exception.

Helpers outside page objects are only for tricks, test data and setup, such as the `test-data.ts` files, which
make unique names, SKUs, dates and products, and `support/catalog-api.ts`, which Given steps use to set up
categories and products through the API.

To check a download, start waiting for it before the click that starts it:

```ts
const downloadPromise = standardUser.page.waitForEvent('download');
await standardUser.productsPage.exportCsvButton.click();
const csvDownload = await downloadPromise;
```

## Signing in

Each user signs in on demand with their client certificate in a fresh browser context of their own,
and nothing is saved between tests: there's no setup project and no saved session. Nothing is typed:
`oauth2-proxy`, in front of the app, sends the browser to Keycloak, which reads the certificate and
sends it straight back. Before the first step runs, the fixture waits for the user menu to show the
expected account's name. If sign-in fails, it says why: what Keycloak's, the app's or
`oauth2-proxy`'s error page says, or that the app or Keycloak isn't answering. See
[MULTI_USER_PKI_AUTH.md](MULTI_USER_PKI_AUTH.md) for why the tests sign in this way, how it runs in
parallel, and when to change it.

The step files import `When`, `Then` and `expect` from `fixtures.ts`. A step asks for
the users it needs by name, the same way it asks for any fixture:

<!-- prettier-ignore -->
```ts
When('the admin user selects Approve for the request, enters the note, and selects Approve', async ({ adminUser, scenarioContext }) => {
```

Each user gets a fresh browser context of their own, with their account's certificate and every page
object for the app on it. A signed-in user's browser opens on the app's home page, the Dashboard, so the navbar is there from the first step. The signed-out user's browser has the standard
account's certificate and starts on a blank page so the sign-in scenario controls the first visit.
Each also has their `page` and their `account` (such as `adminUser.account.name`). Playwright only opens browsers for the users a test asks for, and the
trace shows every user's page.

| User               | Account   | Use it for                                                                        |
| ------------------ | --------- | --------------------------------------------------------------------------------- |
| `standardUser`     | standard1 | Most tests: shared by many tests at the same time                                 |
| `adminUser`        | admin1    | Admin tests: also shared                                                          |
| `standardSideUser` | standard2 | A test that changes the user's own data, such as Settings. Tag it `@side-account` |
| `signedOutUser`    | standard1 | A test that signs in itself, such as the sign-in test: certificate, blank page    |

Tests on a shared account run at the same time as each other, so they mustn't change anything stored
for the user, such as settings or preferences. They create records with unique names and check only
those. Each test has its own independent Keycloak session, so signing out in one test doesn't affect
any other test. A test that has to change the user's own data uses `standardSideUser` and is tagged
`@side-account`, which runs it in the `side-accounts` project, one test at a time. That only holds
within one run: when you shard, run the `side-accounts` project as a job of its own, and give every
job that runs it against the same environment the same GitLab `resource_group` (a plain name, such
as `side-accounts-staging`), so pipelines and browser matrices take turns. See
[MULTI_USER_PKI_AUTH.md](MULTI_USER_PKI_AUTH.md) for pipelines in other projects. A test that uses
`standardSideUser` without the tag fails straight away, before it opens a browser.
