import type { Page } from '@playwright/test';

import type { KeycloakPage } from '../../pages/keycloak.page';

export interface PagesEveryUserHas {
  readonly page: Page;
  readonly keycloakPage: KeycloakPage;
}
