import type { Role } from './role';

export interface Account {
  readonly role: Role;
  readonly username: string;
  readonly name: string;
}
