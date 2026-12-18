import { type FixturesOf, testWithUsers } from 'our-test-package';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { AccessDeniedPage } from './pages/access-denied.page';
import { ActivityLogPage } from './pages/activity-log.page';
import { AlertsPage } from './pages/alerts.page';
import { CategoriesPage } from './pages/categories.page';
import { DashboardPage } from './pages/dashboard.page';
import { DeleteCategoryDialog } from './pages/delete-category.dialog';
import { DeleteProductDialog } from './pages/delete-product.dialog';
import { EditCategoryDialog } from './pages/edit-category.dialog';
import { NavbarPage } from './pages/navbar.page';
import { NewCategoryDialog } from './pages/new-category.dialog';
import { ProductFormPage } from './pages/product-form.page';
import { ProductPage } from './pages/product.page';
import { ProductsPage } from './pages/products.page';
import { SignedOutPage } from './pages/signed-out.page';
import { newTestProduct, type TestProduct } from './test-data';

type SuperCatalogFixtures = {
  testProduct: TestProduct;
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
    deleteProductDialog: DeleteProductDialog,
    categoriesPage: CategoriesPage,
    newCategoryDialog: NewCategoryDialog,
    editCategoryDialog: EditCategoryDialog,
    deleteCategoryDialog: DeleteCategoryDialog,
    activityLogPage: ActivityLogPage,
    accessDeniedPage: AccessDeniedPage,
    signedOutPage: SignedOutPage,
  },
  visibleWhenSignedIn: (user) => user.navbarPage.userMenuButton,
}).extend<SuperCatalogFixtures>({
  standardSideUser: async ({ standardSideUser }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    await use(standardSideUser);
  },

  testProduct: async ({}, use) => {
    await use(newTestProduct());
  },
});

declare module 'our-test-package' {
  interface ConsumerFixtures extends FixturesOf<typeof test> {}
}
