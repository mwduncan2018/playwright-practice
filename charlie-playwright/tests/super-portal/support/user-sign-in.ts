import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { AppSignInErrorPage } from '../pages/app-sign-in-error.page';
import { KeycloakPage } from '../pages/keycloak.page';
import { OAuth2ProxyPage } from '../pages/oauth2-proxy.page';
import { type Account, account, type AccountName, certificateFile, clientCertificates } from './accounts';
import { CertificateLoadError } from './errors/certificate-load.error';
import { SignInError } from './errors/sign-in.error';

interface PagesEveryUserHas {
  page: Page;
  keycloakPage: KeycloakPage;
}

interface AppPagesWithUserMenu {
  navbarPage: { userMenuButton: Locator };
}

export type SignedInUser<AppPages> = AppPages & PagesEveryUserHas & { account: Account };

export type SignedOutUser<AppPages> = AppPages & PagesEveryUserHas;

export async function newUserContext(browser: Browser, accountName: AccountName): Promise<BrowserContext> {
  const { username } = account(accountName);
  const certificatePath = certificateFile(username);
  try {
    return await browser.newContext({ clientCertificates: clientCertificates(accountName) });
  } catch (error) {
    throw new CertificateLoadError(accountName, username, certificatePath, error);
  }
}

export async function signIn<AppPages extends AppPagesWithUserMenu>(
  browserContext: BrowserContext,
  accountName: AccountName,
  createAppPages: (page: Page) => AppPages,
  baseURL: string | undefined,
): Promise<SignedInUser<AppPages>> {
  const userAccount = account(accountName);
  const certificatePath = certificateFile(userAccount.username);
  const page = await browserContext.newPage();
  const keycloakPage = new KeycloakPage(page);
  const appSignInErrorPage = new AppSignInErrorPage(page);
  const oauth2ProxyPage = new OAuth2ProxyPage(page);
  const appPages = createAppPages(page);

  const signedInOrRefused = appPages.navbarPage.userMenuButton
    .or(keycloakPage.errorMessageText)
    .or(appSignInErrorPage.errorMessageText)
    .or(oauth2ProxyPage.errorHeading);
  try {
    await page.goto('/', { timeout: 15_000 });
    await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
  } catch (error) {
    throw SignInError.noAnswer(baseURL, userAccount.username, certificatePath, error);
  }

  const refusal = await signInRefusal(keycloakPage, appSignInErrorPage, oauth2ProxyPage, certificatePath);
  if (refusal) throw SignInError.refused(baseURL, userAccount.username, refusal);

  await expect(appPages.navbarPage.userMenuButton, `Signed in as ${userAccount.name} (${userAccount.username}).`).toContainText(userAccount.name);

  return { ...appPages, page, keycloakPage, account: userAccount };
}

export async function openSignedOut<AppPages>(browserContext: BrowserContext, createAppPages: (page: Page) => AppPages): Promise<SignedOutUser<AppPages>> {
  const page = await browserContext.newPage();
  return { ...createAppPages(page), page, keycloakPage: new KeycloakPage(page) };
}

async function signInRefusal(
  keycloakPage: KeycloakPage,
  appSignInErrorPage: AppSignInErrorPage,
  oauth2ProxyPage: OAuth2ProxyPage,
  certificatePath: string,
): Promise<string | undefined> {
  if (await keycloakPage.errorMessageText.isVisible()) {
    const keycloakErrorMessage = (await keycloakPage.errorMessageText.innerText().catch(() => '')).trim();
    const keycloakRefusal = keycloakErrorMessage ? `Keycloak says "${keycloakErrorMessage}"` : 'Keycloak refused sign-in';
    return `${keycloakRefusal}. Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`;
  }
  if (await appSignInErrorPage.errorMessageText.isVisible()) {
    const appErrorMessage = (await appSignInErrorPage.errorMessageText.innerText().catch(() => '')).trim();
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
