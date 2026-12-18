import { type Download, type FixturesOf, testWithUsers } from '@super-apps/test-package';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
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
    standardUser: 'Test User T001.p12',
    adminUser: 'Test Admin T001.p12',
    standardSideUser: 'Test User T002.p12',
  },
  pageObjects: {
    navbarPage: NavbarPage,
    alertsPage: AlertsPage,
    dashboardPage: DashboardPage,
    productsPage: ProductsPage,
    productFormPage: ProductFormPage,
    productPage: ProductPage,
    deleteProductDialog: (page) => new ConfirmDialog(page, 'Delete product'),
    categoriesPage: CategoriesPage,
    newCategoryDialog: (page) => new CategoryDialog(page, 'New category'),
    editCategoryDialog: (page) => new CategoryDialog(page, /^Edit /),
    deleteCategoryDialog: (page) => new ConfirmDialog(page, 'Delete category'),
    activityLogPage: ActivityLogPage,
    accessDeniedPage: AccessDeniedPage,
    signedOutPage: SignedOutPage,
  },
  visibleWhenSignedIn: (user) => user.navbarPage.userMenuButton,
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

declare module '@super-apps/test-package' {
  interface ConsumerFixtures extends FixturesOf<typeof test> {}
}
