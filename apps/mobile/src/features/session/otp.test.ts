import { describe, expect, it } from "vitest";

import {
  CODE_LIFETIME_MS,
  rejectedCodeMessage,
  secondsUntilResend,
  signInMessage,
} from "./otp";

describe("secondsUntilResend", () => {
  const sentAt = 1_000_000;

  it("counts down the minute after a code is sent", () => {
    expect(secondsUntilResend(sentAt, sentAt)).toBe(60);
    expect(secondsUntilResend(sentAt, sentAt + 59_001)).toBe(1);
  });

  it("is zero once the minute has passed", () => {
    expect(secondsUntilResend(sentAt, sentAt + 60_000)).toBe(0);
    expect(secondsUntilResend(sentAt, sentAt + 600_000)).toBe(0);
  });
});

describe("rejectedCodeMessage", () => {
  it("calls a refused code wrong while it is still within its lifetime", () => {
    expect(rejectedCodeMessage(0, 30_000)).toBe("验证码不对，请检查后再输入。");
  });

  it("calls it expired once its lifetime has passed", () => {
    expect(rejectedCodeMessage(0, CODE_LIFETIME_MS)).toBe(
      "验证码已过期，请重新获取。",
    );
  });
});

describe("signInMessage", () => {
  const phone = { phone: "+8613800138000" };
  const email = { email: "fan@example.com" };

  it("shows the SMS hook's own Chinese refusal, even when it is a 429", () => {
    const limited = {
      status: 429,
      message: "这个号码收到的验证码太多了，请稍后再试或改用邮箱登录。",
    };
    expect(signInMessage(limited, phone)).toBe(limited.message);
  });

  it("words Auth's English rate limit as a Chinese one", () => {
    const limited = {
      status: 429,
      code: "over_sms_send_rate_limit",
      message: "SMS rate limit exceeded",
    };
    expect(signInMessage(limited, phone)).toBe("请求太频繁，请稍后再试。");
  });

  it("names the channel the fan typed in a format error", () => {
    const invalid = {
      status: 400,
      code: "validation_failed",
      message: "Invalid phone number format",
    };
    expect(signInMessage(invalid, phone)).toBe("手机号格式不对。");
    expect(signInMessage(invalid, email)).toBe("邮箱格式不对。");
  });

  it("falls back to a generic message for anything else", () => {
    expect(
      signInMessage(
        { status: 500, message: "Service currently unavailable due to hook" },
        phone,
      ),
    ).toBe("没能完成，请稍后再试。");
  });
});
