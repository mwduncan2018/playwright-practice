# Multiple users with PKI Keycloak

How `playwright-super-catalog` signs in several users at once when the apps sit behind `oauth2-proxy` and a
certificate-only Keycloak, why it works this way, and when to change it.

## The design

Every user in a scenario is a fixture built fresh for that scenario: a browser context of its own,
with its own client certificate and its own sign-in. Nothing is saved between tests, and there's no
setup project.

Two well-known patterns describe it:

- **Actor** (from the Screenplay pattern): each user is one object, such as `standardUser` or
  `adminUser`, holding its own browser context, page, page objects and account. Steps ask for the
  users they need by name. Only this idea comes from Screenplay; the tests keep their page objects.
- **Fresh Fixture** (from Gerard Meszaros's _xUnit Test Patterns_): each test builds its own fixture
  instead of sharing one. Here the fixture is a signed-in user. Playwright's fixtures inject it into
  the steps and close it when the scenario ends.

## How it works

The stack: each app sits behind `oauth2-proxy` (cookie sessions). Keycloak's browser flow is
certificate-only: it reads the client certificate, takes the username from its Common Name and sends
the browser straight back, with no form and no confirmation page (the realm turns off the
confirmation page Keycloak shows by default).

Sign-in lives in the test package, `@super-apps/test-package`, built in `playwright-package` (see the README's
"The test package"). Each
user fixture is written out in the app's `fixtures.ts`, and uses the package's two sign-in functions with what only
the app knows: the account, its certificate (`certificate(username)`), the app's page objects, its user menu and its
"couldn't sign you in" message. Each user fixture:

1. Opens a browser context with the account's `.pfx` (`newCertificateContext()`), through Playwright's
   `clientCertificates` option, for Keycloak's address only (`TEST_KEYCLOAK_URL`).
2. Opens a page, builds the app's page objects on it, and goes to `/` (`signInWithCertificate()`).
   `oauth2-proxy` sends the browser to Keycloak, which reads the certificate and sends it back signed in.
3. Waits up to 15 seconds for the user menu or an error page: Keycloak's, the app's "couldn't sign
   you in" page, or `oauth2-proxy`'s. If sign-in fails, the message names the account and says what
   went wrong: what the error page says, or that neither the app nor Keycloak answered.
4. Checks that the user menu shows the account's name.
5. Hands the user, `{ ...pages, page, account }`, to the steps with `use`, then closes the context after
   the scenario.

`signedOutUser` gets the standard account's certificate but doesn't open the app, so a sign-in
scenario controls the first visit.

When bddgen writes a scenario's test, it lists every fixture the scenario's steps use. So each
scenario signs in only the users its steps ask for, and all of them before its first step.

## Users and accounts

The accounts are in `ACCOUNTS` in `support/accounts.ts`. Each one's `.pfx` is in
`TEST_CERTIFICATE_FOLDER`, which is `certs/` in this repo, named after its username.

| Fixture            | Account key     | Username    | Use it for                                                       |
| ------------------ | --------------- | ----------- | ---------------------------------------------------------------- |
| `standardUser`     | `standard`      | `standard1` | Most tests: shared by many tests at the same time                |
| `adminUser`        | `admin`         | `admin1`    | Admin tests: also shared                                         |
| `standardSideUser` | `standard-side` | `standard2` | A test that changes the user's own data. Tag it `@side-account`  |
| `signedOutUser`    | `standard`      | `standard1` | A test that signs in itself: certificate, blank page             |

## Parallel runs

- **Browsers don't share anything.** Each user has a browser context of its own, so cookies and
  storage never mix between users or tests.
- **Sessions don't share anything.** Each browser signs in to its own Keycloak session. Two browsers
  signed in as the same account don't affect each other, even if one signs out.
- **Shared accounts are never changed by a test.** Tests on `standard1` and `admin1` run at the same
  time, so they create records with unique values and check only those. They never change what's
  stored for the user, such as settings. (Meszaros calls this an Immutable Shared Fixture.)
- **A test that changes the user's own data uses its own account.** It uses `standardSideUser`, is
  tagged `@side-account`, and runs in the `side-accounts` project, one test at a time. Super Portal
  keeps settings by username, so two tests changing `standard1`'s settings at once would collide.
- **`workers: 1` only holds within one run.** When you shard, run the `side-accounts` project as a
  job of its own. Give every job that runs it against the same environment the same GitLab
  `resource_group`, with a plain name such as `side-accounts-staging`, so those jobs take turns
  across pipelines and across a browser matrix. GitLab keeps resource groups per project, so a
  pipeline in another project that tests the same environment needs its own arrangement, such as
  triggering this project's pipeline. The other way is an account of its own for each worker, from a
  pool.

The whole suite passes with 8 workers running fully in parallel.

## Why not saved sessions

Signing in once in a setup project and saving `storageState` for every test, or capturing sessions
with a script before the run, is the Shared Fixture pattern (Meszaros calls the second a Prebuilt
Fixture). It's meant for when building a fresh fixture is too slow. That made sense with passwords;
with a certificate there's nothing to type. Sharing sessions also brings problems that these checks
on this stack showed:

- **Saved sessions go stale.** A saved session stopped working 30 minutes after it was saved, even
  while tests kept using it. Browsers renew their own copy, but the file keeps the original, and
  Keycloak's default session settings accept that for 30 minutes.
- **One sign-out breaks the others.** Signing out ends the Keycloak session for every test sharing
  the saved session, and they lose it within about 5 minutes.
- **Failures are hard to read.** A browser opened from a stale session without a certificate stopped
  at Keycloak's page on Windows instead of failing with a clear message.
- **More to keep in step.** A setup project runs again for every filtered run and every shard, and
  VS Code and UI mode run it only when it's ticked.

## When to change it

Keep the features, steps and user fixtures as they are. Change only the test package (release a new version and install it in each repo) and `fixtures.ts`
if one of these turns up at work:

- **Test accounts have no `.pfx` files** (certificates on smart cards only): nothing can sign in
  unattended. Ask for certificate files for the test accounts.
- **A page comes between choosing the certificate and the app:** Keycloak's "You will be logged in
  as …" confirmation, which Keycloak shows unless it's turned off, or an oauth2-proxy "Sign in with"
  page. Add a step to `signInWithCertificate()` in the test package that clicks through it. Without it, every sign-in waits 15 seconds
  and fails.
- **The app's own address asks for the certificate too** (Chrome's certificate dialog names the
  address that asks): add that origin to `newCertificateContext()` in the test package. Playwright
  answers a certificate request only for the origins listed there.
- **A certificate file won't load even with the right passphrase:** older tools export `.pfx` and
  `.p12` files with encryption that current Node no longer reads. Export the file again with AES
  encryption.
- **Keycloak limits sessions per user,** or signing in is slow or unreliable there: sign each user in
  once per worker (a worker-scoped fixture) and reuse that session, with the certificate still
  attached so an expired session signs in again by itself.
- **Many tests change a user's own data:** move from the single side account to an account pool, one
  account per worker. A pool keyed on the worker's index is only safe within one run; across shards
  or pipelines it needs the shard number too, or an account lease.

## Certificates, traces and reports

- Certificates are in the repo, encrypted, and other environments' passphrases never are: the `.pfx`
  files are committed in `certs/`, and `TEST_CERTIFICATE_PASSPHRASE` comes from `.env` locally, and from a
  masked variable in a pipeline. Only the local Docker environment's passphrase is in `.env.example`. The passphrase is only passed to the browser context, never typed into a page.
- A trace records each signed-in user's access token in its network requests, and their sign-in
  cookies: the app's `oauth2-proxy` cookie, and Keycloak's own, which signs in as that user to every
  app in the realm without the certificate. Closing the browser doesn't sign out, so the cookies keep
  working until the sessions time out (30 minutes after their last use, with Keycloak's defaults).
  Keep traces and HTML reports out of public places, and give pipeline artifacts a short expiry.

## Adding a user

1. Create the user in Keycloak, with a certificate whose Common Name is the username, and put its
   `.pfx` in this repo's `certs/` folder.
2. Add the account to `ACCOUNTS` in `support/accounts.ts`.
3. Add the fixture to the app's `fixtures.ts`: its type in the `CatalogFixtures` type, and
   the fixture itself, written like `adminUser`: `newCertificateContext(browser, certificate(account('approver').username))`,
   `signIn(browserContext, 'approver', baseURL)`, `use`, then close the browser context.
4. If the user's own data gets changed by tests, give it a tag check like `@side-account` and a
   project of its own in the test package's config.
