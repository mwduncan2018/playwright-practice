import type { Locator, Page } from '@playwright/test';

import { BasePage } from './base.page';

/**
 * Keycloak's error page. Keycloak signs users in from their client certificate, with no password
 * form, so a test only sees Keycloak when it refuses a certificate. Give the browser context the
 * user's certificate with the clientCertificates option, and set ignoreHTTPSErrors while Keycloak's
 * own certificate comes from a test CA.
 */
export class KeycloakPage extends BasePage {
  readonly heading: Locator;
  /** The reason Keycloak gives for refusing the sign-in. */
  readonly errorMessage: Locator;

  constructor(page: Page) {
    super(page);
    this.heading = page.locator('#kc-page-title');
    this.errorMessage = page.locator('#kc-error-message .instruction');
  }

  /**
   * Returns the error message's text, once it's on the page. It doesn't wait for the text to change,
   * so to check the message, use `await expect(keycloak.errorMessage).toHaveText(...)` instead: it
   * keeps checking until the text matches.
   */
  async getErrorMessage(): Promise<string> {
    return (await this.errorMessage.innerText()).trim();
  }
}
