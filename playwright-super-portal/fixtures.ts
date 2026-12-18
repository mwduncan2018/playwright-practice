import { type FixturesOf, testWithUsers } from '@super-apps/test-package';

import { SideAccountTagMissingError } from './support/errors/side-account-tag-missing.error';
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

interface PortalScenarioContext {
  requestNumber: string;
  testAnnouncement: TestAnnouncement;
}

type PortalFixtures = {
  scenarioContext: PortalScenarioContext;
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
    homePage: HomePage,
    newRequestPage: NewRequestPage,
    equipmentWizard: (page) => new RequestWizard(page, 'Request equipment'),
    softwareWizard: (page) => new RequestWizard(page, 'Request software'),
    accessWizard: (page) => new RequestWizard(page, 'Request access'),
    requestWizard: (page) => new RequestWizard(page, /^Request (equipment|software|access)$/),
    myRequestsPage: MyRequestsPage,
    requestPage: RequestPage,
    cancelRequestDialog: (page) => new ConfirmDialog(page, 'Cancel request', {
      confirm: 'Cancel request',
      dismiss: 'Keep request',
    }),
    approvalsPage: ApprovalsPage,
    approveDialog: (page) => new DecisionDialog(page, 'Approve'),
    rejectDialog: (page) => new DecisionDialog(page, 'Reject'),
    allRequestsPage: AllRequestsPage,
    columnsDialog: ColumnsDialog,
    announcementsPage: AnnouncementsPage,
    announcementWizard: AnnouncementWizard,
    announcementPage: AnnouncementPage,
    deleteAnnouncementDialog: (page) => new ConfirmDialog(page, 'Delete announcement'),
    settingsPage: SettingsPage,
    accessDeniedPage: AccessDeniedPage,
  },
  visibleWhenSignedIn: (user) => user.navbarPage.userMenuButton,
}).extend<PortalFixtures>({
  standardSideUser: async ({ standardSideUser }, use, testInfo) => {
    if (!testInfo.tags.includes('@side-account')) {
      throw new SideAccountTagMissingError();
    }
    await use(standardSideUser);
  },

  scenarioContext: async ({}, use) => {
    await use({} as PortalScenarioContext);
  },
});

declare module '@super-apps/test-package' {
  interface ConsumerFixtures extends FixturesOf<typeof test> {}
}
