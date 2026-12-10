export { type Certificate, certificate } from './auth/certificate';
export { CertificateLoadError } from './auth/errors/certificate-load.error';
export { SignInError } from './auth/errors/sign-in.error';
export { newCertificateContext, type SignInChecks, signInWithCertificate } from './auth/sign-in';
export { expect, test } from './fixtures/fixtures';
export { BasePage } from './pages/base.page';
export { KeycloakPage } from './pages/keycloak.page';
export { OAuth2ProxyPage } from './pages/oauth2-proxy.page';
export { dateFromToday, uniqueSuffix } from './test-data/test-data';
