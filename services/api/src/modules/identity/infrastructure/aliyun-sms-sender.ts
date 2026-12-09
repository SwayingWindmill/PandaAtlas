import { createHmac, randomUUID } from "node:crypto";
import type { AliyunSmsConfig } from "../../../platform/config/app-config.js";
import { SmsRecipientLimitedError, type SmsSender, SmsUnavailableError } from "../application/sms-sender.port.js";

const ENDPOINT = "https://dysmsapi.aliyuncs.com/";
const TIMEOUT_MS = 4_000;
/** Codes Aliyun answers when this number, not the account, is the problem (frequency control, bad or blocked number). */
const RECIPIENT_LIMITED_CODES = new Set([
  "isv.BUSINESS_LIMIT_CONTROL",
  "isv.DAY_LIMIT_CONTROL",
  "isv.MOBILE_NUMBER_ILLEGAL",
  "isv.MOBILE_COUNT_OVER_LIMIT",
  "isv.BLACK_KEY_CONTROL_LIMIT",
]);

/** RFC 3986 encoding as Aliyun's RPC signature defines it. */
function percentEncode(value: string): string {
  return encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
}

/** Aliyun RPC signature version 1.0 (HMAC-SHA1) over the sorted query parameters of a GET request. */
export function signAliyunRpc(params: Record<string, string>, accessKeySecret: string): string {
  const canonical = Object.keys(params)
    .sort()
    .map((key) => `${percentEncode(key)}=${percentEncode(params[key] ?? "")}`)
    .join("&");
  const stringToSign = `GET&${percentEncode("/")}&${percentEncode(canonical)}`;
  return createHmac("sha1", `${accessKeySecret}&`).update(stringToSign, "utf8").digest("base64");
}

export class AliyunSmsSender implements SmsSender {
  public constructor(
    private readonly config: AliyunSmsConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  public async sendCode(phone: string, code: string): Promise<void> {
    const params: Record<string, string> = {
      AccessKeyId: this.config.accessKeyId,
      Action: "SendSms",
      Format: "JSON",
      PhoneNumbers: phone,
      RegionId: "cn-hangzhou",
      SignName: this.config.signName,
      SignatureMethod: "HMAC-SHA1",
      SignatureNonce: randomUUID(),
      SignatureVersion: "1.0",
      TemplateCode: this.config.templateCode,
      TemplateParam: JSON.stringify({ code }),
      Timestamp: new Date().toISOString().replace(/\.\d{3}Z$/, "Z"),
      Version: "2017-05-25",
    };
    const query = new URLSearchParams({ ...params, Signature: signAliyunRpc(params, this.config.accessKeySecret) });

    let body: { Code?: unknown; Message?: unknown };
    try {
      const response = await this.fetchImpl(`${ENDPOINT}?${query.toString()}`, {
        method: "GET",
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      body = (await response.json()) as typeof body;
    } catch (error) {
      throw new SmsUnavailableError(`Aliyun SMS request failed: ${error instanceof Error ? error.message : String(error)}`);
    }
    if (body.Code === "OK") return;
    const failure = `Aliyun SMS refused the code: ${String(body.Code)}`;
    if (typeof body.Code === "string" && RECIPIENT_LIMITED_CODES.has(body.Code)) {
      throw new SmsRecipientLimitedError(failure);
    }
    throw new SmsUnavailableError(failure);
  }
}
