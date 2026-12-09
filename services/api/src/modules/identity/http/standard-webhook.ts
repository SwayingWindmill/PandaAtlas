import { createHmac, timingSafeEqual } from "node:crypto";

const TOLERANCE_SECONDS = 5 * 60;

export interface StandardWebhookHeaders {
  id: string | undefined;
  timestamp: string | undefined;
  signature: string | undefined;
}

/**
 * Checks a Standard Webhooks signature (https://www.standardwebhooks.com), the scheme Supabase Auth signs
 * HTTP hooks with: base64 HMAC-SHA256 of `${id}.${timestamp}.${body}`, sent as space-separated `v1,<sig>`.
 */
export function verifyStandardWebhook(
  secretBase64: string,
  headers: StandardWebhookHeaders,
  body: Buffer,
  nowSeconds: number,
): boolean {
  const { id, timestamp, signature } = headers;
  if (!id || !timestamp || !signature || !/^\d+$/.test(timestamp)) return false;
  if (Math.abs(nowSeconds - Number(timestamp)) > TOLERANCE_SECONDS) return false;

  const expected = createHmac("sha256", Buffer.from(secretBase64, "base64"))
    .update(`${id}.${timestamp}.`, "utf8")
    .update(body)
    .digest();
  return signature.split(" ").some((entry) => {
    const [version, value] = entry.split(",", 2);
    if (version !== "v1" || value === undefined) return false;
    const provided = Buffer.from(value, "base64");
    return provided.length === expected.length && timingSafeEqual(provided, expected);
  });
}
