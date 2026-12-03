/**
 * The setup project: runs before the tests and signs in every account once with its client
 * certificate, saving each session for the tests to start from. See ACCOUNTS in accounts.ts.
 */
import { test as setup } from '@playwright/test';

import { account, ACCOUNT_NAMES, certificateFile, clientCertificates, sessionFile } from './accounts';
import { KeycloakPage } from './keycloak.page';

for (const accountName of ACCOUNT_NAMES) {
  setup(`sign in as ${accountName}`, async ({ browser, baseURL }) => {
    const { username } = account(accountName);
    const browserContext = await browser.newContext({ clientCertificates: clientCertificates(accountName) });
    const page = await browserContext.newPage();
    const keycloakPage = new KeycloakPage(page);
    await page.goto('/');

    // The app sends the browser to Keycloak, which signs in from the certificate and sends it back.
    // Wait to be back on the app, or for Keycloak to say why not, such as a certificate it doesn't trust.
    const appOrigin = new URL(baseURL!).origin;
    const signInOutcome = await Promise.race([
      page.waitForURL((url) => url.origin === appOrigin && !url.hash.includes('code='), { timeout: 15_000 }).then(() => 'signed in' as const),
      keycloakPage.errorMessageText.waitFor({ timeout: 15_000 }).then(() => 'refused' as const),
    ]).catch(() => 'no answer' as const);
    if (signInOutcome !== 'signed in') {
      const keycloakErrorMessage =
        signInOutcome === 'refused' ? await keycloakPage.errorMessageText.innerText().catch(() => null) : null;
      throw new Error(
        `Couldn't sign in to ${baseURL} as ${username}` +
          (keycloakErrorMessage ? `: Keycloak says "${keycloakErrorMessage.trim()}"` : ': is Keycloak running?') +
          `. Check the certificate ${certificateFile(username)} and TEST_CERTIFICATE_PASSPHRASE.`,
      );
    }

    await browserContext.storageState({ path: sessionFile(accountName) });
    await browserContext.close();
  });
}
