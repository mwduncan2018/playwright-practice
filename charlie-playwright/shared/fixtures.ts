import { type Browser, type BrowserContext, type Locator, type Page, expect } from '@playwright/test';
import { test as base } from 'playwright-bdd';

import { type Account, account, type AccountName, certificateFile, clientCertificates } from './accounts';
import { AppSignInErrorPage } from './app-sign-in-error.page';
import { KeycloakPage } from './keycloak.page';
import { OAuth2ProxyPage } from './oauth2-proxy.page';

interface UserBasics {
  page: Page;
  keycloakPage: KeycloakPage;
}

interface AppPagesWithUserMenu {
  navbarPage: { userMenuButton: Locator };
}

export type SignedInUser<AppPages> = AppPages & UserBasics & { account: Account };

export type SignedOutUser<AppPages> = AppPages & UserBasics;

export interface Users<AppPages> {
  standardUser: SignedInUser<AppPages>;
  adminUser: SignedInUser<AppPages>;
  standardSideUser: SignedInUser<AppPages>;
  signedOutUser: SignedOutUser<AppPages>;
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

export function testWithUsers<AppPages extends AppPagesWithUserMenu>(createAppPages: (page: Page) => AppPages) {
  async function openAs<User>(
    browser: Browser,
    baseURL: string | undefined,
    accountName: AccountName,
    startSignedIn: boolean,
    createUser: (appPages: AppPages, userBasics: UserBasics) => User,
    use: (user: User) => Promise<void>,
  ): Promise<void> {
    const userAccount = account(accountName);
    const certificatePath = certificateFile(userAccount.username);
    let browserContext: BrowserContext;
    try {
      browserContext = await browser.newContext({
        clientCertificates: clientCertificates(accountName),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Couldn't load the certificate for ${accountName} (${userAccount.username}) from ` +
          `${certificatePath}: ${reason}. ` +
          'Check TEST_CERTIFICATE_FOLDER and TEST_CERTIFICATE_PASSPHRASE.',
        { cause: error },
      );
    }

    const page = await browserContext.newPage();
    const keycloakPage = new KeycloakPage(page);
    const appSignInErrorPage = new AppSignInErrorPage(page);
    const oauth2ProxyPage = new OAuth2ProxyPage(page);
    const appPages = createAppPages(page);

    if (startSignedIn) {
      const signedInOrRefused = appPages.navbarPage.userMenuButton
        .or(keycloakPage.errorMessageText)
        .or(appSignInErrorPage.errorMessageText)
        .or(oauth2ProxyPage.errorHeading);
      try {
        await page.goto('/', { timeout: 15_000 });
        await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
      } catch (error) {
        throw new Error(
          `Couldn't sign in to ${baseURL} as ${userAccount.username}: is the app and Keycloak running? ` +
            `Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`,
          { cause: error },
        );
      }

      const refusal = await signInRefusal(keycloakPage, appSignInErrorPage, oauth2ProxyPage, certificatePath);
      if (refusal) throw new Error(`Couldn't sign in to ${baseURL} as ${userAccount.username}: ${refusal}`);

      await expect(
        appPages.navbarPage.userMenuButton,
        `Signed in as ${userAccount.name} (${userAccount.username}).`,
      ).toContainText(userAccount.name);
    }

    await use(createUser(appPages, { page, keycloakPage }));
    await browserContext.close();
  }

  function signedIn(accountName: AccountName) {
    return (appPages: AppPages, userBasics: UserBasics): SignedInUser<AppPages> => ({
      ...appPages,
      ...userBasics,
      account: account(accountName),
    });
  }

  return base.extend<Users<AppPages>>({
    standardUser: async ({ browser, baseURL }, use) => {
      await openAs(browser, baseURL, 'standard', true, signedIn('standard'), use);
    },

    adminUser: async ({ browser, baseURL }, use) => {
      await openAs(browser, baseURL, 'admin', true, signedIn('admin'), use);
    },

    standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
      if (!testInfo.tags.includes('@side-account')) {
        throw new Error(
          "standardSideUser is on a side account, for a test that changes the user's own data. Tag the " +
            'test @side-account, which runs it one test at a time, apart from the tests on shared accounts.',
        );
      }
      await openAs(browser, baseURL, 'standard-side', true, signedIn('standard-side'), use);
    },

    signedOutUser: async ({ browser, baseURL }, use) => {
      await openAs(
        browser,
        baseURL,
        'standard',
        false,
        (appPages, userBasics): SignedOutUser<AppPages> => ({ ...appPages, ...userBasics }),
        use,
      );
    },
  });
}

export { expect };
