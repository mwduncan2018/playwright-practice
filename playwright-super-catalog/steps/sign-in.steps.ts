import { accounts } from '../support/accounts';
import { expect } from '@super-apps/test-package';
import { Given, Then, When } from '../fixtures';

When('the standard user signs out', async ({ standardUser }) => {
  await standardUser.navbarPage.userMenuButton.click();
  await standardUser.navbarPage.signOutButton.click();
});

Then("the standard user is told they're signed out", async ({ standardUser }) => {
  await expect(standardUser.signedOutPage.heading, "The standard user is told they're signed out.").toHaveText("You're signed out");
});

Given('the standard user has signed out', async ({ standardUser }) => {
  await standardUser.navbarPage.userMenuButton.click();
  await standardUser.navbarPage.signOutButton.click();
  await expect(standardUser.signedOutPage.heading).toBeVisible();
});

When('the standard user signs in again', async ({ standardUser }) => {
  await standardUser.signedOutPage.signInAgainLink.click();
});

Then('the standard user is welcomed by name on the Dashboard', async ({ standardUser }) => {
  await expect(standardUser.dashboardPage.welcomeText, 'The standard user is welcomed by name on the Dashboard.').toHaveText(`Welcome, ${accounts.standardUser.name}.`);
});
