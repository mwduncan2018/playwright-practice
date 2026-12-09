import type { Browser, BrowserContext, Page } from '@playwright/test';
import { certificate, newCertificateContext, signInWithCertificate, test as base } from '@super-apps/test-package';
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

interface SignedOutPortalUser extends PortalPages {
  page: Page;
}

interface PortalUser extends SignedOutPortalUser {
  account: Account;
}

function newUserContext(browser: Browser, accountName: AccountName): Promise<BrowserContext> {
  return newCertificateContext(browser, certificate(account(accountName).username));
}

async function signIn(browserContext: BrowserContext, accountName: AccountName, baseURL: string | undefined): Promise<PortalUser> {
  const userAccount = account(accountName);
  const page = await browserContext.newPage();
  const portalPages = createPortalPages(page);
  await signInWithCertificate(
    page,
    certificate(userAccount.username),
    {
      signedIn: portalPages.navbarPage.userMenuButton,
      signedInAs: userAccount.name,
      appSignInError: portalPages.appSignInErrorPage.errorMessageText,
    },
    baseURL,
  );
  return { ...portalPages, page, account: userAccount };
}

interface PortalScenarioContext {
  requestNumber: string;
  testAnnouncement: TestAnnouncement;
}

type PortalFixtures = {
  standardUser: PortalUser;
  adminUser: PortalUser;
  standardSideUser: PortalUser;
  signedOutUser: SignedOutPortalUser;
  scenarioContext: PortalScenarioContext;
};

export const test = base.extend<PortalFixtures>({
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
    await use({ ...createPortalPages(page), page });
    await browserContext.close();
  },

  scenarioContext: async ({}, use) => {
    await use({} as PortalScenarioContext);
  },
});

export const { Given, When, Then, After } = createBdd(test);

export { expect } from '@super-apps/test-package';
