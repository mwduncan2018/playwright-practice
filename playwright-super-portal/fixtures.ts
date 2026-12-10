import type { Page } from '@playwright/test';
import { certificate, type SignedInUser, signedInUserFixture, type SignedOutUser, signedOutUserFixture, test as base, testDataFixture } from '@super-apps/test-package';
import { createBdd } from 'playwright-bdd';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { type Account, account, type AccountName } from './support/accounts';
import { AccessDeniedPage } from './pages/access-denied.page';
import { AppSignInErrorPage } from './pages/app-sign-in-error.page';
import { AlertsPage } from './pages/alerts.page';
import { AllRequestsPage } from './pages/all-requests.page';
import { AnnouncementPage } from './pages/announcement.page';
import { AnnouncementWizard } from './pages/announcement.wizard';
import { AnnouncementsPage } from './pages/announcements.page';
import { ApprovalsPage } from './pages/approvals.page';
import { ColumnsDialog } from './pages/columns.dialog';
import { ConfirmDialog } from './pages/confirm.dialog';
import { DecisionDialog } from './pages/decision.dialog';
import { HomePage } from './pages/home.page';
import { MyRequestsPage } from './pages/my-requests.page';
import { NavbarPage } from './pages/navbar.page';
import { NewRequestPage } from './pages/new-request.page';
import { RequestPage } from './pages/request.page';
import { RequestWizard } from './pages/request.wizard';
import { SettingsPage } from './pages/settings.page';
import type { TestAnnouncement } from './test-data';

function createPortalPages(page: Page) {
  return {
    navbarPage: new NavbarPage(page),
    alertsPage: new AlertsPage(page),
    homePage: new HomePage(page),
    newRequestPage: new NewRequestPage(page),
    equipmentWizard: new RequestWizard(page, 'Request equipment'),
    softwareWizard: new RequestWizard(page, 'Request software'),
    accessWizard: new RequestWizard(page, 'Request access'),
    requestWizard: new RequestWizard(page, /^Request (equipment|software|access)$/),
    myRequestsPage: new MyRequestsPage(page),
    requestPage: new RequestPage(page),
    cancelRequestDialog: new ConfirmDialog(page, 'Cancel request', {
      confirm: 'Cancel request',
      dismiss: 'Keep request',
    }),
    approvalsPage: new ApprovalsPage(page),
    approveDialog: new DecisionDialog(page, 'Approve'),
    rejectDialog: new DecisionDialog(page, 'Reject'),
    allRequestsPage: new AllRequestsPage(page),
    columnsDialog: new ColumnsDialog(page),
    announcementsPage: new AnnouncementsPage(page),
    announcementWizard: new AnnouncementWizard(page),
    announcementPage: new AnnouncementPage(page),
    deleteAnnouncementDialog: new ConfirmDialog(page, 'Delete announcement'),
    settingsPage: new SettingsPage(page),
    accessDeniedPage: new AccessDeniedPage(page),
    appSignInErrorPage: new AppSignInErrorPage(page),
  };
}

type PortalPages = ReturnType<typeof createPortalPages>;

function signedInAs(accountName: AccountName) {
  const userAccount = account(accountName);
  return signedInUserFixture({
    account: userAccount,
    certificate: certificate(userAccount.username),
    createPages: createPortalPages,
    signedIn: (pages) => pages.navbarPage.userMenuButton,
    signedInAs: userAccount.name,
    appSignInError: (pages) => pages.appSignInErrorPage.errorMessageText,
  });
}

interface PortalScenarioContext {
  requestNumber: string;
  testAnnouncement: TestAnnouncement;
}

type PortalFixtures = {
  standardUser: SignedInUser<PortalPages, Account>;
  adminUser: SignedInUser<PortalPages, Account>;
  standardSideUser: SignedInUser<PortalPages, Account>;
  signedOutUser: SignedOutUser<PortalPages>;
  scenarioContext: PortalScenarioContext;
};

export const test = base.extend<PortalFixtures>({
  standardUser: signedInAs('standard'),

  adminUser: signedInAs('admin'),

  standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    await signedInAs('standard-side')({ browser, baseURL }, use);
  },

  signedOutUser: signedOutUserFixture({ certificate: certificate(account('standard').username), createPages: createPortalPages }),

  scenarioContext: async ({}, use) => {
    await use({} as PortalScenarioContext);
  },
});

export const { Given, When, Then, After } = createBdd(test);

export { expect } from '@super-apps/test-package';
