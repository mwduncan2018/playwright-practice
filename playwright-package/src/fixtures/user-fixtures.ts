import type { Browser, Locator, Page } from '@playwright/test';

import type { Certificate } from '../auth/certificate';
import { newCertificateContext, signInWithCertificate } from '../auth/sign-in';

export type SignedInUser<Pages, Account> = Pages & { page: Page; account: Account };

export interface SignedInUserOptions<Pages, Account> {
  account: Account;
  certificate: Certificate;
  createPages: (page: Page) => Pages;
  signedIn: (pages: Pages) => Locator;
  signedInAs?: string;
  appSignInError?: (pages: Pages) => Locator;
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
