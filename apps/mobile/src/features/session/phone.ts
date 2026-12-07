/** Mainland mobile numbers: 11 digits from 13x to 19x. Codes are sent only to these (the Send SMS hook). */
const MAINLAND_MOBILE = /^1[3-9]\d{9}$/;

/**
 * The number as typed, in the E.164 form Supabase Auth takes ("+8613800138000"), or null when it is not a
 * mainland mobile. Spaces, dashes and a leading +86 or 86 are accepted.
 */
export function toMainlandE164(input: string): string | null {
  const digits = input.replace(/[\s-]/g, "").replace(/^\+?86(?=1\d{10}$)/, "");
  return MAINLAND_MOBILE.test(digits) ? `+86${digits}` : null;
}

/**
 * A stored number ("8613800138000", how Supabase returns it) for display, middle four hidden as Chinese apps
 * show a bound phone: "138****8000". Anything else is shown as stored.
 */
export function maskedPhone(stored: string): string {
  const local = /^\+?86(1[3-9]\d{9})$/.exec(stored)?.[1];
  return local ? `${local.slice(0, 3)}****${local.slice(7)}` : stored;
}
