import { account } from '../../shared/accounts';
import { expect, plan, test } from './fixtures';

test('SC-001 Sign in and sign out', { tag: '@smoke', annotation: plan('SC-001') }, async ({ signedOutUser }) => {
  const standardAccount = account('standard');

  await test.step('1. Open Super Catalog.', async () => {
    await signedOutUser.page.goto('/');
    await expect(signedOutUser.dashboardPage.welcomeText, 'The Dashboard opens and says "Welcome, <name>." with the user\'s name.').toHaveText(`Welcome, ${standardAccount.name}.`);
    await expect(signedOutUser.navbarPage.userMenuButton, "The user's name is shown at the top right.").toContainText(standardAccount.name);
  });

  await test.step('2. Open the user menu and select Sign out.', async () => {
    await signedOutUser.navbarPage.userMenuButton.click();
    await signedOutUser.navbarPage.signOutButton.click();
    await expect(signedOutUser.signedOutPage.heading, 'The page says "You\'re signed out".').toHaveText("You're signed out");
  });

  await test.step('3. Select Sign in again.', async () => {
    await signedOutUser.signedOutPage.signInAgainLink.click();
    await expect(signedOutUser.dashboardPage.welcomeText, 'The Dashboard opens and says "Welcome, <name>." with the user\'s name.').toHaveText(`Welcome, ${standardAccount.name}.`);
  });
});
