import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class OAuth2ProxyPage extends BasePage {
  public readonly errorHeading: Locator;
  public readonly errorDetailsText: Locator;

  public constructor(page: Page) {
    super(page);
    this.errorHeading = page.locator('.error-box h1');
    this.errorDetailsText = page.locator('#more-info .content').first();
  }
}
