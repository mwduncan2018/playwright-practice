import { type Browser, type BrowserContext, type Locator, type Page, expect } from '@playwright/test';
import { test as base } from 'playwright-bdd';

import { type Account, account, type AccountName, certificateFile, clientCertificates } from './accounts';
import { KeycloakPage } from './keycloak.page';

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
    let browserContext: BrowserContext;
    try {
      browserContext = await browser.newContext({
        clientCertificates: clientCertificates(accountName),
      });
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error);
      throw new Error(
        `Couldn't load the certificate for ${accountName} (${userAccount.username}) from ` +
          `${certificateFile(userAccount.username)}: ${reason}. ` +
          'Check TEST_CERTIFICATE_FOLDER and TEST_CERTIFICATE_PASSPHRASE.',
        { cause: error },
      );
    }

    const page = await browserContext.newPage();
    const keycloakPage = new KeycloakPage(page);
    const appPages = createAppPages(page);

    if (startSignedIn) {
      const signedInOrRefused = appPages.navbarPage.userMenuButton.or(keycloakPage.errorMessageText);
      try {
        await page.goto('/', { timeout: 15_000 });
        await signedInOrRefused.waitFor({ state: 'visible', timeout: 15_000 });
      } catch (error) {
        throw new Error(
          `Couldn't sign in to ${baseURL} as ${userAccount.username}: is the app and Keycloak running? ` +
            `Check the certificate ${certificateFile(userAccount.username)} and TEST_CERTIFICATE_PASSPHRASE.`,
          { cause: error },
        );
      }

      if (await keycloakPage.errorMessageText.isVisible()) {
        const keycloakErrorMessage = (await keycloakPage.errorMessageText.innerText().catch(() => '')).trim();
        throw new Error(
          `Couldn't sign in to ${baseURL} as ${userAccount.username}` +
            (keycloakErrorMessage ? `: Keycloak says "${keycloakErrorMessage}"` : ': Keycloak refused sign-in') +
            `. Check the certificate ${certificateFile(userAccount.username)} and TEST_CERTIFICATE_PASSPHRASE.`,
        );
      }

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
