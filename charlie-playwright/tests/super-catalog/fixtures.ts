import { type Download, expect, type Page } from '@playwright/test';
import { createBdd, test as base } from 'playwright-bdd';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import type { SignedInUser } from './support/types/signed-in-user';
import type { SignedOutUser } from './support/types/signed-out-user';
import { UserSignIn } from './support/user-sign-in';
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
import { newTestCategory, newTestProduct, type TestCategory, type TestProduct } from './test-data';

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
}

export const test = base.extend<{
  standardUser: SignedInUser<CatalogPages>;
  adminUser: SignedInUser<CatalogPages>;
  standardSideUser: SignedInUser<CatalogPages>;
  signedOutUser: SignedOutUser<CatalogPages>;
  testProduct: TestProduct;
  testCategory: TestCategory;
  scenarioContext: CatalogScenarioContext;
}>({
  standardUser: async ({ browser, baseURL }, use) => {
    await UserSignIn.openAs(browser, baseURL, createCatalogPages, 'standard', true, UserSignIn.signedIn<CatalogPages>('standard'), use);
  },

  adminUser: async ({ browser, baseURL }, use) => {
    await UserSignIn.openAs(browser, baseURL, createCatalogPages, 'admin', true, UserSignIn.signedIn<CatalogPages>('admin'), use);
  },

  standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    await UserSignIn.openAs(browser, baseURL, createCatalogPages, 'standard-side', true, UserSignIn.signedIn<CatalogPages>('standard-side'), use);
  },

  signedOutUser: async ({ browser, baseURL }, use) => {
    await UserSignIn.openAs(browser, baseURL, createCatalogPages, 'standard', false, UserSignIn.signedOut<CatalogPages>(), use);
  },

  testProduct: async ({}, use) => {
    await use(newTestProduct());
  },

  testCategory: async ({}, use) => {
    await use(newTestCategory());
  },

  scenarioContext: async ({}, use) => {
    await use({} as CatalogScenarioContext);
  },
});

export const { Given, When, Then } = createBdd(test);

export { expect };
