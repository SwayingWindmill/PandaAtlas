import type { DatabaseService } from "../../../platform/database/database.service.js";

export type JsonCatalogTable =
  | "learning.catalog"
  | "panda.news_catalog"
  | "place.comparison_catalog"
  | "place.overseas_status_catalog"
  | "place.venue_news_catalog";

export interface JsonCatalogRow {
  version: string;
  document: unknown;
}

export interface JsonCatalogVersion {
  version: string;
  updatedAt: string;
}

export class PostgresJsonCatalogStore {
  public constructor(private readonly database: DatabaseService) {}

  public async current(table: JsonCatalogTable): Promise<JsonCatalogRow | null> {
    const row = await this.database.db
      .selectFrom(table)
      .select(["version", "document"])
      .where("catalog_id", "=", 1)
      .executeTakeFirst();
    return row === undefined ? null : { version: row.version, document: row.document };
  }

  public async version(table: JsonCatalogTable): Promise<JsonCatalogVersion | null> {
    const row = await this.database.db
      .selectFrom(table)
      .select(["version", "updated_at"])
      .where("catalog_id", "=", 1)
      .executeTakeFirst();
    if (row === undefined) return null;
    const updatedAt = row.updated_at instanceof Date ? row.updated_at.toISOString() : String(row.updated_at);
    return { version: row.version, updatedAt };
  }
}
