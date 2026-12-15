import type { Browser, Fixtures, Page } from '@playwright/test';

import { certificate, newCertificateContext } from '../auth/certificate';
import { test } from './fixtures';

export type User<PageObjects, Account> = PageObjects & { page: Page; account: Account };

export interface UsersOptions<UserName extends string, PageObjects, Account extends { certificateFile: string }> {
  users: Record<UserName, Account>;
  createPageObjects: (page: Page) => PageObjects;
  checkSignedIn: (user: User<PageObjects, Account>) => Promise<void>;
}

export function testWithUsers<UserName extends string, PageObjects, Account extends { certificateFile: string }>(options: UsersOptions<UserName, PageObjects, Account>) {
  const userFixtures: Record<string, unknown> = {};
  for (const [userName, account] of Object.entries<Account>(options.users)) {
    userFixtures[userName] = [async ({ browser }: { browser: Browser }, use: (user: User<PageObjects, Account>) => Promise<void>) => {
      const browserContext = await newCertificateContext(browser, certificate(account.certificateFile));
      const page = await browserContext.newPage();
      const user = { ...options.createPageObjects(page), page, account };
      await page.goto('/');
      await options.checkSignedIn(user);
      await use(user);
      await browserContext.close();
    }, { timeout: 90_000 }];
  }
  return test.extend<Record<UserName, User<PageObjects, Account>>>(userFixtures as Fixtures<Record<UserName, User<PageObjects, Account>>>);
}
