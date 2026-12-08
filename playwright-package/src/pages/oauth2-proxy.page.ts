import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class OAuth2ProxyPage extends BasePage {
  readonly errorHeading: Locator;
  readonly errorDetailsText: Locator;

  constructor(page: Page) {
    super(page);
    this.errorHeading = page.locator('.error-box h1');
    this.errorDetailsText = page.locator('#more-info .content').first();
  }
}
