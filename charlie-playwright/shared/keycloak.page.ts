import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

export class KeycloakPage extends BasePage {
  readonly errorMessageText: Locator;

  constructor(page: Page) {
    super(page);
    this.errorMessageText = page.locator('#kc-error-message .instruction:not(#traceId)');
  }
}
