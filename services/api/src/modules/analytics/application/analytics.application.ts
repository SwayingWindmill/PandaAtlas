import {
  acceptAnalyticsEvent,
  type AcceptedAnalyticsEvent,
  type IncomingAnalyticsEvent,
} from "./analytics-events.js";

export type AnalyticsPlatform = "ios" | "android" | "web";

export interface AnalyticsBatch {
  installId: string;
  platform: AnalyticsPlatform;
  appVersion: string;
  events: IncomingAnalyticsEvent[];
}

export interface AnalyticsRecord {
  installId: string;
  accountId: string | null;
  platform: AnalyticsPlatform;
  appVersion: string;
  events: AcceptedAnalyticsEvent[];
}

export interface AnalyticsRepository {
  /** Stores the events, ignoring ids already stored, and gives the install's earlier guest events to the account. */
  record(input: AnalyticsRecord): Promise<void>;
}

export interface AnalyticsResult {
  accepted: number;
  rejected: number;
}

export class AnalyticsApplication {
  public constructor(private readonly repository: AnalyticsRepository) {}

  public async record(batch: AnalyticsBatch, accountId: string | null, now = new Date()): Promise<AnalyticsResult> {
    const events = batch.events
      .map((event) => acceptAnalyticsEvent(event, now))
      .filter((event) => event !== null);
    if (events.length > 0) {
      await this.repository.record({ ...batch, accountId, events });
    }
    return { accepted: events.length, rejected: batch.events.length - events.length };
  }
}

export const ANALYTICS_PORT = Symbol("ANALYTICS_PORT");
