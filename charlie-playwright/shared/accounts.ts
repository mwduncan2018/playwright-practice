import path from 'node:path';

export type Role = 'admin' | 'standard';

export interface Account {
  role: Role;
  username: string;
  name: string;
}

export interface ClientCertificate {
  origin: string;
  pfxPath: string;
  passphrase: string;
}

export const ACCOUNTS = {
  admin: { role: 'admin', username: 'admin1', name: 'Admin One' },
  standard: { role: 'standard', username: 'standard1', name: 'Standard One' },
  'standard-side': { role: 'standard', username: 'standard2', name: 'Standard Two' },
} as const satisfies Record<string, Account>;

export type AccountName = keyof typeof ACCOUNTS;
export const ACCOUNT_NAMES = Object.keys(ACCOUNTS) as AccountName[];

export function account(accountName: AccountName): Account {
  return ACCOUNTS[accountName];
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

export function certificateFile(username: string): string {
  const certificateFolder = path.resolve(__dirname, '..', requiredVariable('TEST_CERTIFICATE_FOLDER'));
  return path.join(certificateFolder, `${username}.pfx`);
}

/** The account's client certificate, for a browser context's clientCertificates. */
export function clientCertificates(accountName: AccountName): ClientCertificate[] {
  return [
    {
      origin: new URL(requiredVariable('TEST_KEYCLOAK_URL')).origin,
      pfxPath: certificateFile(account(accountName).username),
      passphrase: requiredVariable('TEST_CERTIFICATE_PASSPHRASE'),
    },
  ];
}

export function sessionFile(accountName: AccountName): string {
  return path.join(__dirname, '..', 'playwright', '.auth', `${accountName}.json`);
}
