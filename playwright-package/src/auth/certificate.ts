import path from 'node:path';

import type { Browser, BrowserContext } from '@playwright/test';

export interface Certificate {
  pfxPath: string;
  passphrase: string;
}

export function certificate(username: string): Certificate {
  return {
    pfxPath: path.join(process.env.TEST_CERTIFICATE_FOLDER!, `${username}.pfx`),
    passphrase: process.env.TEST_CERTIFICATE_PASSPHRASE!,
  };
}

export function newCertificateContext(browser: Browser, userCertificate: Certificate): Promise<BrowserContext> {
  const keycloakOrigin = new URL(process.env.TEST_KEYCLOAK_URL!).origin;
  return browser.newContext({
    clientCertificates: [{ origin: keycloakOrigin, pfxPath: userCertificate.pfxPath, passphrase: userCertificate.passphrase }],
  });
}
