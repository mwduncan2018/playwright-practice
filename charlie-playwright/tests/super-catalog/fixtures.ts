import type { Download, Page } from '@playwright/test';
import { createBdd, test as base } from 'playwright-bdd';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { newUserContext, openSignedOut, signIn, type SignedInUser, type SignedOutUser } from './support/user-sign-in';
import { AccessDeniedPage } from './pages/access-denied.page';
import { ActivityLogPage } from './pages/activity-log.page';
import { AlertsPage } from './pages/alerts.page';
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
    signedOutPage: new SignedOutPage(page),
  };
}

type CatalogPages = ReturnType<typeof createCatalogPages>;

interface CatalogScenarioContext {
  csvDownload: Download;
  testCategory: TestCategory;
}

type CatalogFixtures = {
  standardUser: SignedInUser<CatalogPages>;
  adminUser: SignedInUser<CatalogPages>;
  standardSideUser: SignedInUser<CatalogPages>;
  signedOutUser: SignedOutUser<CatalogPages>;
  testProduct: TestProduct;
  scenarioContext: CatalogScenarioContext;
};

export const test = base.extend<CatalogFixtures>({
  standardUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const standardUser = await signIn(browserContext, 'standard', createCatalogPages, baseURL);
    await use(standardUser);
    await browserContext.close();
  },

  adminUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'admin');
    const adminUser = await signIn(browserContext, 'admin', createCatalogPages, baseURL);
    await use(adminUser);
    await browserContext.close();
  },

  standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    const browserContext = await newUserContext(browser, 'standard-side');
    const standardSideUser = await signIn(browserContext, 'standard-side', createCatalogPages, baseURL);
    await use(standardSideUser);
    await browserContext.close();
  },

  signedOutUser: async ({ browser }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const signedOutUser = await openSignedOut(browserContext, createCatalogPages);
    await use(signedOutUser);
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

export { expect } from '@playwright/test';
