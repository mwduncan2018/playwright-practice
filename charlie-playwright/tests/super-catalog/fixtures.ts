import type { Download, Page } from '@playwright/test';
import { certificate, type SignedInUser, signedInUserFixture, type SignedOutUser, signedOutUserFixture, test as base, testDataFixture } from '@super-apps/test-package';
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

function signedInAs(accountName: AccountName) {
  const userAccount = account(accountName);
  return signedInUserFixture({
    account: userAccount,
    certificate: certificate(userAccount.username),
    createPages: createCatalogPages,
    signedIn: (pages) => pages.navbarPage.userMenuButton,
    signedInAs: userAccount.name,
    appSignInError: (pages) => pages.appSignInErrorPage.errorMessageText,
  });
}

interface CatalogScenarioContext {
  csvDownload: Download;
  testCategory: TestCategory;
}

type CatalogFixtures = {
  standardUser: SignedInUser<CatalogPages, Account>;
  adminUser: SignedInUser<CatalogPages, Account>;
  standardSideUser: SignedInUser<CatalogPages, Account>;
  signedOutUser: SignedOutUser<CatalogPages>;
  testProduct: TestProduct;
  scenarioContext: CatalogScenarioContext;
};

export const test = base.extend<CatalogFixtures>({
  standardUser: signedInAs('standard'),

  adminUser: signedInAs('admin'),

  standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    await signedInAs('standard-side')({ browser, baseURL }, use);
  },

  signedOutUser: signedOutUserFixture({ certificate: certificate(account('standard').username), createPages: createCatalogPages }),

  testProduct: testDataFixture(newTestProduct),

  scenarioContext: async ({}, use) => {
    await use({} as CatalogScenarioContext);
  },
});

export const { Given, When, Then } = createBdd(test);

export { expect } from '@super-apps/test-package';
