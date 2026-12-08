import type { TestInfo } from '@playwright/test';

export type TestPlanAnnotation = TestInfo['annotations'][number];
