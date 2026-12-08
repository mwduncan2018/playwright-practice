import type { Account } from './account';
import type { PagesEveryUserHas } from './pages-every-user-has';

export type SignedInUser<AppPages> = AppPages & PagesEveryUserHas & { readonly account: Account };
