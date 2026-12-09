import type { Browser, BrowserContext, Download, Page } from '@playwright/test';
import { certificate, newCertificateContext, signInWithCertificate, test as base } from '@super-apps/test-package';
import { createBdd } from 'playwright-bdd';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { type Account, account, type AccountName } from './support/accounts';
import { AccessDeniedPage } from './pages/access-denied.page';
import { ActivityLogPage } from './pages/activity-log.page';
import { AlertsPage } from './pages/alerts.page';
import { AppSignInErrorPage } from './pages/app-sign-in-error.page';
import { CategoriesPage } from './pages/categories.page';
import { CategoryDialog } from './pages/category.dialog';
import { ConfirmDialog } from './pages/confirm.dialog';
import { DashboardPage } from './pages/dashboard.page';
import { NavbarPage } from './pages/navbar.page';
import { ProductFormPage } from './pages/product-form.page';
import { ProductPage } from './pages/product.page';
import { ProductsPage } from './pages/products.page';
import { SignedOutPage } from './pages/signed-out.page';
import { newTestProduct, type TestCategory, type TestProduct } from './test-data';

function createCatalogPages(page: Page) {
  return {
    navbarPage: new NavbarPage(page),
    alertsPage: new AlertsPage(page),
    dashboardPage: new DashboardPage(page),
    productsPage: new ProductsPage(page),
    productFormPage: new ProductFormPage(page),
    productPage: new ProductPage(page),
    deleteProductDialog: new ConfirmDialog(page, 'Delete product'),
    categoriesPage: new CategoriesPage(page),
    newCategoryDialog: new CategoryDialog(page, 'New category'),
    editCategoryDialog: new CategoryDialog(page, /^Edit /),
    deleteCategoryDialog: new ConfirmDialog(page, 'Delete category'),
    activityLogPage: new ActivityLogPage(page),
    accessDeniedPage: new AccessDeniedPage(page),
    appSignInErrorPage: new AppSignInErrorPage(page),
    signedOutPage: new SignedOutPage(page),
  };
}

type CatalogPages = ReturnType<typeof createCatalogPages>;

interface SignedOutCatalogUser extends CatalogPages {
  page: Page;
}

interface CatalogUser extends SignedOutCatalogUser {
  account: Account;
}

function newUserContext(browser: Browser, accountName: AccountName): Promise<BrowserContext> {
  return newCertificateContext(browser, certificate(account(accountName).username));
}

async function signIn(browserContext: BrowserContext, accountName: AccountName, baseURL: string | undefined): Promise<CatalogUser> {
  const userAccount = account(accountName);
  const page = await browserContext.newPage();
  const catalogPages = createCatalogPages(page);
  await signInWithCertificate(
    page,
    certificate(userAccount.username),
    {
      signedIn: catalogPages.navbarPage.userMenuButton,
      signedInAs: userAccount.name,
      appSignInError: catalogPages.appSignInErrorPage.errorMessageText,
    },
    baseURL,
  );
  return { ...catalogPages, page, account: userAccount };
}

interface CatalogScenarioContext {
  csvDownload: Download;
  testCategory: TestCategory;
}

type CatalogFixtures = {
  standardUser: CatalogUser;
  adminUser: CatalogUser;
  standardSideUser: CatalogUser;
  signedOutUser: SignedOutCatalogUser;
  testProduct: TestProduct;
  scenarioContext: CatalogScenarioContext;
};

export const test = base.extend<CatalogFixtures>({
  standardUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const standardUser = await signIn(browserContext, 'standard', baseURL);
    await use(standardUser);
    await browserContext.close();
  },

  adminUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'admin');
    const adminUser = await signIn(browserContext, 'admin', baseURL);
    await use(adminUser);
    await browserContext.close();
  },

  standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    const browserContext = await newUserContext(browser, 'standard-side');
    const standardSideUser = await signIn(browserContext, 'standard-side', baseURL);
    await use(standardSideUser);
    await browserContext.close();
  },

  signedOutUser: async ({ browser }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const page = await browserContext.newPage();
    await use({ ...createCatalogPages(page), page });
    await browserContext.close();
  },

  testProduct: async ({}, use) => {
    await use(newTestProduct());
  },

  scenarioContext: async ({}, use) => {
    await use({} as CatalogScenarioContext);
  },
});

export const { Given, When, Then } = createBdd(test);

export { expect } from '@super-apps/test-package';
