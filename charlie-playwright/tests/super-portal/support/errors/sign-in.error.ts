export class SignInError extends Error {
  private constructor(message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'SignInError';
  }

  static noAnswer(baseURL: string | undefined, username: string, certificatePath: string, cause: unknown): SignInError {
    return new SignInError(
      `Couldn't sign in to ${baseURL} as ${username}: is the app and Keycloak running? ` +
        `Check the certificate ${certificatePath} and TEST_CERTIFICATE_PASSPHRASE.`,
      { cause },
    );
  }

  static refused(baseURL: string | undefined, username: string, refusal: string): SignInError {
    return new SignInError(`Couldn't sign in to ${baseURL} as ${username}: ${refusal}`);
  }
}
