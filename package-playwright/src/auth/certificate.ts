import path from 'node:path';

import { requiredVariable } from '../environment';

export interface Certificate {
  username: string;
  pfxPath: string;
  passphrase: string;
}

export function certificate(username: string): Certificate {
  const certificateFolder = path.resolve(process.cwd(), requiredVariable('TEST_CERTIFICATE_FOLDER'));
  return {
    username,
    pfxPath: path.join(certificateFolder, `${username}.pfx`),
    passphrase: requiredVariable('TEST_CERTIFICATE_PASSPHRASE'),
  };
}

export function keycloakOrigin(): string {
  return new URL(requiredVariable('TEST_KEYCLOAK_URL')).origin;
}
