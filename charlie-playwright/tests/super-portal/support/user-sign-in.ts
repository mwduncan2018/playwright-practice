import { type Browser, type BrowserContext, expect, type Locator, type Page } from '@playwright/test';

import { Accounts } from './accounts';
import type { Account } from './types/account';
import type { AccountName } from './types/account-name';
import { AppSignInErrorPage } from '../pages/app-sign-in-error.page';
import { CertificateLoadError } from './errors/certificate-load.error';
import { SignInError } from './errors/sign-in.error';
import { KeycloakPage } from '../pages/keycloak.page';
import { OAuth2ProxyPage } from '../pages/oauth2-proxy.page';
import type { AppPagesWithUserMenu } from './types/app-pages-with-user-menu';
import type { CreateAppPages } from './types/create-app-pages';
import type { CreateUser } from './types/create-user';
import type { PagesEveryUserHas } from './types/pages-every-user-has';
import type { SignedInUser } from './types/signed-in-user';
import type { SignedOutUser } from './types/signed-out-user';
import type { UseUser } from './types/use-user';

export class UserSignIn {
  private constructor() {}

  public static async openAs<AppPages extends AppPagesWithUserMenu, User>(
    browser: Browser,
    baseURL: string | undefined,
    createAppPages: CreateAppPages<AppPages>,
    accountName: AccountName,
    startSignedIn: boolean,
    createUser: CreateUser<AppPages, User>,
    use: UseUser<User>,
  ): Promise<void> {
    const userAccount: Account = Accounts.account(accountName);
    const certificatePath: string = Accounts.certificateFile(userAccount.username);
    let browserContext: BrowserContext;
    try {
      browserContext = await browser.newContext({
        clientCertificates: Accounts.clientCertificates(accountName),
      });
    } catch (error: unknown) {
      throw new CertificateLoadError(accountName, userAccount.username, certificatePath, error);
    }

    const page: Page = await browserContext.newPage();
    const keycloakPage: KeycloakPage = new KeycloakPage(page);
    const appSignInErrorPage: AppSignInErrorPage = new AppSignInErrorPage(page);
    const oauth2ProxyPage: OAuth2ProxyPage = new OAuth2ProxyPage(page);
    const appPages: AppPages = createAppPages(page);

    if (startSignedIn) {
      const signedInOrRefused: Locator = appPages.navbarPage.userMenuButton
        .or(keycloakPage.errorMessageText)
        .or(appSignInErrorPage.errorMessageText)
        .or(oauth2ProxyPage.errorHeading);
      try {
        await page.goto('/', { timeout: 15_000 });
        await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
      } catch (error: unknown) {
        throw SignInError.noAnswer(baseURL, userAccount.username, certificatePath, error);
      }

      const refusal: string | undefined = await UserSignIn.signInRefusal(keycloakPage, appSignInErrorPage, oauth2ProxyPage, certificatePath);
      if (refusal) {
        throw SignInError.refused(baseURL, userAccount.username, refusal);
      }

      await expect(appPages.navbarPage.userMenuButton, `Signed in as ${userAccount.name} (${userAccount.username}).`).toContainText(userAccount.name);
    }

    await use(createUser(appPages, { page, keycloakPage }));
    await browserContext.close();
  }

  public static signedIn<AppPages>(accountName: AccountName): CreateUser<AppPages, SignedInUser<AppPages>> {
    return (appPages: AppPages, pagesEveryUserHas: PagesEveryUserHas): SignedInUser<AppPages> => ({
      ...appPages,
      ...pagesEveryUserHas,
      account: Accounts.account(accountName),
    });
  }

  public static signedOut<AppPages>(): CreateUser<AppPages, SignedOutUser<AppPages>> {
    return (appPages: AppPages, pagesEveryUserHas: PagesEveryUserHas): SignedOutUser<AppPages> => ({
      ...appPages,
      ...pagesEveryUserHas,
    });
  }

  private static async signInRefusal(
    keycloakPage: KeycloakPage,
    appSignInErrorPage: AppSignInErrorPage,
    oauth2ProxyPage: OAuth2ProxyPage,
    certificatePath: string,
  ): Promise<string | undefined> {
    if (await keycloakPage.errorMessageText.isVisible()) {
      const keycloakErrorMessage: string = (await keycloakPage.errorMessageText.innerText().catch((): string => '')).trim();
      const keycloakRefusal: string = keycloakErrorMessage ? `Keycloak says "${keycloakErrorMessage}"` : 'Keycloak refused sign-in';
      return `${keycloakRefusal}. Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`;
    }
    if (await appSignInErrorPage.errorMessageText.isVisible()) {
      const appErrorMessage: string = (await appSignInErrorPage.errorMessageText.innerText().catch((): string => '')).trim();
      return `the app says "${appErrorMessage}"`;
    }
    if (await oauth2ProxyPage.errorHeading.isVisible()) {
      const proxyErrorTitle: string = await oauth2ProxyPage.getTabTitle();
      const proxyErrorDetails: string | undefined = (await oauth2ProxyPage.errorDetailsText.textContent({ timeout: 1_000 }).catch((): string => ''))
        ?.replace(/\s+/g, ' ')
        .trim();
      const proxyErrorReason: string = proxyErrorDetails ? ` and says "${proxyErrorDetails}"` : '';
      return `oauth2-proxy shows "${proxyErrorTitle}"${proxyErrorReason}. Check oauth2-proxy's log.`;
    }
    return undefined;
  }
}
