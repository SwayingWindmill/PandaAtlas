import type { DatabaseTransaction } from "../../../platform/database/database.service.js";

export interface AnalyticsPrivacyExport {
  name: string;
  properties: unknown;
  platform: string;
  appVersion: string;
  occurredAt: string;
}

export interface AnalyticsPrivacyPort {
  exportPrivacySubject(transaction: DatabaseTransaction, accountId: string): Promise<AnalyticsPrivacyExport[]>;
  erasePrivacySubject(transaction: DatabaseTransaction, accountId: string): Promise<void>;
}

export const ANALYTICS_PRIVACY_PORT = Symbol("ANALYTICS_PRIVACY_PORT");
