import type { TestPlanAnnotation } from './types/test-plan-annotation';

export class TestPlan {
  private readonly document: string;
  private readonly version: string;

  public constructor(document: string, version: string) {
    this.document = document;
    this.version = version;
  }

  public annotation(caseId: string): TestPlanAnnotation {
    return { type: 'Manual test plan', description: `${this.document}, version ${this.version}, ${caseId}` };
  }
}
