/**
 * A PostgreSQL statement binds at most 65,535 parameters. Each column of a row binds one parameter,
 * so multi-row inserts are split into batches below the limit within the caller's transaction.
 */
export const MAX_BIND_PARAMETERS = 60_000;

export async function insertInChunks<Row extends object>(
  rows: readonly Row[],
  insert: (chunk: Row[]) => Promise<unknown>,
): Promise<void> {
  const [first] = rows;
  if (first === undefined) return;
  const size = Math.max(1, Math.floor(MAX_BIND_PARAMETERS / Object.keys(first).length));
  for (let start = 0; start < rows.length; start += size) {
    await insert(rows.slice(start, start + size));
  }
}
