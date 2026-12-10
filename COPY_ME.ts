// Work's user fixtures: copy each part into its own file in the consumer repo.
// Replace before use:
// - <our-package>: your package's name.
// - NavbarPage, ./pages/navbar.page and userMenuButton: your page object that shows who's signed in,
//   and the locator with the user's name.
// - createAppPages: add every page object your steps use.
// - username and name for each account: name must be exactly the text the app shows for that user.

// ==================== fixtures.ts ====================

import { type BrowserContext, certificate, createBdd, expect, newCertificateContext, type Page, test as base } from '<our-package>';

import { type Account, account, type AccountName } from './support/accounts';
import { NavbarPage } from './pages/navbar.page';

function createAppPages(page: Page) {
  return {
    navbarPage: new NavbarPage(page),
  };
}

type AppPages = ReturnType<typeof createAppPages>;

interface AppUser extends AppPages {
  page: Page;
  account: Account;
}

async function signIn(browserContext: BrowserContext, accountName: AccountName): Promise<AppUser> {
  const userAccount = account(accountName);
  const page = await browserContext.newPage();
  const appPages = createAppPages(page);
  await page.goto('/');
  await expect(appPages.navbarPage.userMenuButton, `Signed in as ${userAccount.name}.`).toContainText(userAccount.name);
  return { ...appPages, page, account: userAccount };
}

type AppFixtures = {
  standardUser: AppUser;
  adminUser: AppUser;
  setaUser: AppUser;
};

export const test = base.extend<AppFixtures>({
  standardUser: async ({ browser }, use) => {
    const browserContext = await newCertificateContext(browser, certificate(account('standard').certificateFile));
    const standardUser = await signIn(browserContext, 'standard');
    await use(standardUser);
    await browserContext.close();
  },

  adminUser: async ({ browser }, use) => {
    const browserContext = await newCertificateContext(browser, certificate(account('admin').certificateFile));
    const adminUser = await signIn(browserContext, 'admin');
    await use(adminUser);
    await browserContext.close();
  },

  setaUser: async ({ browser }, use) => {
    const browserContext = await newCertificateContext(browser, certificate(account('seta').certificateFile));
    const setaUser = await signIn(browserContext, 'seta');
    await use(setaUser);
    await browserContext.close();
  },
});

export const { Given, When, Then } = createBdd(test);

// ==================== support/accounts.ts ====================

export type Role = 'admin' | 'standard' | 'seta';

export interface Account {
  readonly role: Role;
  readonly username: string;
  readonly name: string;
  readonly certificateFile: string;
}

const ACCOUNTS = {
  admin: { role: 'admin', username: '<username>', name: '<the name the app shows>', certificateFile: 'Test Admin T002.p12' },
  standard: { role: 'standard', username: '<username>', name: '<the name the app shows>', certificateFile: 'Test User T02.p12' },
  seta: { role: 'seta', username: '<username>', name: '<the name the app shows>', certificateFile: 'Test Seta T02.p12' },
} as const satisfies Record<string, Account>;

export type AccountName = keyof typeof ACCOUNTS;

export function account(accountName: AccountName): Account {
  return ACCOUNTS[accountName];
}
