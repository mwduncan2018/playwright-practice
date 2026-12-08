import { TestData } from './support/test-data';

export interface TestAnnouncement {
  title: string;
  message: string;
  publishDate: string;
}

export function newTestAnnouncement(): TestAnnouncement {
  return {
    title: `Test announcement ${TestData.uniqueSuffix()}`,
    message: 'The cafeteria opens an hour later on Friday.',
    publishDate: TestData.dateFromToday(3),
  };
}
