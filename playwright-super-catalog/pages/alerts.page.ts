import { BasePage, type Locator, type Page } from '@super-apps/test-package';

export class AlertsPage extends BasePage {
  readonly alertMessages: Locator;
  readonly newestAlertMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.alertMessages = page.getByRole('alert');
    this.newestAlertMessage = this.alertMessages.last();
  }
}
