# Super Apps

A practice repo for Playwright test automation: two example apps that sign in through Keycloak with
client certificates (PKI), not passwords, a Playwright test repo for each app, and the test package
both test repos install. The three Playwright folders stand in for separate repos at work.

| Folder | What it holds | Status |
| --- | --- | --- |
| `playwright-super-catalog/` | Super Catalog's Playwright tests, as Gherkin scenarios with playwright-bdd | In progress, see [playwright-super-catalog/README.md](playwright-super-catalog/README.md) |
| `playwright-super-portal/` | Super Portal's Playwright tests, as Gherkin scenarios with playwright-bdd | In progress, see [playwright-super-portal/README.md](playwright-super-portal/README.md) |
| `playwright-package/` | `@super-apps/test-package`, which both test repos install: config, reporter, certificate sign-in, base pages | See [playwright-package/README.md](playwright-package/README.md) |
| `super-catalog/` | Super Catalog: React front end, FastAPI back end | Ready at http://localhost:3001 |
| `super-portal/` | Super Portal: React front end, FastAPI back end | Ready at http://localhost:3002 |

The files at the root make up the local environment the tests run against:

- `docker-compose.yml` makes the test certificates, then starts Keycloak, Super Catalog, Super Portal,
  and an `oauth2-proxy` reverse proxy in front of each app.
- `keycloak-realm.json` defines the users, roles, confidential app clients and certificate sign-in that
  Keycloak loads.
- `pki/` makes the test CA and the users' certificates: see [pki/README.md](pki/README.md).
- `.gitattributes` keeps Unix line endings, so files still work inside Linux containers when the
  repo is checked out on Windows.

## Start and stop

Docker Desktop must be running.

```bash
docker compose up -d --build --wait   # build the apps, start everything, wait until it's ready
docker compose ps                     # what's running, and whether it's healthy
docker compose logs super-portal      # one service's log: certificates, keycloak, super-catalog, super-portal, or an app's oauth2-proxy (super-catalog-proxy, super-portal-proxy)
docker compose down                   # stop, and throw away all data and sign-ins
```

The first build takes a few minutes; later starts take about 30 seconds, mostly Keycloak.

Keycloak loads `keycloak-realm.json` each time its container is created. Changes made in the admin
console last until `docker compose down`; the next start begins again from the file. To change
users, roles or clients for good, edit the file, then run `docker compose down` and
`docker compose up -d --wait`.

Each app reloads its sample data every time it starts, so `docker compose restart super-catalog`
(or `super-portal`) resets that app without touching Keycloak.

## Keycloak

| | |
| --- | --- |
| Version | 26.8.2, pinned in `docker-compose.yml` |
| Realm | `super-apps`, shown as "Super Apps" on Keycloak's pages |
| Sign-in | A client certificate only, through the "browser certificate" flow. No passwords |
| Try a sign-in | https://localhost:8443/realms/super-apps/account, with a user's certificate imported |
| Admin console | https://localhost:8443/admin, local account `admin` / `admin` |
| Token issuer | `https://localhost:8443/realms/super-apps` |

Keycloak is bound to 127.0.0.1, so other machines on your network can't reach it. To use a
different admin console account, set `KEYCLOAK_ADMIN_USERNAME` and `KEYCLOAK_ADMIN_PASSWORD` before
the container is created.

### Users

Both apps share these users. None has a password: each signs in with their own certificate, whose
common name is the username. Docker makes them in the git-ignored `pki/certs`, and each test repo
commits encrypted copies of the ones it uses in its `certs/` folder, renamed in work's pattern as `.p12` files,
such as `Test Admin T001.p12` for admin1.

| Username | Name | Role |
| --- | --- | --- |
| admin1 | Admin One | admin |
| admin2 | Admin Two | admin |
| admin3 | Admin Three | admin |
| admin4 | Admin Four | admin |
| standard1 | Standard One | standard |
| standard2 | Standard Two | standard |
| standard3 | Standard Three | standard |
| standard4 | Standard Four | standard |

| Role | Can |
| --- | --- |
| admin | Create, change and delete records, and approve requests |
| standard | View records and submit requests |

### App clients

| Client | App address (via `oauth2-proxy`) | Upstream app |
| --- | --- | --- |
| `super-catalog` | http://localhost:3001 | `super-catalog-proxy` → `super-catalog` |
| `super-portal` | http://localhost:3002 | `super-portal-proxy` → `super-portal` |

Both apps sit behind `oauth2-proxy`, a reverse proxy that keeps the session and passes the access
token to the app's back end, which hands it to the page from `/api/me` (together, what OAuth's
guidance for browser apps calls a token-mediating backend). Each proxy is a confidential OIDC client
using Authorization Code + PKCE with Keycloak, stores the user's encrypted session in an `HttpOnly`
cookie (`_oauth2_proxy_catalog` / `_oauth2_proxy_portal`; each app has its own name because both are
on `localhost`, where a site with one app would use the default `_oauth2_proxy`), and forwards the
verified access token to FastAPI via `X-Forwarded-Access-Token`. oauth2-proxy splits a cookie into
`_0` and `_1` when the whole cookie passes 4,000 characters; these sessions stay just under that, so
each app has one cookie. Each frontend fetches `/api/me` on startup and stores the token in
`sessionStorage['token']` (repopulating it automatically on reload from the proxy cookie without
redirecting to Keycloak), and sends it as `Authorization: Bearer` on its other API calls. `/api/me`
itself and product images carry only the proxy cookie; FastAPI uses the token the proxy forwards
first. When the session can't be used any more, the next API call gets
a 401. A page that was loading data signs in again through the proxy and comes back to the same
page, at most once a minute per tab; if the next call in that minute still gets a 401, the page
shows an error. A change isn't sent again, and the page says nothing was changed. Because both apps
share the same Keycloak realm, signing in to one signs you in to the other in the same browser.

### Compared with the work apps

These apps copy the sign-in of the work apps they're modelled on: a certificate-only Keycloak,
`oauth2-proxy` with its session in an encrypted cookie, the access token in
`sessionStorage['token']` and filled in again on reload without a trip to Keycloak, and nothing
about sign-in in `localStorage`. Where they differ, or guess, it's listed here.

| Different here | At work |
| --- | --- |
| Cookie names `_oauth2_proxy_catalog` and `_oauth2_proxy_portal`, because both apps share `localhost` | `_oauth2_proxy` |
| One session cookie per app | Two, `_oauth2_proxy_0` and `_oauth2_proxy_1`: a test that deletes the session cookie by name needs both |
| The apps use plain HTTP, so their cookie isn't `Secure` | Not checked |
| `localStorage` is empty, apart from an admin's column choices in Super Portal | UI preferences (theme, animations) |
| Docker makes the certificates in `pki/certs`, and each test repo commits copies of the ones it uses, renamed like work's `.p12` files (`Test Admin T001.p12`) | They're issued to you, and each repo commits the encrypted ones its accounts use |

| Guessed here, not checked at work | If work differs |
| --- | --- |
| Keycloak's confirmation page ("You will be logged in as …") is turned off; Keycloak shows it by default | Each test repo's `signIn()` in `fixtures.ts` needs a step that clicks Continue |
| oauth2-proxy sends the browser straight to Keycloak, with no "Sign in with" page | Each test repo's `signIn()` in `fixtures.ts` needs a step that clicks through it |
| Only Keycloak's address asks for the certificate | The other address goes in `newCertificateContext()` in `playwright-package` |
| A certificate's common name is the username | `ACCOUNTS` in each test repo's `support/accounts.ts` holds work's usernames, names and certificate file names; nothing else changes |
| oauth2-proxy renews the session after 4 minutes and its cookie lasts 8 hours (its defaults are no renewal and 7 days); Keycloak keeps its defaults: 5-minute access tokens, sessions that end after 30 idle minutes or 10 hours, refresh tokens that can be used more than once | How long a saved or shared session lasts |
| API calls go to the app's own address with `Authorization: Bearer`, but the back end uses the token the proxy forwards, so a stale or wrong Bearer token has no effect | A page left open past its token's lifetime, or a test that calls the API with an old token, gets 401s |
| After a 401 a page signs in again by itself; this was made up for these apps | A session problem these apps hide fails the test at work |
| Signing out ends the Keycloak session behind the scenes and lands on "You're signed out" | A sign-out scenario's steps and checks |

## Model comparison

How two AI models did at turning the test plans into Gherkin and tests: see [LUNA_VS_SOL.md](LUNA_VS_SOL.md).
