import { Accounts } from '../support/accounts';
import { expect, Then, When } from '../fixtures';

When('the signed-out user opens Super Catalog', async ({ signedOutUser }) => {
  await signedOutUser.page.goto('/');
});

Then('the signed-out user sees that the Dashboard opens and says "Welcome, <name>." with the user\'s name', async ({ signedOutUser }) => {
  const standardAccount = Accounts.account('standard');
  await expect(signedOutUser.dashboardPage.welcomeText, 'The Dashboard opens and says "Welcome, <name>." with the user\'s name.').toHaveText(`Welcome, ${standardAccount.name}.`);
});

Then("the signed-out user sees that the user's name is shown at the top right", async ({ signedOutUser }) => {
  const standardAccount = Accounts.account('standard');
  await expect(signedOutUser.navbarPage.userMenuButton, "The user's name is shown at the top right.").toContainText(standardAccount.name);
});

When('the signed-out user opens the user menu and selects Sign out', async ({ signedOutUser }) => {
  await signedOutUser.navbarPage.userMenuButton.click();
  await signedOutUser.navbarPage.signOutButton.click();
});

Then('the signed-out user sees that the page says "You\'re signed out"', async ({ signedOutUser }) => {
  await expect(signedOutUser.signedOutPage.heading, 'The page says "You\'re signed out".').toHaveText("You're signed out");
});

When('the signed-out user selects Sign in again', async ({ signedOutUser }) => {
  await signedOutUser.signedOutPage.signInAgainLink.click();
});
