export type Role = 'admin' | 'standard';

export interface Account {
  readonly role: Role;
  readonly username: string;
  readonly name: string;
  readonly certificateFile: string;
}

const ACCOUNTS = {
  admin: { role: 'admin', username: 'admin1', name: 'Admin One', certificateFile: 'Test Admin T001.p12' },
  standard: { role: 'standard', username: 'standard1', name: 'Standard One', certificateFile: 'Test User T001.p12' },
  'standard-side': { role: 'standard', username: 'standard2', name: 'Standard Two', certificateFile: 'Test User T002.p12' },
} as const satisfies Record<string, Account>;

export type AccountName = keyof typeof ACCOUNTS;

export function account(accountName: AccountName): Account {
  return ACCOUNTS[accountName];
}
