import { sql } from "kysely";
import type { DatabaseService } from "../../../platform/database/database.service.js";

export interface PublicDeliveryState {
  token: string;
  changedAtMs: number | undefined;
}

interface DeliveryStateRow {
  release_id: string | null;
  release_updated_at: unknown;
  control_count: string | number | null;
  control_updated_at: unknown;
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

// One round trip over Hyperdrive. delivery_control_events is append-only for zhipanda_app,
// so count(*) catches same-millisecond UUIDv4 inserts and clock skew across isolates.
export async function loadPublicDeliveryState(database: DatabaseService): Promise<PublicDeliveryState> {
  const result = await sql<DeliveryStateRow>`
    select
      (select release_id::text from publication.current_release where singleton = true limit 1) as release_id,
      (select updated_at from publication.current_release where singleton = true limit 1) as release_updated_at,
      count(*)::text as control_count,
      max(occurred_at) as control_updated_at
    from publication.delivery_control_events
  `.execute(database.db);
  const row = result.rows[0];

  const releasePart =
    row?.release_id == null ? "none" : `${row.release_id}:${timestampToken(row.release_updated_at)}`;
  const controlCount = row?.control_count == null ? "0" : String(row.control_count);
  const controlPart = `${controlCount}:${timestampToken(row?.control_updated_at)}`;
  const timestamps = [toEpochMs(row?.release_updated_at), toEpochMs(row?.control_updated_at)].filter(
    (ms): ms is number => ms !== undefined,
  );
  const changedAtMs = timestamps.length > 0 ? Math.max(...timestamps) : undefined;

  return {
    token: `${releasePart}|${controlPart}`,
    changedAtMs,
  };
}
