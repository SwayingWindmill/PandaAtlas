/**
 * A PostgreSQL statement binds at most 65,535 parameters. Each column of a multi-row insert or
 * each element of an IN (...) clause binds one parameter, so callers chunk batches below this
 * ceiling while keeping all chunks inside the same transaction.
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

export function chunkByLimit<T>(items: readonly T[], maxChunkSize: number): T[][] {
  if (items.length === 0) return [];
  const size = Math.max(1, Math.floor(maxChunkSize));
  const chunks: T[][] = [];
  for (let start = 0; start < items.length; start += size) {
    chunks.push(items.slice(start, start + size));
  }
  return chunks;
}
