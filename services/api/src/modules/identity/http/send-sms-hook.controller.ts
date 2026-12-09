import { Controller, HttpCode, Inject, Post, Req, Res } from "@nestjs/common";
import { ApiExcludeController } from "@nestjs/swagger";
import type { IncomingMessage, ServerResponse } from "node:http";
import { Public } from "../../../platform/auth/public.decorator.js";
import { AppConfig } from "../../../platform/config/app-config.js";
import {
  serializeError,
  StructuredLoggerService,
} from "../../../platform/observability/structured-logger.service.js";
import {
  SMS_SENDER,
  SmsRecipientLimitedError,
  type SmsSender,
} from "../application/sms-sender.port.js";
import { verifyStandardWebhook } from "./standard-webhook.js";

/**
 * Supabase Auth's hook error body. Auth reads it only from a 200 response, then answers the app with `http_code`
 * and `message`; any other status reaches the app as a bare 500.
 */
interface HookError {
  error: { http_code: number; message: string };
}

/** Supabase stores phones as digits without "+"; only mainland mobiles (+86 1xx xxxx xxxx) can get a code. */
const MAINLAND_MOBILE = /^\+?86(1[3-9]\d{9})$/;

function hookError(status: number, message: string): HookError {
  return { error: { http_code: status, message } };
}

function header(request: IncomingMessage, name: string): string | undefined {
  const value = request.headers[name];
  return typeof value === "string" ? value : undefined;
}

function readPayload(
  body: unknown,
): { phone: string; otp: string } | undefined {
  if (typeof body !== "object" || body === null) return undefined;
  // A phone change carries the new number in sms.phone; user.phone still holds the old one, if any.
  const { user, sms } = body as {
    user?: { phone?: unknown };
    sms?: { otp?: unknown; phone?: unknown };
  };
  const phone =
    typeof sms?.phone === "string" && sms.phone !== ""
      ? sms.phone
      : user?.phone;
  const otp = sms?.otp;
  return typeof phone === "string" &&
    typeof otp === "string" &&
    /^\d{4,10}$/.test(otp)
    ? { phone, otp }
    : undefined;
}

/**
 * Supabase Auth's Send SMS hook: Auth makes the code, this endpoint delivers it through a domestic SMS provider,
 * since Auth's built-in providers cannot reach mainland numbers. Auth signs each call with the shared secret.
 */
@ApiExcludeController()
@Controller("auth/hooks")
export class SendSmsHookController {
  public constructor(
    private readonly config: AppConfig,
    @Inject(SMS_SENDER) private readonly sender: SmsSender,
    private readonly logger: StructuredLoggerService,
  ) {}

  @Post("send-sms")
  @Public()
  @HttpCode(200)
  public async sendSms(
    @Req() request: IncomingMessage & { rawBody?: Buffer; body?: unknown },
    @Res({ passthrough: true }) response: ServerResponse,
  ): Promise<Record<string, never> | HookError> {
    const secret = this.config.sendSmsHookSecret;
    if (secret === undefined)
      return hookError(503, "短信服务尚未开通，请改用邮箱登录。");

    const signed =
      request.rawBody !== undefined &&
      verifyStandardWebhook(
        secret,
        {
          id: header(request, "webhook-id"),
          timestamp: header(request, "webhook-timestamp"),
          signature: header(request, "webhook-signature"),
        },
        request.rawBody,
        Math.floor(Date.now() / 1_000),
      );
    if (!signed) {
      response.statusCode = 401;
      return hookError(401, "Invalid hook signature.");
    }

    const payload = readPayload(request.body);
    if (payload === undefined) return hookError(400, "Malformed hook payload.");
    const mainland = MAINLAND_MOBILE.exec(payload.phone)?.[1];
    if (mainland === undefined)
      return hookError(400, "目前只支持中国大陆手机号。");

    try {
      await this.sender.sendCode(mainland, payload.otp);
      return {};
    } catch (error) {
      this.logger.write("warn", "Send SMS hook could not deliver a code", {
        error: serializeError(error),
      });
      if (error instanceof SmsRecipientLimitedError) {
        return hookError(
          429,
          "这个号码收到的验证码太多了，请稍后再试或改用邮箱登录。",
        );
      }
      return hookError(503, "短信暂时发不出去，请稍后再试或改用邮箱登录。");
    }
  }
}
