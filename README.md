# Super Apps

A practice repo for Playwright test automation: four test projects and two example apps to test,
all signing in through Keycloak with client certificates (PKI), not passwords.

| Folder | What it holds | Status |
| --- | --- | --- |
| `alpha-playwright/` | A Playwright test project for exploring ideas | In progress, see [alpha-playwright/README.md](alpha-playwright/README.md) |
| `beta-playwright/` | A Playwright test project kept close to the setup used at work | In progress, see [beta-playwright/README.md](beta-playwright/README.md) |
| `charlie-playwright/` | A copy of `alpha-playwright` made on 2026-11-17, where the work continues | In progress, see [charlie-playwright/README.md](charlie-playwright/README.md) |
| `zed-playwright/` | The test automation, with each app's manual test plan | Ready: 20 tests, see [zed-playwright/README.md](zed-playwright/README.md) |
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

Both apps share these users. None has a password: each signs in with their own certificate,
`pki/certs/<username>.pfx`, whose common name is the username.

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

Both apps sit behind `oauth2-proxy`, a reverse proxy that also hands the access token to the page
(what OAuth's guidance for browser apps calls a token-mediating backend). Each proxy is a confidential
OIDC client using Authorization Code + PKCE with Keycloak, stores the user's encrypted session in an
`HttpOnly` cookie (`_oauth2_proxy_catalog` / `_oauth2_proxy_portal`, split across `_0`/`_1` when
tokens exceed 4 KB; each app has its own name because both are on `localhost`, where a site with one
app would use the default `_oauth2_proxy`), and forwards the verified access token to FastAPI via
`X-Forwarded-Access-Token`. Each frontend fetches `/api/me` on startup and stores the token in
`sessionStorage['token']` (repopulating it automatically on reload from the proxy cookie without
redirecting to Keycloak), and sends it as `Authorization: Bearer` on its other API calls. `/api/me`
itself and product images carry only the proxy cookie; FastAPI uses the token the proxy forwards
first. When the session can't be used any more, the next API call gets
a 401. A page that was loading data signs in again once, through the proxy, and comes back to the
same page; a change isn't sent again, and the page says nothing was changed. Because both apps
share the same Keycloak realm, signing in to one signs you in to the other in the same browser.

'''
Creating Gherkin from Manual Test Plan
	GPT-6.2 Sol
		-count of times all scenarios were placed in only a single Gherkin file 
			0
		-count of tests missed
			0
		-count of scenario testing multiple things 
			0
		-count of steps doing multiple things
			0
		-count of implementation details slightly mentioned
			0
		-count of steps that should have used a table
			0
		-count of a scenario starting from the end of the previous scenario
			0
	GPT-5.6 Luna
		-count of times all scenarios were placed in only a single Gherkin file 
			1
		-count of tests missed
			1
		-count of scenario testing multiple things
			2
		-count of steps doing multiple things
			1
		-count of implementation details slightly mentioned
			1
		-count of steps that should have used a table
			1
		-count of a scenario starting from the end of the previous scenario
			2
Creating Tests from Manual Test Plan
	GPT-6.2 Sol
		-count of times page object model not used
			0
		-count of times simply checked a dialog for text rather than individual element text
			0
		-count of times did not annotate test (@smoke, @regression, etc.)
			0
		-count of times did not initialize test data before test
			0
		-count of times AI did not reset admin settings at the conclusion of the test
			0
	GPT-5.6 Luna
		-count of times page object model not used
			1
		-count of times simply checked a dialog for text rather than individual element text
			3
		-count of times did not annotate test (@smoke, @regression, etc.)
			1
		-count of times did not initialize test data before test
			2
		-count of times AI did not reset admin settings at the conclusion of the test
			1
Creating Tests from Gherkin
	GPT-6.2 Sol
		-count of times AI asked to use my Google Chrome when it should have used Playwright
			0
		-count of times all scenarios were placed in a single feature file 
			0
		-count of times it completely wet the bed when refactoring page object methods and step definitions
			0
	GPT-5.6 Luna
		-count of times AI asked to use my Google Chrome when it should have used Playwright
			1
		-count of times all scenarios were placed in a single feature file 
			1
		-count of times it completely wet the bed when refactoring page object methods and step definitions
			ALL OF THEM


CONCLUSION:

GPT-6.2 Sol demonstrates superior zero-shot instruction following compared to GPT-5.6 Luna. The difference in results highlights a gap in model capability, specifically in handling complex, multi-constraint tasks in a single pass.

When processing the manual test plan, the markdown best practices, and the website attributes simultaneously, GPT-5.6 Luna fails to maintain all instructions. It drops secondary constraints, such as scenario independence and single-action steps, while focusing on the primary task of formatting the Gherkin syntax. GPT-6.2 Sol possesses the capability to apply all provided constraints simultaneously without dropping them.

Because your workplace restricts you to GPT-5.6 Luna, you are required to compensate for its lower zero-shot capability. You will need to use the explicit follow-up prompting strategy or break your initial request into smaller, sequential tasks so the model processes fewer constraints at one time.
'''