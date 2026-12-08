export function requiredVariable(variableName: string): string {
  const value = process.env[variableName];
  if (!value) {
    throw new Error(`${variableName} isn't set, so the tests can't sign in with a certificate. Set it in the repo's .env locally, or as a CI variable.`);
  }
  return value;
}
