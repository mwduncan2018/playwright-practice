import type { Browser, Fixtures, Locator, Page } from '@playwright/test';

import { certificate, newCertificateContext } from '../auth/certificate';
import { expect, test } from './fixtures';

type PageObjectClass<PageObject> = new (page: Page) => PageObject;
type PageObjectFunction<PageObject> = (page: Page) => PageObject;
type PageObjectList<PageObjects> = { [Name in keyof PageObjects]: PageObjectClass<PageObjects[Name]> | PageObjectFunction<PageObjects[Name]> };

export type User<PageObjects> = PageObjects & { page: Page };

export interface UsersOptions<UserName extends string, PageObjects> {
  users: Record<UserName, string>;
  pageObjects: PageObjectList<PageObjects>;
  visibleWhenSignedIn: (user: User<PageObjects>) => Locator;
}

// A class is created with new; an arrow function, which has no prototype, is called.
function createPageObjects<PageObjects>(pageObjects: PageObjectList<PageObjects>, page: Page): PageObjects {
  const created: Partial<PageObjects> = {};
  for (const name in pageObjects) {
    const pageObject = pageObjects[name];
    created[name] = pageObject.prototype
      ? new (pageObject as PageObjectClass<PageObjects[typeof name]>)(page)
      : (pageObject as PageObjectFunction<PageObjects[typeof name]>)(page);
  }
  return created as PageObjects;
}

export function testWithUsers<UserName extends string, PageObjects>(options: UsersOptions<UserName, PageObjects>) {
  const userFixtures: Record<string, unknown> = {};
  for (const [userName, certificateFile] of Object.entries<string>(options.users)) {
    userFixtures[userName] = [async ({ browser }: { browser: Browser }, use: (user: User<PageObjects>) => Promise<void>) => {
      const browserContext = await newCertificateContext(browser, certificate(certificateFile));
      const page = await browserContext.newPage();
      const user = { ...createPageObjects(options.pageObjects, page), page };
      await page.goto('/');
      await expect(options.visibleWhenSignedIn(user), `${userName} is signed in.`).toBeVisible({ timeout: 60_000 });
      await use(user);
      await browserContext.close();
    }, { timeout: 90_000 }];
  }
  return test.extend<Record<UserName, User<PageObjects>>>(userFixtures as Fixtures<Record<UserName, User<PageObjects>>>);
}
