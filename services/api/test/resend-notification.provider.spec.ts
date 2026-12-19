import { describe, expect, it, vi } from "vitest";
import { NotificationProviderError } from "../src/modules/notification/application/notification-provider.port.js";
import { ResendNotificationProvider } from "../src/modules/notification/infrastructure/resend-notification.provider.js";
import type { AppConfig } from "../src/platform/config/app-config.js";

function configStub(options: { resendApiKey?: string; resendFromEmail?: string } = {}): AppConfig {
  return {
    resendApiKey: options.resendApiKey,
    resendFromEmail: options.resendFromEmail,
  } as AppConfig;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  });
}

function requestUrl(input: Parameters<typeof fetch>[0]): string {
  if (typeof input === "string") return input;
  if (input instanceof URL) return input.toString();
  return input.url;
}

describe("ResendNotificationProvider", () => {
  it("reuses the injected fetch client across sends with idempotency key and 10s AbortSignal timeout", async () => {
    const requests: Array<{ url: string; headers: Headers; body: unknown; signal: AbortSignal | null | undefined }> = [];
    const fetchMock = vi.fn<typeof fetch>((input, init) => {
      requests.push({
        url: requestUrl(input),
        headers: new Headers(init?.headers),
        body: typeof init?.body === "string" ? JSON.parse(init.body) : null,
        signal: init?.signal,
      });
      return Promise.resolve(jsonResponse({ id: `resend-msg-${requests.length}` }));
    });
    const timeoutSpy = vi.spyOn(AbortSignal, "timeout");

    try {
      const provider = new ResendNotificationProvider(
        configStub({ resendApiKey: "re_test_key", resendFromEmail: "noreply@pandaatlas.test" }),
        fetchMock,
      );

      const first = await provider.sendEmail({
        jobId: "job-1",
        to: "fan1@example.test",
        subject: "PandaAtlas panda news",
        text: "Hello 1",
      });
      const second = await provider.sendEmail({
        jobId: "job-2",
        to: "fan2@example.test",
        subject: "PandaAtlas birthday reminder",
        text: "Hello 2",
      });

      expect(first).toEqual({ provider: "resend", providerMessageId: "resend-msg-1" });
      expect(second).toEqual({ provider: "resend", providerMessageId: "resend-msg-2" });
      expect(fetchMock).toHaveBeenCalledTimes(2);
      expect(timeoutSpy).toHaveBeenCalledWith(10_000);
      expect(timeoutSpy).toHaveBeenCalledTimes(2);

      expect(requests[0]?.url).toBe("https://api.resend.com/emails");
      expect(requests[0]?.headers.get("authorization")).toBe("Bearer re_test_key");
      expect(requests[0]?.headers.get("content-type")).toBe("application/json");
      expect(requests[0]?.headers.get("idempotency-key")).toBe("job-1");
      expect(requests[0]?.body).toEqual({
        from: "noreply@pandaatlas.test",
        to: ["fan1@example.test"],
        subject: "PandaAtlas panda news",
        text: "Hello 1",
      });
      expect(requests[0]?.signal).toBeInstanceOf(AbortSignal);
      expect(requests[1]?.headers.get("idempotency-key")).toBe("job-2");
    } finally {
      timeoutSpy.mockRestore();
    }
  });

  it("throws non-retryable resend_not_configured when api key or from email is missing", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    const missingKey = new ResendNotificationProvider(configStub({ resendFromEmail: "a@b.test" }), fetchMock);
    await expect(
      missingKey.sendEmail({ jobId: "j1", to: "u@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_not_configured", retryable: false });

    const missingFrom = new ResendNotificationProvider(configStub({ resendApiKey: "re_123" }), fetchMock);
    await expect(
      missingFrom.sendEmail({ jobId: "j2", to: "u@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_not_configured", retryable: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("maps AbortSignal.timeout(10_000) aborts and transport errors to retryable resend_transport", async () => {
    const timeoutError = new DOMException("The operation was aborted due to timeout", "TimeoutError");
    const fetchMock: typeof fetch = (_input, init) => {
      expect(init?.signal).toBeInstanceOf(AbortSignal);
      return Promise.reject(timeoutError);
    };

    const provider = new ResendNotificationProvider(
      configStub({ resendApiKey: "re_test_key", resendFromEmail: "noreply@pandaatlas.test" }),
      fetchMock,
    );

    await expect(
      provider.sendEmail({ jobId: "job-timeout", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({
      code: "resend_transport",
      retryable: true,
      message: "The operation was aborted due to timeout",
    });
  });

  it("classifies HTTP 429 and 5xx as retryable and 4xx as non-retryable", async () => {
    const cfg = configStub({ resendApiKey: "re_test_key", resendFromEmail: "noreply@pandaatlas.test" });

    const rateLimited = new ResendNotificationProvider(cfg, () =>
      Promise.resolve(jsonResponse({ message: "Too many requests" }, 429)),
    );
    await expect(
      rateLimited.sendEmail({ jobId: "j-429", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_http_429", retryable: true, message: "Too many requests" });

    const serverError = new ResendNotificationProvider(cfg, () =>
      Promise.resolve(jsonResponse({ message: "Internal error" }, 502)),
    );
    await expect(
      serverError.sendEmail({ jobId: "j-502", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_http_502", retryable: true, message: "Internal error" });

    const badRequest = new ResendNotificationProvider(cfg, () =>
      Promise.resolve(jsonResponse({ message: "Invalid recipient" }, 422)),
    );
    await expect(
      badRequest.sendEmail({ jobId: "j-422", to: "bad@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_http_422", retryable: false, message: "Invalid recipient" });
  });

  it("throws non-retryable resend_invalid_response when body is missing a valid id", async () => {
    const cfg = configStub({ resendApiKey: "re_test_key", resendFromEmail: "noreply@pandaatlas.test" });

    const missingId = new ResendNotificationProvider(cfg, () => Promise.resolve(jsonResponse({ id: "   " }, 200)));
    await expect(
      missingId.sendEmail({ jobId: "j-blank", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_invalid_response", retryable: false });

    const invalidJson = new ResendNotificationProvider(cfg, () =>
      Promise.resolve(new Response("not-json", { status: 200 })),
    );
    await expect(
      invalidJson.sendEmail({ jobId: "j-bad-json", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toBeInstanceOf(NotificationProviderError);
  });

  it("classifies TimeoutError and AbortError while reading response body as retryable resend_transport", async () => {
    const cfg = configStub({ resendApiKey: "re_test_key", resendFromEmail: "noreply@pandaatlas.test" });

    const timeoutBody = new ResendNotificationProvider(cfg, () =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.reject(Object.assign(new Error("timed out"), { name: "TimeoutError" })),
      } as Response),
    );
    await expect(
      timeoutBody.sendEmail({ jobId: "j-body-timeout", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_transport", retryable: true, message: "timed out" });

    const abortedBody = new ResendNotificationProvider(cfg, () =>
      Promise.resolve({
        ok: true,
        status: 200,
        json: () => Promise.reject(Object.assign(new Error("aborted"), { name: "AbortError" })),
      } as Response),
    );
    await expect(
      abortedBody.sendEmail({ jobId: "j-body-abort", to: "fan@example.test", subject: "S", text: "T" }),
    ).rejects.toMatchObject({ code: "resend_transport", retryable: true, message: "aborted" });
  });
});
