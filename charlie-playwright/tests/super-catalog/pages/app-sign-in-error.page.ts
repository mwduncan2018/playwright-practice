import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class AppSignInErrorPage extends BasePage {
  public readonly errorAlert: Locator;
  public readonly errorMessageText: Locator;

  public constructor(page: Page) {
    super(page);
    this.errorAlert = page.getByRole('alert').filter({ hasText: "couldn't sign you in" });
    this.errorMessageText = this.errorAlert.getByRole('paragraph');
  }
}
