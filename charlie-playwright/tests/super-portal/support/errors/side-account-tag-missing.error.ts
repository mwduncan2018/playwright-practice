export class SideAccountTagMissingError extends Error {
  public constructor() {
    super(
      "standardSideUser is on a side account, for a test that changes the user's own data. Tag the " +
        'test @side-account, which runs it one test at a time, apart from the tests on shared accounts.',
    );
    this.name = 'SideAccountTagMissingError';
  }
}
