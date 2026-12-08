import type { Locator, Page } from '@playwright/test';

import { BasePage } from '@super-apps/test-package';

export class HomePage extends BasePage {
  readonly heading: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.getByRole('heading', { name: 'Home', level: 1 });
  }
}
