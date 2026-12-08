import { account } from '../support/accounts';
import { expect, Given, Then, When } from '../fixtures';

When('the signed-out user opens Super Catalog', async ({ signedOutUser }) => {
  await signedOutUser.page.goto('/');
});

Then('the signed-out user is welcomed by name on the Dashboard', async ({ signedOutUser }) => {
  await expect(signedOutUser.dashboardPage.welcomeText, 'The signed-out user is welcomed by name on the Dashboard.').toHaveText(`Welcome, ${account('standard').name}.`);
});

Then('the signed-out user sees their name in the menu', async ({ signedOutUser }) => {
  await expect(signedOutUser.navbarPage.userMenuButton, 'The signed-out user sees their name in the menu.').toContainText(account('standard').name);
});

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
  await expect(standardUser.dashboardPage.welcomeText, 'The standard user is welcomed by name on the Dashboard.').toHaveText(`Welcome, ${standardUser.account.name}.`);
});
