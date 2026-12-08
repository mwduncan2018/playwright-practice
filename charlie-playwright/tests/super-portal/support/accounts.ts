import path from 'node:path';

import type { BrowserContextOptions } from '@playwright/test';

import type { Account } from './types/account';
import type { AccountName } from './types/account-name';

export class Accounts {
  public static readonly ACCOUNTS = {
    admin: { role: 'admin', username: 'admin1', name: 'Admin One' },
    standard: { role: 'standard', username: 'standard1', name: 'Standard One' },
    'standard-side': { role: 'standard', username: 'standard2', name: 'Standard Two' },
  } as const satisfies Record<string, Account>;

  private constructor() {}

  public static account(accountName: AccountName): Account {
    return Accounts.ACCOUNTS[accountName];
  }

  public static certificateFile(username: string): string {
    const certificateFolder: string = path.resolve(__dirname, '..', '..', '..', Accounts.requiredVariable('TEST_CERTIFICATE_FOLDER'));
    return path.join(certificateFolder, `${username}.pfx`);
  }

  public static clientCertificates(accountName: AccountName): NonNullable<BrowserContextOptions['clientCertificates']> {
    return [
      {
        origin: new URL(Accounts.requiredVariable('TEST_KEYCLOAK_URL')).origin,
        pfxPath: Accounts.certificateFile(Accounts.account(accountName).username),
        passphrase: Accounts.requiredVariable('TEST_CERTIFICATE_PASSPHRASE'),
      },
    ];
  }

  private static requiredVariable(variableName: string): string {
    const value: string | undefined = process.env[variableName];
    if (!value) {
      throw new Error(
        `${variableName} isn't set, so the tests can't sign in with a certificate. ` +
          'Set it in charlie-playwright/.env locally, or as a CI variable.',
      );
    }
    return value;
  }
}
