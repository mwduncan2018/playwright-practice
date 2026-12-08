import type { Page } from '@playwright/test';

export type CreateAppPages<AppPages> = (page: Page) => AppPages;
