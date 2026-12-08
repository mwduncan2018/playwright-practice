export function testDataFixture<TestData>(create: () => TestData | Promise<TestData>, remove?: (testData: TestData) => Promise<void>) {
  return async ({}, use: (testData: TestData) => Promise<void>) => {
    const testData = await create();
    await use(testData);
    if (remove) await remove(testData);
  };
}
