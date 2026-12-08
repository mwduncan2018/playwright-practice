import type { Page } from '@playwright/test';
import { createBdd, test as base } from 'playwright-bdd';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
import { newUserContext, openSignedOut, signIn, type SignedInUser, type SignedOutUser } from './support/user-sign-in';
import { AccessDeniedPage } from './pages/access-denied.page';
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
  };
}

type PortalPages = ReturnType<typeof createPortalPages>;

interface PortalScenarioContext {
  requestNumber: string;
  testAnnouncement: TestAnnouncement;
}

type PortalFixtures = {
  standardUser: SignedInUser<PortalPages>;
  adminUser: SignedInUser<PortalPages>;
  standardSideUser: SignedInUser<PortalPages>;
  signedOutUser: SignedOutUser<PortalPages>;
  scenarioContext: PortalScenarioContext;
};

export const test = base.extend<PortalFixtures>({
  standardUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const standardUser = await signIn(browserContext, 'standard', createPortalPages, baseURL);
    await use(standardUser);
    await browserContext.close();
  },

  adminUser: async ({ browser, baseURL }, use) => {
    const browserContext = await newUserContext(browser, 'admin');
    const adminUser = await signIn(browserContext, 'admin', createPortalPages, baseURL);
    await use(adminUser);
    await browserContext.close();
  },

  standardSideUser: async ({ browser, baseURL }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    const browserContext = await newUserContext(browser, 'standard-side');
    const standardSideUser = await signIn(browserContext, 'standard-side', createPortalPages, baseURL);
    await use(standardSideUser);
    await browserContext.close();
  },

  signedOutUser: async ({ browser }, use) => {
    const browserContext = await newUserContext(browser, 'standard');
    const signedOutUser = await openSignedOut(browserContext, createPortalPages);
    await use(signedOutUser);
    await browserContext.close();
  },

  scenarioContext: async ({}, use) => {
    await use({} as PortalScenarioContext);
  },
});

export const { Given, When, Then } = createBdd(test);

export { expect } from '@playwright/test';
