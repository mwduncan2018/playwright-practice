import type { Locator, Page } from '@playwright/test';

import { BasePage } from '../../../shared/base.page';

export class SignedOutPage extends BasePage {
  readonly heading: Locator;
  readonly signInAgainLink: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { level: 1 });
    this.signInAgainLink = page.getByRole('link', { name: 'Sign in again' });
  }
}
