import type { DatabaseTransaction } from "../../../platform/database/database.service.js";
import { sha256Content } from "../../../platform/integrity/content-digest.js";
import type {
  LineagePublicationPort,
  LineagePublicationSource,
} from "../application/lineage-publication.application.js";
import type { ParentRole } from "../application/lineage.application.js";

export class PostgresLineagePublicationQuery implements LineagePublicationPort {
  public async snapshot(transaction: DatabaseTransaction): Promise<LineagePublicationSource[]> {
    const assertions = await transaction
      .selectFrom("lineage.parentage_assertions")
      .select(["assertion_id", "child_id", "parent_id", "parent_role", "status", "reviewed_at", "updated_at"])
      .where("status", "in", ["confirmed", "tentative"])
      .orderBy("assertion_id")
      .execute();
    const sourceRows = await transaction
      .selectFrom("lineage.parentage_assertion_sources")
      .select(["assertion_id", "source_id"])
      .orderBy("assertion_id")
      .orderBy("source_id")
      .execute();
    const sourcesByAssertion = new Map<string, string[]>();
    for (const row of sourceRows) {
      const current = sourcesByAssertion.get(row.assertion_id) ?? [];
      current.push(row.source_id);
      sourcesByAssertion.set(row.assertion_id, current);
    }

    const claims = new Map<string, number>();
    for (const row of assertions) {
      const role = `${row.child_id}:${row.parent_role}`;
      claims.set(role, (claims.get(role) ?? 0) + 1);
    }
    const publishable = assertions.filter((row) =>
      row.status === "confirmed" ||
      // Two candidates for one parent say that nobody knows yet, and a claim needs a source to be checked.
      (claims.get(`${row.child_id}:${row.parent_role}`) === 1 && sourcesByAssertion.has(row.assertion_id)));

    return publishable.map((row) => {
      const projection = {
        assertionId: row.assertion_id,
        childId: row.child_id,
        parentId: row.parent_id,
        parentRole: row.parent_role as ParentRole,
        status: row.status as LineagePublicationSource["status"],
        sourceIds: sourcesByAssertion.get(row.assertion_id) ?? [],
      };
      const revision = row.updated_at.toISOString();
      return {
        ...projection,
        sourceRevision: revision,
        sourceVersion: row.reviewed_at?.toISOString() ?? revision,
        sourceSha256: sha256Content(projection),
      };
    });
  }
}
