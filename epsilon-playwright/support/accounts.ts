export type Role = 'admin' | 'standard';

export interface Account {
  readonly role: Role;
  readonly username: string;
  readonly name: string;
}

export const ACCOUNTS = {
  admin: { role: 'admin', username: 'admin1', name: 'Admin One' },
  standard: { role: 'standard', username: 'standard1', name: 'Standard One' },
  'standard-side': { role: 'standard', username: 'standard2', name: 'Standard Two' },
} as const satisfies Record<string, Account>;

export type AccountName = keyof typeof ACCOUNTS;

export function account(accountName: AccountName): Account {
  return ACCOUNTS[accountName];
}
