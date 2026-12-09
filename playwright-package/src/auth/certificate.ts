import path from 'node:path';

export interface Certificate {
  username: string;
  pfxPath: string;
  passphrase: string;
}

export function certificate(username: string): Certificate {
  return {
    username,
    pfxPath: path.join(process.env.TEST_CERTIFICATE_FOLDER!, `${username}.pfx`),
    passphrase: process.env.TEST_CERTIFICATE_PASSPHRASE!,
  };
}

export function keycloakOrigin(): string {
  return new URL(process.env.TEST_KEYCLOAK_URL!).origin;
}
