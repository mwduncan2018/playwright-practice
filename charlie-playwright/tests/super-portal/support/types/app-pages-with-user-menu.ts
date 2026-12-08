import type { Locator } from '@playwright/test';

export interface AppPagesWithUserMenu {
  readonly navbarPage: { readonly userMenuButton: Locator };
}
