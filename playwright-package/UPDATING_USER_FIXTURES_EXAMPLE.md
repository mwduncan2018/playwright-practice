# Keeping USER_FIXTURES_EXAMPLE.md current

[USER_FIXTURES_EXAMPLE.md](USER_FIXTURES_EXAMPLE.md) is the code a new consumer repo copies to set up its users. It's
Markdown, so nothing compiles or runs it, and it goes out of date without anyone noticing. This file says when to
update it and how to check it before a release.

## When it needs updating

Update it in the same change, before the release, whenever one of these changes:

| What changed | Where |
| --- | --- |
| `certificate()`: its parameters, what it returns, or the file name it builds (`<username>.pfx`) | `src/auth/certificate.ts` |
| `newCertificateContext()` or `signInWithCertificate()`: their parameters or return values | `src/auth/sign-in.ts` |
| `signedInUserFixture()`, `signedOutUserFixture()` or `testDataFixture()`: their options, or the user they hand over | `src/fixtures/user-fixtures.ts`, `src/fixtures/test-data-fixture.ts` |
| `SignInChecks`: the fields a consumer passes (`signedIn`, `signedInAs`, `appSignInError`) | `src/auth/sign-in.ts` |
| The environment variables sign-in reads: `TEST_KEYCLOAK_URL`, `TEST_CERTIFICATE_FOLDER`, `TEST_CERTIFICATE_PASSPHRASE` | `src/auth/certificate.ts`, `src/config/define-playwright-config.ts` |
| What the package exports, such as `test`, `expect` or the sign-in functions | `src/index.ts` |
| The way the consumer repos write their user fixtures | `playwright-super-catalog/fixtures.ts`, `playwright-super-portal/fixtures.ts` |

A change inside a function that consumers don't see, such as a better error message, doesn't need it.

## Steps

1. Make the change in `src/`, then run `npm run typecheck` and `npm run lint`.
2. Update both consumers' `fixtures.ts` to match, and run their scenarios. They're the working reference.
3. Make the same change in `USER_FIXTURES_EXAMPLE.md`: the code blocks, the "What the package gives you" table, the
   `.env` lines and the "What to change" table.
4. Check that the example's code compiles, as below.
5. Release the package as usual (see the README's "Releasing a version"), in the same commit as the example.

## Checking that the example compiles

The example's `fixtures.ts` imports a `NavbarPage` and an `AppSignInErrorPage`. Super Catalog has both, so the check
runs inside `playwright-super-catalog`, against the package it has installed. Install the new release there first.

1. In `playwright-super-catalog`, make a scratch folder: `example-check/`, with `support/` and `pages/` inside it.
2. Copy the example's `support/accounts.ts` code block into `example-check/support/accounts.ts`, and its
   `fixtures.ts` code block into `example-check/fixtures.ts`.
3. Point the two page objects at Super Catalog's own, with one line each:
   - `example-check/pages/navbar.page.ts`: `export { NavbarPage } from '../../pages/navbar.page';`
   - `example-check/pages/app-sign-in-error.page.ts`:
     `export { AppSignInErrorPage } from '../../pages/app-sign-in-error.page';`
4. Run `npx tsc --noEmit -p .` and `npx eslint example-check`. Both must finish with no errors.
5. Delete `example-check/`. It must never be committed.

## If the example and a consumer disagree

`playwright-super-catalog/fixtures.ts` is right: it compiles and runs on every test run. Fix the example to match.
