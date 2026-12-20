import AsyncStorage from "@react-native-async-storage/async-storage";

import type { PushPermissionState, PushRegistrationOutcome } from "./push";

export const FIRST_FOLLOW_PUSH_PROMPT_KEY = "zhipanda.push.firstFollowPrompted.v1";

export function shouldShowFirstFollowPushPrompt(input: {
  signedIn: boolean;
  alreadyPrompted: boolean;
  permission: PushPermissionState;
}): boolean {
  return input.signedIn && !input.alreadyPrompted && input.permission === "promptable";
}

export async function hasShownFirstFollowPushPrompt(): Promise<boolean> {
  try {
    return (await AsyncStorage.getItem(FIRST_FOLLOW_PUSH_PROMPT_KEY)) === "1";
  } catch {
    // Fail closed so a storage read failure never nags the fan.
    return true;
  }
}

export async function markFirstFollowPushPrompted(): Promise<void> {
  try {
    await AsyncStorage.setItem(FIRST_FOLLOW_PUSH_PROMPT_KEY, "1");
  } catch {
    // Keep follow and sheet dismissal responsive if storage writes fail.
  }
}

export async function shouldPromptAfterFirstFollow(input: {
  signedIn: boolean;
  followPromise: Promise<boolean>;
  alreadyPrompted?: () => Promise<boolean>;
  checkPermission: () => Promise<PushPermissionState>;
}): Promise<boolean> {
  if (!input.signedIn) return false;
  const readPrompted = input.alreadyPrompted ?? hasShownFirstFollowPushPrompt;
  const [followSaved, alreadyPrompted] = await Promise.all([
    input.followPromise.catch(() => false),
    readPrompted(),
  ]);
  if (!followSaved || alreadyPrompted) return false;
  const permission = await input.checkPermission();
  return shouldShowFirstFollowPushPrompt({
    signedIn: input.signedIn,
    alreadyPrompted,
    permission,
  });
}

export function handleFirstFollowPushDecision(input: {
  action: "enable" | "dismiss";
  accountId: string;
  close: () => void;
  markPrompted?: () => Promise<void>;
  enablePush: (accountId: string, options: { promptPermission: boolean }) => Promise<PushRegistrationOutcome>;
}): void {
  const markPrompted = input.markPrompted ?? markFirstFollowPushPrompted;
  void markPrompted();
  input.close();
  if (input.action === "enable") {
    void input.enablePush(input.accountId, { promptPermission: true });
  }
}
