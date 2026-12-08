import path from 'node:path';

import type { BrowserContextOptions } from '@playwright/test';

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

export function certificateFile(username: string): string {
  const certificateFolder = path.resolve(__dirname, '..', '..', '..', requiredVariable('TEST_CERTIFICATE_FOLDER'));
  return path.join(certificateFolder, `${username}.pfx`);
}

export function clientCertificates(accountName: AccountName): NonNullable<BrowserContextOptions['clientCertificates']> {
  return [
    {
      origin: new URL(requiredVariable('TEST_KEYCLOAK_URL')).origin,
      pfxPath: certificateFile(account(accountName).username),
      passphrase: requiredVariable('TEST_CERTIFICATE_PASSPHRASE'),
    },
  ];
}

function requiredVariable(variableName: string): string {
  const value = process.env[variableName];
  if (!value) {
    throw new Error(
      `${variableName} isn't set, so the tests can't sign in with a certificate. ` +
        'Set it in charlie-playwright/.env locally, or as a CI variable.',
    );
  }
  return value;
}
