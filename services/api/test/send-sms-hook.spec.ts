import type { NestExpressApplication } from "@nestjs/platform-express";
import { createHmac, randomBytes } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// ConfigModule validates the environment when bootstrap is imported, so the SMS settings must exist first.
const SECRET = vi.hoisted(() => {
  const secret = Buffer.from(
    Array.from({ length: 32 }, (_, index) => index),
  ).toString("base64");
  process.env.SEND_SMS_HOOK_SECRET = `v1,whsec_${secret}`;
  process.env.ALIYUN_SMS_ACCESS_KEY_ID = "test-key-id";
  process.env.ALIYUN_SMS_ACCESS_KEY_SECRET = "test-key-secret";
  process.env.ALIYUN_SMS_SIGN_NAME = "吱熊猫";
  process.env.ALIYUN_SMS_TEMPLATE_CODE = "SMS_000000";
  return secret;
});

import { createApplication } from "../src/bootstrap.js";
import { AppConfig } from "../src/platform/config/app-config.js";
import { signAliyunRpc } from "../src/modules/identity/infrastructure/aliyun-sms-sender.js";
import { injectHttp } from "./inject-http.js";

const URL_PATH = "/api/v2/auth/hooks/send-sms";

let app: NestExpressApplication | undefined;

function signedRequest(
  body: unknown,
  options: { secret?: string; timestamp?: number } = {},
) {
  const payload = JSON.stringify(body);
  const id = "msg_test";
  const timestamp = String(options.timestamp ?? Math.floor(Date.now() / 1_000));
  const signature = createHmac(
    "sha256",
    Buffer.from(options.secret ?? SECRET, "base64"),
  )
    .update(`${id}.${timestamp}.${payload}`)
    .digest("base64");
  return {
    method: "POST" as const,
    url: URL_PATH,
    payload,
    headers: {
      "content-type": "application/json",
      "webhook-id": id,
      "webhook-timestamp": timestamp,
      "webhook-signature": `v1,${signature}`,
    },
  };
}

// Auth sends the recipient in sms.phone; user.phone is the number already on the account ("" for none).
const hookBody = (phone: string, accountPhone = phone) => ({
  user: { id: "u1", phone: accountPhone },
  sms: { otp: "561166", phone },
});

function aliyunAnswers(code: string) {
  return vi
    .spyOn(globalThis, "fetch")
    .mockImplementation(() =>
      Promise.resolve(
        new Response(JSON.stringify({ Code: code, Message: code }), {
          headers: { "content-type": "application/json" },
        }),
      ),
    );
}

beforeEach(() => {
  process.env.APP_ENV = "test";
  process.env.CORS_ALLOW_ORIGINS = "http://localhost:3000";
  delete process.env.DATABASE_URL;
  delete process.env.SUPABASE_URL;
});

afterEach(async () => {
  vi.restoreAllMocks();
  if (app !== undefined) {
    await app.close();
    app = undefined;
  }
});

describe("Aliyun RPC signature", () => {
  it("matches Aliyun's published signature example", () => {
    // The worked example in Aliyun's RPC signature documentation (AccessKeySecret "testsecret").
    const signature = signAliyunRpc(
      {
        Timestamp: "2016-02-23T12:46:24Z",
        Format: "XML",
        AccessKeyId: "testid",
        Action: "DescribeRegions",
        SignatureMethod: "HMAC-SHA1",
        SignatureNonce: "3ee8c1b8-83d3-44af-a94f-4e0ad82fd6cf",
        Version: "2014-05-26",
        SignatureVersion: "1.0",
      },
      "testsecret",
    );
    expect(signature).toBe("OLeaidS1JvxuMvnyHOwuJ+uX5qY=");
  });
});

describe("Supabase Send SMS hook", () => {
  it("sends the code to the mainland number through Aliyun", async () => {
    const fetchMock = aliyunAnswers("OK");
    app = await createApplication();

    const response = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000")),
    );

    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("application/json");
    expect(response.json()).toEqual({});
    const sent = new URL(fetchMock.mock.calls[0]?.[0] as string);
    expect(sent.origin).toBe("https://dysmsapi.aliyuncs.com");
    expect(sent.searchParams.get("Action")).toBe("SendSms");
    expect(sent.searchParams.get("PhoneNumbers")).toBe("13800138000");
    expect(sent.searchParams.get("TemplateParam")).toBe('{"code":"561166"}');
    expect(sent.searchParams.get("SignName")).toBe("吱熊猫");
    const params = Object.fromEntries(
      [...sent.searchParams].filter(([key]) => key !== "Signature"),
    );
    expect(sent.searchParams.get("Signature")).toBe(
      signAliyunRpc(params, "test-key-secret"),
    );
  });

  it("sends a phone-change code to the new number, not the account's current one", async () => {
    const fetchMock = aliyunAnswers("OK");
    app = await createApplication();

    const fromEmailAccount = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000", "")),
    );
    const replacingPhone = await injectHttp(
      app,
      signedRequest(hookBody("8613900139000", "8613800138000")),
    );

    expect(fromEmailAccount.json()).toEqual({});
    expect(replacingPhone.json()).toEqual({});
    const recipients = fetchMock.mock.calls.map(([url]) =>
      new URL(url as string).searchParams.get("PhoneNumbers"),
    );
    expect(recipients).toEqual(["13800138000", "13900139000"]);
  });

  it("refuses a call that Supabase did not sign", async () => {
    const fetchMock = aliyunAnswers("OK");
    app = await createApplication();

    const forged = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000"), {
        secret: randomBytes(32).toString("base64"),
      }),
    );
    const stale = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000"), {
        timestamp: Math.floor(Date.now() / 1_000) - 600,
      }),
    );
    const tampered = signedRequest(hookBody("8613800138000"));
    tampered.payload = JSON.stringify(hookBody("8613900139000"));
    const altered = await injectHttp(app, tampered);

    for (const response of [forged, stale, altered]) {
      expect(response.statusCode).toBe(401);
      expect(response.headers["content-type"]).toContain("application/json");
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("refuses numbers outside mainland China", async () => {
    const fetchMock = aliyunAnswers("OK");
    app = await createApplication();

    const response = await injectHttp(
      app,
      signedRequest(hookBody("14155550123")),
    );

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      error: { http_code: 400, message: "目前只支持中国大陆手机号。" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("passes Aliyun's per-number limit back as a 429 hook error with a Chinese message", async () => {
    aliyunAnswers("isv.BUSINESS_LIMIT_CONTROL");
    app = await createApplication();

    const response = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000")),
    );

    // Auth reads a hook error only from a 200 response, then answers the app with its http_code.
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      error: {
        http_code: 429,
        message: "这个号码收到的验证码太多了，请稍后再试或改用邮箱登录。",
      },
    });
  });

  it("answers a 503 hook error when the provider fails", async () => {
    aliyunAnswers("isv.SMS_SIGNATURE_ILLEGAL");
    app = await createApplication();

    const response = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000")),
    );

    expect(response.statusCode).toBe(200);
    expect(response.json()).toMatchObject({ error: { http_code: 503 } });
  });

  it("refuses calls when the deployment has no hook secret", async () => {
    vi.spyOn(AppConfig.prototype, "sendSmsHookSecret", "get").mockReturnValue(
      undefined,
    );
    const fetchMock = aliyunAnswers("OK");
    app = await createApplication();

    const response = await injectHttp(
      app,
      signedRequest(hookBody("8613800138000")),
    );

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({
      error: { http_code: 503, message: "短信服务尚未开通，请改用邮箱登录。" },
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
