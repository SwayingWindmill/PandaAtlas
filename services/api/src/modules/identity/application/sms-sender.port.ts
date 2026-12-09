export const SMS_SENDER = Symbol("SMS_SENDER");

/** Delivers a Supabase Auth one-time code to a mainland China mobile number. */
export interface SmsSender {
  /** `phone` is the 11-digit mainland number without the country code. */
  sendCode(phone: string, code: string): Promise<void>;
}

/** The provider refused this number for now: too many codes, or the number cannot receive SMS. */
export class SmsRecipientLimitedError extends Error {}

/** No provider is configured on this server, or the provider failed. */
export class SmsUnavailableError extends Error {}
