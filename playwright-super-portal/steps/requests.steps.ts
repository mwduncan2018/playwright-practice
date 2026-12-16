import { submitRequest } from '../support/portal-api';
import { accounts } from '../support/accounts';
import { expect } from '@super-apps/test-package';
import { Given, Then, When } from '../fixtures';
import { KEYBOARD_REQUEST } from '../test-data';

const commentText = 'Any full-size keyboard is fine.';

Given('the standard user has an equipment request awaiting approval', async ({ standardUser, scenarioContext }) => {
  scenarioContext.requestNumber = await submitRequest(standardUser.page.request, KEYBOARD_REQUEST);
});

When('the standard user comments on the request', async ({ standardUser, scenarioContext }) => {
  await standardUser.navbarPage.myRequestsLink.click();
  await standardUser.myRequestsPage.searchInput.fill(scenarioContext.requestNumber);
  await standardUser.myRequestsPage.requestNumberLink(scenarioContext.requestNumber).click();
  await standardUser.requestPage.commentTextarea.fill(commentText);
  await standardUser.requestPage.postCommentButton.click();
});

Then('the standard user is told the comment was posted', async ({ standardUser }) => {
  await expect(standardUser.alertsPage.commentPostedAlert, 'The standard user is told the comment was posted.').toBeVisible();
});

Then("the standard user sees the comment in the request's history", async ({ standardUser }) => {
  await expect(standardUser.requestPage.historyList, "The standard user sees the comment in the request's history.").toContainText(commentText);
});

When('the standard user changes their mind about cancelling the request', async ({ standardUser, scenarioContext }) => {
  await standardUser.navbarPage.myRequestsLink.click();
  await standardUser.myRequestsPage.searchInput.fill(scenarioContext.requestNumber);
  await standardUser.myRequestsPage.requestNumberLink(scenarioContext.requestNumber).click();
  await standardUser.requestPage.cancelRequestButton.click();
  await standardUser.cancelRequestDialog.dismissButton.click();
});

Then('the standard user still sees the request as Submitted', async ({ standardUser }) => {
  await expect(standardUser.cancelRequestDialog.dialog, 'The standard user still sees the request as Submitted.').toBeHidden();
  await expect(standardUser.requestPage.statusValue, 'The standard user still sees the request as Submitted.').toHaveText('Submitted');
});

When('the standard user cancels the request', async ({ standardUser, scenarioContext }) => {
  await standardUser.navbarPage.myRequestsLink.click();
  await standardUser.myRequestsPage.searchInput.fill(scenarioContext.requestNumber);
  await standardUser.myRequestsPage.requestNumberLink(scenarioContext.requestNumber).click();
  await standardUser.requestPage.cancelRequestButton.click();
  await standardUser.cancelRequestDialog.confirmButton.click();
});

Then('the standard user is told the request was cancelled', async ({ standardUser, scenarioContext }) => {
  await expect(standardUser.alertsPage.newestAlertMessage, 'The standard user is told the request was cancelled.').toContainText(`Cancelled ${scenarioContext.requestNumber}.`);
});

Then('the standard user sees the request as Cancelled, by them', async ({ standardUser }) => {
  await expect(standardUser.requestPage.statusValue, 'The standard user sees the request as Cancelled, by them.').toHaveText('Cancelled');
  await expect(standardUser.requestPage.decisionAlert, 'The standard user sees the request as Cancelled, by them.').toContainText(`Cancelled by ${accounts.standardUser.name}`);
});

Then("the standard user isn't offered a way to cancel it again", async ({ standardUser }) => {
  await expect(standardUser.requestPage.statusValue, "The standard user isn't offered a way to cancel it again.").toHaveText('Cancelled');
  await expect(standardUser.requestPage.cancelRequestButton, "The standard user isn't offered a way to cancel it again.").toHaveCount(0);
});
