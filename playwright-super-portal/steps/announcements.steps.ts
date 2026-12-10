import { deleteAnnouncementTitled, scheduleAnnouncement } from '../support/portal-api';
import { expect } from '@super-apps/test-package';
import { After, Given, Then, When } from '../fixtures';
import { newTestAnnouncement } from '../test-data';

After({ tags: '@SP-009' }, async ({ adminUser, scenarioContext }) => {
  if (scenarioContext.testAnnouncement) {
    await deleteAnnouncementTitled(adminUser.page.request, scenarioContext.testAnnouncement.title);
  }
});

When("the admin user moves on from a new announcement's first step without entering anything", async ({ adminUser }) => {
  await adminUser.navbarPage.announcementsLink.click();
  await adminUser.announcementsPage.newAnnouncementButton.click();
  await adminUser.announcementWizard.nextButton.click();
});

Then('the admin user is told to enter a title and the message', async ({ adminUser }) => {
  await expect(adminUser.announcementWizard.titleInput, 'The admin user is told to enter a title and the message.').toHaveAccessibleErrorMessage('Enter a title.');
  await expect(adminUser.announcementWizard.messageTextarea, 'The admin user is told to enter a title and the message.').toHaveAccessibleErrorMessage('Enter the message.');
});

Given('a new announcement for standard users, scheduled for a later date', async ({ scenarioContext }) => {
  scenarioContext.testAnnouncement = newTestAnnouncement();
});

When('the admin user fills in the announcement up to its review', async ({ adminUser, scenarioContext }) => {
  await adminUser.navbarPage.announcementsLink.click();
  await adminUser.announcementsPage.newAnnouncementButton.click();
  await adminUser.announcementWizard.titleInput.fill(scenarioContext.testAnnouncement.title);
  await adminUser.announcementWizard.messageTextarea.fill(scenarioContext.testAnnouncement.message);
  await adminUser.announcementWizard.nextButton.click();
  await adminUser.announcementWizard.standardUsersOnlyAudienceRadio.check();
  await adminUser.announcementWizard.nextButton.click();
  await adminUser.announcementWizard.scheduleForLaterDateRadio.check();
  await adminUser.announcementWizard.publishOnInput.fill(scenarioContext.testAnnouncement.publishDate);
  await adminUser.announcementWizard.pinnedCheckbox.check();
  await adminUser.announcementWizard.nextButton.click();
});

Then('the admin user sees "Standard users only" and the date at 09:00 UTC on the review', async ({ adminUser, scenarioContext }) => {
  await expect(adminUser.announcementWizard.audienceReviewRegion, 'The admin user sees "Standard users only" and the date at 09:00 UTC on the review.').toContainText('Standard users only');
  await expect(adminUser.announcementWizard.publishingReviewRegion, 'The admin user sees "Standard users only" and the date at 09:00 UTC on the review.').toContainText(`${scenarioContext.testAnnouncement.publishDate} at 09:00 UTC`);
});

When('the admin user schedules the announcement', async ({ adminUser, scenarioContext }) => {
  await adminUser.navbarPage.announcementsLink.click();
  await adminUser.announcementsPage.newAnnouncementButton.click();
  await adminUser.announcementWizard.titleInput.fill(scenarioContext.testAnnouncement.title);
  await adminUser.announcementWizard.messageTextarea.fill(scenarioContext.testAnnouncement.message);
  await adminUser.announcementWizard.nextButton.click();
  await adminUser.announcementWizard.standardUsersOnlyAudienceRadio.check();
  await adminUser.announcementWizard.nextButton.click();
  await adminUser.announcementWizard.scheduleForLaterDateRadio.check();
  await adminUser.announcementWizard.publishOnInput.fill(scenarioContext.testAnnouncement.publishDate);
  await adminUser.announcementWizard.pinnedCheckbox.check();
  await adminUser.announcementWizard.nextButton.click();
  await adminUser.announcementWizard.scheduleButton.click();
});

Then('the admin user sees the announcement marked as scheduled, for standard users only', async ({ adminUser }) => {
  await adminUser.announcementWizard.viewAnnouncementButton.click();
  await expect(adminUser.announcementPage.bylineText, 'The admin user sees the announcement marked as scheduled, for standard users only.').toContainText('Scheduled for');
  await expect(adminUser.announcementPage.audienceBadge, 'The admin user sees the announcement marked as scheduled, for standard users only.').toHaveText('Standard users only');
});

Given('the admin user has scheduled an announcement for standard users for a later date', async ({ adminUser, scenarioContext }) => {
  scenarioContext.testAnnouncement = newTestAnnouncement();
  await scheduleAnnouncement(adminUser.page.request, scenarioContext.testAnnouncement);
});

When('the standard user opens the announcements', async ({ standardUser }) => {
  await standardUser.navbarPage.announcementsLink.click();
});

Then("the standard user doesn't see the announcement listed", async ({ standardUser, scenarioContext }) => {
  await expect(standardUser.announcementsPage.summaryText, "The standard user doesn't see the announcement listed.").toBeVisible();
  await expect(standardUser.announcementsPage.announcementLink(scenarioContext.testAnnouncement.title), "The standard user doesn't see the announcement listed.").toHaveCount(0);
});

When('the admin user deletes the announcement', async ({ adminUser, scenarioContext }) => {
  await adminUser.navbarPage.announcementsLink.click();
  await adminUser.announcementsPage.announcementLink(scenarioContext.testAnnouncement.title).click();
  await adminUser.announcementPage.deleteButton.click();
  await adminUser.deleteAnnouncementDialog.confirmButton.click();
});

Then('the admin user is told the announcement was deleted', async ({ adminUser }) => {
  await expect(adminUser.alertsPage.announcementDeletedAlert, 'The admin user is told the announcement was deleted.').toBeVisible();
});
