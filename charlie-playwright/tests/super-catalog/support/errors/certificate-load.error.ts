import type { AccountName } from '../types/account-name';

export class CertificateLoadError extends Error {
  public constructor(accountName: AccountName, username: string, certificatePath: string, cause: unknown) {
    const reason: string = cause instanceof Error ? cause.message : String(cause);
    super(
      `Couldn't load the certificate for ${accountName} (${username}) from ${certificatePath}: ${reason}. ` +
        'Check TEST_CERTIFICATE_FOLDER and TEST_CERTIFICATE_PASSPHRASE.',
      { cause },
    );
    this.name = 'CertificateLoadError';
  }
}
