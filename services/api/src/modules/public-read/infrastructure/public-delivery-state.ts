import type { DatabaseService } from "../../../platform/database/database.service.js";

export interface PublicDeliveryState {
  token: string;
  changedAtMs: number | undefined;
}

function toEpochMs(value: unknown): number | undefined {
  if (value instanceof Date) {
    const ms = value.getTime();
    return Number.isFinite(ms) ? ms : undefined;
  }
  if (typeof value === "string") {
    const ms = Date.parse(value);
    return Number.isFinite(ms) ? ms : undefined;
  }
  return undefined;
}

function timestampToken(value: unknown): string {
  const ms = toEpochMs(value);
  if (ms !== undefined) return String(ms);
  return typeof value === "string" ? value : "";
}

export async function loadPublicDeliveryState(database: DatabaseService): Promise<PublicDeliveryState> {
  const current = await database.db
    .selectFrom("publication.current_release")
    .select(["release_id", "updated_at"])
    .where("singleton", "=", true)
    .executeTakeFirst();
  const latestControl = await database.db
    .selectFrom("publication.delivery_control_events")
    .select(["control_event_id", "occurred_at"])
    .orderBy("occurred_at", "desc")
    .orderBy("control_event_id", "desc")
    .limit(1)
    .executeTakeFirst();

  const releasePart = current === undefined ? "none" : `${current.release_id}:${timestampToken(current.updated_at)}`;
  const controlPart =
    latestControl === undefined
      ? "none"
      : `${latestControl.control_event_id}:${timestampToken(latestControl.occurred_at)}`;
  const timestamps = [toEpochMs(current?.updated_at), toEpochMs(latestControl?.occurred_at)].filter(
    (ms): ms is number => ms !== undefined,
  );
  const changedAtMs = timestamps.length > 0 ? Math.max(...timestamps) : undefined;

  return {
    token: `${releasePart}|${controlPart}`,
    changedAtMs,
  };
}
