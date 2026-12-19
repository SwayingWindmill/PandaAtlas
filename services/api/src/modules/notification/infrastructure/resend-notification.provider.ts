import type { AppConfig } from "../../../platform/config/app-config.js";
import {
  NotificationProviderError,
  type NotificationEmailInput,
  type NotificationEmailResult,
  type NotificationProviderPort,
} from "../application/notification-provider.port.js";

const RESEND_EMAILS_ENDPOINT = "https://api.resend.com/emails";
const RESEND_REQUEST_TIMEOUT_MS = 10_000;

function extractResendErrorMessage(bodyText: string, statusCode: number): string {
  const trimmed = bodyText.trim();
  if (trimmed !== "") {
    try {
      const parsed: unknown = JSON.parse(trimmed);
      if (parsed !== null && typeof parsed === "object") {
        const message = (parsed as { message?: unknown }).message;
        if (typeof message === "string" && message.trim() !== "") {
          return message;
        }
      }
    } catch {
      return trimmed;
    }
    return trimmed;
  }
  return statusCode > 0 ? `Resend HTTP ${statusCode}` : "Resend provider error";
}

export class ResendNotificationProvider implements NotificationProviderPort {
  public constructor(
    private readonly config: AppConfig,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  public async sendEmail(input: NotificationEmailInput): Promise<NotificationEmailResult> {
    const credential = this.config.resendApiKey;
    const from = this.config.resendFromEmail;
    if (credential === undefined || from === undefined) {
      throw new NotificationProviderError(
        "resend_not_configured",
        false,
        "Resend email delivery is not configured",
      );
    }

    let response: Response;
    try {
      response = await this.fetchImpl(RESEND_EMAILS_ENDPOINT, {
        method: "POST",
        headers: {
          authorization: `Bearer ${credential}`,
          "content-type": "application/json",
          "idempotency-key": input.jobId,
        },
        body: JSON.stringify({
          from,
          to: [input.to],
          subject: input.subject,
          text: input.text,
        }),
        signal: AbortSignal.timeout(RESEND_REQUEST_TIMEOUT_MS),
      });
    } catch (error) {
      throw new NotificationProviderError(
        "resend_transport",
        true,
        error instanceof Error ? error.message : "Resend transport failed",
      );
    }

    if (!response.ok) {
      const statusCode = response.status;
      const retryable = statusCode === 429 || statusCode >= 500;
      const bodyText = await response.text().catch(() => "");
      throw new NotificationProviderError(
        statusCode > 0 ? `resend_http_${statusCode}` : "resend_provider_error",
        retryable,
        extractResendErrorMessage(bodyText, statusCode),
      );
    }

    let parsed: unknown;
    try {
      parsed = await response.json();
    } catch (error) {
      if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
        throw new NotificationProviderError("resend_transport", true, error.message);
      }
      throw new NotificationProviderError("resend_invalid_response", false, "Resend did not return a message id");
    }

    const messageId =
      parsed !== null && typeof parsed === "object" ? (parsed as { id?: unknown }).id : undefined;
    if (typeof messageId !== "string" || messageId.trim() === "") {
      throw new NotificationProviderError("resend_invalid_response", false, "Resend did not return a message id");
    }
    return { provider: "resend", providerMessageId: messageId };
  }
}
