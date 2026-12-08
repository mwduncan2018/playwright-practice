import type { Browser, Locator, Page } from '@playwright/test';

import type { Certificate } from '../auth/certificate';
import { newCertificateContext, signInWithCertificate } from '../auth/sign-in';

export type SignedInUser<Pages, Account> = Pages & { page: Page; account: Account };

export type SignedOutUser<Pages> = Pages & { page: Page };

export interface SignedInUserOptions<Pages, Account> {
  account: Account;
  certificate: Certificate;
  createPages: (page: Page) => Pages;
  signedIn: (pages: Pages) => Locator;
  signedInAs?: string;
  appSignInError?: (pages: Pages) => Locator;
}

export interface SignedOutUserOptions<Pages> {
  certificate: Certificate;
  createPages: (page: Page) => Pages;
}

export function signedInUserFixture<Pages, Account>(options: SignedInUserOptions<Pages, Account>) {
  return async ({ browser, baseURL }: { browser: Browser; baseURL: string | undefined }, use: (user: SignedInUser<Pages, Account>) => Promise<void>) => {
    const browserContext = await newCertificateContext(browser, options.certificate);
    const page = await browserContext.newPage();
    const pages = options.createPages(page);
    await signInWithCertificate(
      page,
      options.certificate,
      { signedIn: options.signedIn(pages), signedInAs: options.signedInAs, appSignInError: options.appSignInError?.(pages) },
      baseURL,
    );
    await use({ ...pages, page, account: options.account });
    await browserContext.close();
  };
}

export function signedOutUserFixture<Pages>(options: SignedOutUserOptions<Pages>) {
  return async ({ browser }: { browser: Browser }, use: (user: SignedOutUser<Pages>) => Promise<void>) => {
    const browserContext = await newCertificateContext(browser, options.certificate);
    const page = await browserContext.newPage();
    await use({ ...options.createPages(page), page });
    await browserContext.close();
  };
}
