import type { PagesEveryUserHas } from './pages-every-user-has';

export type SignedOutUser<AppPages> = AppPages & PagesEveryUserHas;
