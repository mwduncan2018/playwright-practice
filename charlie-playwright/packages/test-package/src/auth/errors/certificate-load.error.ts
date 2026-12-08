import type { Certificate } from '../certificate';

export class CertificateLoadError extends Error {
  constructor(certificate: Certificate, cause: unknown) {
    const reason = cause instanceof Error ? cause.message : String(cause);
    super(`Couldn't load the certificate for ${certificate.username} from ${certificate.pfxPath}: ${reason}. Check TEST_CERTIFICATE_FOLDER and TEST_CERTIFICATE_PASSPHRASE.`, { cause });
    this.name = 'CertificateLoadError';
  }
}
