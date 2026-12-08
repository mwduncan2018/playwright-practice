import { type Download, expect, type Page } from '@playwright/test';
import { createBdd, test as base } from 'playwright-bdd';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { TestPlan } from './support/test-plan';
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

const testPlan = new TestPlan('Super Catalog Manual Test Plan', '1.3');

export const test = base.extend<{
  standardUser: SignedInUser<CatalogPages>;
  adminUser: SignedInUser<CatalogPages>;
  standardSideUser: SignedInUser<CatalogPages>;
  signedOutUser: SignedOutUser<CatalogPages>;
  testProduct: TestProduct;
  testCategory: TestCategory;
  scenarioContext: CatalogScenarioContext;
  testPlanAnnotation: void;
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

  testPlanAnnotation: [
    async ({}, use, testInfo) => {
      const caseTag = testInfo.tags.find((tag) => /^@SC-\d{3}$/.test(tag));
      if (caseTag) testInfo.annotations.push(testPlan.annotation(caseTag.slice(1)));
      await use();
    },
    { auto: true },
  ],
});

export const { Given, When, Then } = createBdd(test);

export { expect };
