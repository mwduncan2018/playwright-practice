# Multi-User PKI Authentication in `charlie-playwright`

This document explains how `charlie-playwright` handles multiple authenticated users against PKI-backed Keycloak, why it uses **on-demand per-actor browser contexts** instead of pre-run `storageState` session capture, how alternative approaches compare, and when to revisit those trade-offs in a workplace environment.

---

## Why PKI Changes the Session-Capture Trade-Off

With username/password authentication, a pre-run Playwright `setup` project that logs in once and saves `storageState` avoids rendering a login form and typing credentials on every test. Under this repo's PKI + SPA architecture, the mechanics are different:

1. **Both apps keep OIDC tokens in JavaScript memory only.**
   `super-catalog/frontend/src/auth.tsx` and `super-portal/frontend/src/auth.tsx` initialize `keycloak-js` with `onLoad: 'login-required'` and PKCE (`S256`). Tokens are never written to `localStorage` or app cookies.
2. **`storageState` only captures Keycloak's SSO cookie—not the app session.**
   Because a fresh browser context starts with no in-memory token, `page.goto('/')` still redirects to Keycloak for an authorization code and exchanges it for a token on every test, whether `storageState` is loaded or not.
3. **PKI sign-in here is headless and zero-interaction.**
   In `keycloak-realm.json`, the `browser certificate` flow runs `auth-cookie` (priority 10) and `auth-x509-client-username-form` (priority 20) with `confirmation-page-disallowed: true` and no password form. When Playwright attaches a user's `.pfx` via `clientCertificates`, Keycloak maps the certificate's Common Name (CN) to the user during the TLS handshake and redirects straight back to the app in the same single round-trip.

### Local Benchmark (Fresh PFX vs. Saved `storageState` + PFX)

Across eight paired comparisons per app in headless Chrome (alternating order, timed from `browser.newContext()` until **Standard One** appeared in the user menu, **excluding** upfront setup time):

| App           | Fresh context with PFX | Saved `storageState` + matching PFX | Difference |
| ------------- | ---------------------: | ----------------------------------: | ---------: |
| Super Catalog |                 285 ms |                              277 ms |       8 ms |
| Super Portal  |                 228 ms |                              227 ms |       1 ms |

- Every measured run made one Keycloak authorization request and one token request.
- Checking session IDs confirmed that saved-state runs reused the seeded Keycloak session while fresh runs created an independent session per context.
- Saving **1–8 ms per context** does not justify authenticating all accounts up front before even a single-user scenario can run, nor maintaining cookie files and shared-session constraints.

---

## How `charlie-playwright` Implements Multi-User PKI

All authentication mechanics live behind the shared fixtures so Gherkin `.feature` files express only business roles (`standard user`, `admin user`, `standard side user`, `signed-out user`) and never mention certificates, cookies, or Keycloak.

### 1. Account & Certificate Configuration (`shared/accounts.ts`)

Each logical account maps to a role, username, display name, and `.pfx` file in `TEST_CERTIFICATE_FOLDER`:

| Fixture            | Account key     | Username    | Display name | Role       | Purpose                                                       |
| ------------------ | --------------- | ----------- | ------------ | ---------- | ------------------------------------------------------------- |
| `standardUser`     | `standard`      | `standard1` | Standard One | `standard` | Shared parallel standard-user scenarios                       |
| `adminUser`        | `admin`         | `admin1`    | Admin One    | `admin`    | Shared parallel admin scenarios                               |
| `standardSideUser` | `standard-side` | `standard2` | Standard Two | `standard` | Scenarios that mutate user-level data (tagged `@side-account`) |
| `signedOutUser`    | `standard`      | `standard1` | Standard One | `standard` | Sign-in / sign-out tests (certificate attached, blank page)   |

`clientCertificates(accountName)` scopes each `.pfx` strictly to `new URL(TEST_KEYCLOAK_URL).origin`, so the browser never presents the certificate to any other origin. The passphrase comes from `TEST_CERTIFICATE_PASSPHRASE` and is passed only to Playwright's context options—never typed into a page or captured in traces.

### 2. Lazy Per-Actor Browser Contexts (`shared/fixtures.ts`)

`testWithUsers(createAppPages)` exposes one fixture per actor. For each actor a scenario's steps request, `openAs()`:

1. Opens a fresh `BrowserContext` with that actor's `clientCertificates`.
2. Keeps that context alive across all steps in the scenario for that actor.
3. Closes the context when the scenario finishes.

Why this works cleanly with `playwright-bdd`:

- **Multi-user workflows stay isolated:** In scenarios like Super Portal's approvals (`@SP-006`, `@SP-007`), `standardUser` and `adminUser` run simultaneously in separate browser contexts with distinct certificates and independent Keycloak sessions, sharing only test data through `scenarioContext`.
- **Single-scenario runs stay fast:** Running `npm test -- --grep @SC-002` opens and authenticates only `standard1`—never unused accounts.
- **Full session isolation:** Signing out in one test cannot invalidate another parallel test's Keycloak session.
- **Clean traces and failure screenshots:** Every actor's context is created via Playwright's `browser.newContext()`, so failure screenshots and traces automatically capture each open actor's page.

### 3. Readiness Verification & Failure Diagnostics (`shared/fixtures.ts`)

Because there is no upfront `setup` project, `openAs()` handles sign-in diagnostics directly before Step 1 executes:

- **Certificate load errors:** `browser.newContext()` is wrapped in `try/catch` so a missing `.pfx` file or wrong passphrase fails immediately with a message naming the account, username, `.pfx` path, `TEST_CERTIFICATE_FOLDER`, and `TEST_CERTIFICATE_PASSPHRASE`.
- **Keycloak refusal vs. authenticated UI:** For signed-in fixtures, after `page.goto('/')`, the fixture waits on a single combined locator:

  ```ts
  const signedInOrRefused = appPages.navbarPage.userMenuButton.or(keycloakPage.errorMessageText);
  await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
  ```

  Using `.or()` avoids leaving a dangling background `waitFor` in Playwright traces (unlike `Promise.race`). If `keycloakPage.errorMessageText` appears, the fixture reads Keycloak's error text and throws an actionable failure.
- **Identity verification (avoiding the URL race condition):** Once the app loads, the fixture asserts that `navbarPage.userMenuButton` contains `userAccount.name`. Waiting only for the app's origin and `!url.hash.includes('code=')` is unsafe: right after `page.goto('/')`, the unauthenticated SPA already satisfies both conditions while fetching `/config.json` before `keycloak.init()` triggers the redirect. Checking the authenticated user menu guarantees the right account actually reached the app.

### 4. Protecting Persistent User-Level State (`@side-account`)

Separate browser contexts isolate **browser and Keycloak sessions**, not **server-side data tied to a username**. For example, Super Portal stores preferences by username (`super-portal/backend/app/routers/preferences.py`), so two parallel tests using `standard1` in separate contexts would still overwrite each other's settings.

To handle this cleanly without premature complexity:

- Tests that modify user-level settings use `standardSideUser` (`standard2`) and must carry the `@side-account` tag.
- `playwright.config.ts` splits runs into two projects: the main browser project (`grepInvert: /@side-account/`, parallel) and `side-accounts` (`grep: /@side-account/`, `workers: 1`).
- `standardSideUser` enforces this invariant at runtime: using it without `@side-account` fails immediately before opening a browser.

---

## Approaches Evaluated and Ranked

| Rank | Approach | Summary & Verdict |
| :---: | --- | --- |
| **1** | **On-demand fresh `BrowserContext` with `clientCertificates` per actor** *(Implemented)* | Best fit for `charlie-playwright`. Minimal moving parts, true per-test Keycloak session isolation, no cookie artifacts on disk, fast filtered single-test runs, and nearly identical per-context speed locally (within 1–8 ms). |
| **2** | **Pre-run `setup` project capturing `storageState` + `clientCertificates`** | Good fallback when an environment makes fresh PKI sign-in expensive or interactive (see triggers below). Downsides here: authenticates all accounts even for single-user runs, requires keeping `playwright/.auth/` out of git/CI artifacts, creates shared-session logout hazards, and adds little local speed for `keycloak-js` SPAs. |
| **3** | **Worker-scoped authenticated contexts / pages** | Reuses a live SPA page across tests in a Playwright worker so `keycloak-js` keeps its in-memory JWT and avoids per-test OIDC redirects. Fastest for huge suites, but weakens test isolation (in-memory UI state, toasts, storage can leak) and complicates per-test traces and `playwright-bdd` actor fixtures. |
| **4** | **Programmatic token acquisition or OIDC mocking** | Poor fit here: `keycloak-realm.json` disables direct access grants (public PKCE clients only), `keycloak-js` stores tokens in memory rather than `localStorage`, and mocking OIDC bypasses real PKI/Keycloak integration bugs. |
| **5** | **OS certificate store + persistent browser profiles** *(Avoid)* | Mirrors manual browsing (`pki/install-certificates.ps1`), but triggers native OS certificate pickers Playwright cannot click, prevents running multiple actors side-by-side cleanly, breaks on Firefox/Linux CI, and leaks host machine state into tests. |

---

## When to Revisit This Design in a Workplace Environment

Keep the Gherkin features and named actor fixtures unchanged—only swap the plumbing inside `shared/fixtures.ts` and `playwright.config.ts` if one of these real-world triggers appears:

1. **Re-introducing pre-run `storageState` capture:**
   - Worth measuring if your workplace Keycloak enforces a **PKI confirmation screen**, slow **OCSP/CRL revocation checks**, slow **LDAP/directory lookups**, or **MFA**, or if the tested app uses **server-side BFF session cookies** that skip the IdP redirect altogether.
   - *Guardrail:* Before saving `storageState`, always wait for an authenticated UI element showing the expected user's name (never just the app URL), and benchmark fresh vs. cached runs end-to-end including setup time.
2. **Moving from `@side-account` to an account pool or lease:**
   - Defer until enough stateful-user tests exist that serializing them under `workers: 1` becomes a real bottleneck.
   - *CI caveat:* Mapping accounts by Playwright's `parallelIndex` (e.g. `standard1`–`standard4`) prevents collisions only **within one test run**. If multiple CI jobs target the same shared environment concurrently, each job has its own `worker 0` and they will still collide on server-side user data—requiring isolated environments per pipeline, CI concurrency locks, or an external account-leasing mechanism.
3. **Adopting worker-scoped contexts:**
   - Consider only if a very large `keycloak-js` suite becomes bottlenecked by per-test OIDC redirects and you are prepared to build explicit between-test app state reset hooks.

---

## Adding a New Actor or Role

1. Add the user's `.pfx` to the certificate folder (`TEST_CERTIFICATE_FOLDER`) and register the account in `shared/accounts.ts` under `ACCOUNTS`.
2. Add the typed fixture property to `Users<AppPages>` and wire it via `openAs(...)` in `shared/fixtures.ts`.
3. If the actor mutates persistent per-user state, enforce a tag check (like `@side-account`) and isolate it in `playwright.config.ts`.
4. Reference the new fixture directly in step definitions—no changes to `playwright.config.ts` auth setup are needed.
