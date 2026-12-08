import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { KeycloakPage } from '../pages/keycloak.page';
import { OAuth2ProxyPage } from '../pages/oauth2-proxy.page';
import { type Certificate, keycloakOrigin } from './certificate';
import { CertificateLoadError } from './errors/certificate-load.error';
import { SignInError } from './errors/sign-in.error';

export interface SignInChecks {
  signedIn: Locator;
  signedInAs?: string;
  appSignInError?: Locator;
}

export async function newCertificateContext(browser: Browser, certificate: Certificate): Promise<BrowserContext> {
  try {
    return await browser.newContext({ clientCertificates: [{ origin: keycloakOrigin(), pfxPath: certificate.pfxPath, passphrase: certificate.passphrase }] });
  } catch (error) {
    throw new CertificateLoadError(certificate, error);
  }
}

export async function signInWithCertificate(page: Page, certificate: Certificate, checks: SignInChecks, baseURL: string | undefined): Promise<void> {
  const keycloakPage = new KeycloakPage(page);
  const oauth2ProxyPage = new OAuth2ProxyPage(page);

  let signedInOrRefused = checks.signedIn.or(keycloakPage.errorMessageText).or(oauth2ProxyPage.errorHeading);
  if (checks.appSignInError) signedInOrRefused = signedInOrRefused.or(checks.appSignInError);
  try {
    await page.goto('/', { timeout: 15_000 });
    await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
  } catch (error) {
    throw SignInError.noAnswer(baseURL, certificate.username, certificate.pfxPath, error);
  }

  const refusal = await signInRefusal(keycloakPage, oauth2ProxyPage, checks.appSignInError, certificate.pfxPath);
  if (refusal) throw SignInError.refused(baseURL, certificate.username, refusal);

  if (checks.signedInAs) {
    await expect(checks.signedIn, `Signed in as ${checks.signedInAs} (${certificate.username}).`).toContainText(checks.signedInAs);
  }
}

async function signInRefusal(keycloakPage: KeycloakPage, oauth2ProxyPage: OAuth2ProxyPage, appSignInError: Locator | undefined, certificatePath: string): Promise<string | undefined> {
  if (await keycloakPage.errorMessageText.isVisible()) {
    const keycloakErrorMessage = (await keycloakPage.errorMessageText.innerText().catch(() => '')).trim();
    const keycloakRefusal = keycloakErrorMessage ? `Keycloak says "${keycloakErrorMessage}"` : 'Keycloak refused sign-in';
    return `${keycloakRefusal}. Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`;
  }
  if (appSignInError && (await appSignInError.isVisible())) {
    const appErrorMessage = (await appSignInError.innerText().catch(() => '')).trim();
    return `the app says "${appErrorMessage}"`;
  }
  if (await oauth2ProxyPage.errorHeading.isVisible()) {
    const proxyErrorTitle = await oauth2ProxyPage.getTabTitle();
    const proxyErrorDetails = (await oauth2ProxyPage.errorDetailsText.textContent({ timeout: 1_000 }).catch(() => ''))
      ?.replace(/\s+/g, ' ')
      .trim();
    const proxyErrorReason = proxyErrorDetails ? ` and says "${proxyErrorDetails}"` : '';
    return `oauth2-proxy shows "${proxyErrorTitle}"${proxyErrorReason}. Check oauth2-proxy's log.`;
  }
  return undefined;
}
