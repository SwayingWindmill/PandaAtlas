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

export const ANALYTICS_UNAUTHENTICATED_RETENTION_DAYS = 90;
export const ANALYTICS_RETENTION_BATCH_SIZE = 500;
export const MAX_ANALYTICS_RETENTION_BATCH_SIZE = 1000;

export interface AnalyticsPruneResult {
  deleted: number;
}

export interface AnalyticsRepository {
  /** Stores the events, ignoring ids already stored, and gives the install's earlier guest events to the account. */
  record(input: AnalyticsRecord): Promise<void>;
  /** Deletes up to batchSize unauthenticated events received strictly before cutoff. */
  pruneExpiredUnauthenticatedEvents(cutoff: Date, batchSize: number): Promise<AnalyticsPruneResult>;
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

  public async pruneExpiredUnauthenticatedEvents(
    cutoff: Date,
    batchSize: number = ANALYTICS_RETENTION_BATCH_SIZE,
  ): Promise<AnalyticsPruneResult> {
    if (Number.isNaN(cutoff.getTime())) {
      throw new Error("Analytics retention cutoff must be a valid date");
    }
    if (!Number.isInteger(batchSize) || batchSize < 1 || batchSize > MAX_ANALYTICS_RETENTION_BATCH_SIZE) {
      throw new Error(
        `Analytics retention batch size must be an integer between 1 and ${MAX_ANALYTICS_RETENTION_BATCH_SIZE}`,
      );
    }
    return this.repository.pruneExpiredUnauthenticatedEvents(cutoff, batchSize);
  }
}

export const ANALYTICS_PORT = Symbol("ANALYTICS_PORT");
