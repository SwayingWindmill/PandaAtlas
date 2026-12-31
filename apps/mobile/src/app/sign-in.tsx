import * as AppleAuthentication from "expo-apple-authentication";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";

import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { SignInConsent } from "@/features/legal/legal-links";
import { isAppleSignInAvailable } from "@/features/session/apple-auth";
import { rejectedCodeMessage } from "@/features/session/otp";
import { maskedPhone, toMainlandE164 } from "@/features/session/phone";
import { PhoneField } from "@/features/session/phone-field";
import { usePhoneSignIn } from "@/features/session/phone-sign-in";
import { ResendButton } from "@/features/session/resend-button";
import { type SignInTarget, SignInError, useSession } from "@/features/session/session";
import { PALETTE } from "@/design/colors";
import { useColors } from "@/lib/theme";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export default function SignInScreen() {
  const { page } = useColors();
  const { requestCode, verifyCode, signInWithApple } = useSession();
  const byPhone = usePhoneSignIn();
  const [chosen, setChosen] = useState<"phone" | "email" | null>(null);
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<SignInTarget | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [appleAvailable, setAppleAvailable] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void isAppleSignInAvailable().then((available) => {
      if (active) setAppleAvailable(available);
    });
    return () => {
      active = false;
    };
  }, []);

  // Mainland fans sign in by phone where that works; email stays for those who registered with it.
  const mode = chosen ?? (byPhone ? "phone" : "email");
  const phoneTarget = toMainlandE164(phone);
  const emailValid = EMAIL.test(email.trim());
  const ready = mode === "phone" ? phoneTarget !== null : emailValid;

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught) {
      if (caught instanceof SignInError && caught.codeRejected) {
        setError(rejectedCodeMessage(sentAt, Date.now()));
        setCode("");
      } else {
        setError(caught instanceof SignInError ? caught.message : "没能完成，请稍后再试。");
      }
    } finally {
      setBusy(false);
    }
  }

  const send = () =>
    run(async () => {
      const target: SignInTarget | null =
        mode === "phone" ? (phoneTarget ? { phone: phoneTarget } : null) : { email: email.trim().toLowerCase() };
      if (!target) return;
      await requestCode(target);
      setSentTo(target);
      setSentAt(Date.now());
      setCode("");
    });

  const resend = () =>
    run(async () => {
      await requestCode(sentTo!);
      setSentAt(Date.now());
      setCode("");
    });

  const verify = (entered: string) =>
    run(async () => {
      await verifyCode(sentTo!, entered);
      router.back();
    });

  const signInApple = () => {
    if (busy) return;
    void run(async () => {
      const outcome = await signInWithApple();
      if (outcome === "signedIn") router.back();
    });
  };

  function switchMode(next: "phone" | "email") {
    setChosen(next);
    setError(null);
  }

  function enterCode(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    // The sixth digit signs in, as the system's one-time-code autofill expects.
    if (digits.length === 6 && digits !== code && !busy) void verify(digits);
  }

  const sentLabel = sentTo ? ("phone" in sentTo ? maskedPhone(sentTo.phone) : sentTo.email) : null;
  const submit = () => {
    if (!busy && ready) void send();
  };

  return (
    <Page
      title={sentTo ? "输入验证码" : appleAvailable || mode === "phone" ? "登录" : "用邮箱登录"}
      keyboardShouldPersistTaps="handled"
    >
      <Text className="pb-6">
        {sentLabel ? `验证码发到了 ${sentLabel}` : "登录后，关注的熊猫、见过的熊猫和去过的地方都会存着，换了手机也在。"}
      </Text>
      {!sentTo && appleAvailable ? (
        <View className="gap-3" pointerEvents={busy ? "none" : "auto"}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={
              page === PALETTE.dark.page
                ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
            }
            cornerRadius={26}
            style={{ height: 52, width: "100%" }}
            onPress={signInApple}
          />
        </View>
      ) : null}
      {sentTo ? (
        <View className="gap-3">
          <TextField
            value={code}
            onChangeText={enterCode}
            placeholder="6 位验证码"
            accessibilityLabel="验证码"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            className="tracking-widest tabular-nums"
            autoFocus
          />
          <Words main wide label="登录" onPress={() => void verify(code)} disabled={busy || code.length !== 6} />
          <ResendButton key={sentAt} sentAt={sentAt} disabled={busy} onPress={() => void resend()} />
          <Words label={"phone" in sentTo ? "换个手机号" : "换个邮箱"} onPress={() => setSentTo(null)} disabled={busy} />
        </View>
      ) : (
        <View className="gap-3">
          {mode === "phone" ? (
            <PhoneField value={phone} onChangeText={setPhone} onSubmitEditing={submit} autoFocus={!appleAvailable} />
          ) : (
            <TextField
              value={email}
              onChangeText={(value) => {
                setEmail(value);
                // The answer about phones may come while someone types: they stay on the email.
                setChosen("email");
              }}
              placeholder="邮箱"
              accessibilityLabel="邮箱"
              keyboardType="email-address"
              textContentType="emailAddress"
              autoComplete="email"
              autoCapitalize="none"
              autoCorrect={false}
              onSubmitEditing={submit}
              autoFocus
            />
          )}
          <Words main wide label="获取验证码" onPress={() => void send()} disabled={busy || !ready} />
          {byPhone ? <Words label={mode === "phone" ? "用邮箱登录" : "用手机号登录"} onPress={() => switchMode(mode === "phone" ? "email" : "phone")} disabled={busy} /> : null}
          {byPhone && mode === "email" ? (
            <Text className="text-soft">
              用邮箱登录后，可以在「我的账号」里加上手机号，以后用哪个登录都行。
            </Text>
          ) : null}
        </View>
      )}
      {error ? (
        <Text className="pt-3" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <View className="pt-8">
        <SignInConsent />
      </View>
    </Page>
  );
}
