import { test, type Page } from '@playwright/test';

export abstract class BasePage {
  protected readonly page: Page;

  protected constructor(page: Page) {
    this.page = page;
  }

  public getCurrentUrl(): string {
    return this.page.url();
  }

  public async getTabTitle(): Promise<string> {
    return this.page.title();
  }

  public async takeScreenshot(name: string): Promise<void> {
    const screenshot: Buffer = await this.page.screenshot({ fullPage: true });
    await test.info().attach(name, { body: screenshot, contentType: 'image/png' });
  }
}
