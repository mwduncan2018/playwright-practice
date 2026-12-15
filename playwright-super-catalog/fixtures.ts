import { createBdd, type Download, expect, type Page, testWithUsers } from '@super-apps/test-package';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { account } from './support/accounts';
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

interface CatalogScenarioContext {
  csvDownload: Download;
  testCategory: TestCategory;
}

type CatalogFixtures = {
  testProduct: TestProduct;
  scenarioContext: CatalogScenarioContext;
};

export const test = testWithUsers({
  users: {
    standardUser: account('standard'),
    adminUser: account('admin'),
    standardSideUser: account('standard-side'),
  },
  createPageObjects: createCatalogPages,
  checkSignedIn: async (user) => {
    await expect(user.navbarPage.userMenuButton, `Signed in as ${user.account.name}.`).toContainText(user.account.name);
  },
}).extend<CatalogFixtures>({
  standardSideUser: async ({ standardSideUser }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    await use(standardSideUser);
  },

  testProduct: async ({}, use) => {
    await use(newTestProduct());
  },

  scenarioContext: async ({}, use) => {
    await use({} as CatalogScenarioContext);
  },
});

export const { Given, When, Then } = createBdd(test);
