import type { PagesEveryUserHas } from './pages-every-user-has';

export type CreateUser<AppPages, User> = (appPages: AppPages, pagesEveryUserHas: PagesEveryUserHas) => User;
