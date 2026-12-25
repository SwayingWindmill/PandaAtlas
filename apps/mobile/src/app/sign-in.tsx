import * as AppleAuthentication from "expo-apple-authentication";
import { router } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";

import { Page } from "@/components/page";
import { PandaThumb } from "@/components/panda-thumb";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import { localToday } from "@/features/engagement/seen";
import { SignInConsent } from "@/features/legal/legal-links";
import { isAppleSignInAvailable } from "@/features/session/apple-auth";
import { rejectedCodeMessage } from "@/features/session/otp";
import { maskedPhone, toMainlandE164 } from "@/features/session/phone";
import { PhoneField } from "@/features/session/phone-field";
import { ResendButton } from "@/features/session/resend-button";
import { type SignInTarget, SignInError, useSession } from "@/features/session/session";
import { type StoryPhoto, useStoryPhotos } from "@/features/today/story-photos";
import { useIOSColors } from "@/lib/theme";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const FACE = 72;
/** Each face overlaps the one before by a third, ringed in the page background so they read as three. */
const OVERLAP = -FACE / 3;

/** Three of today's pandas, from the curated covers, as a sign-in sheet shows who is waiting. */
function Faces({ photos }: { photos: StoryPhoto[] }) {
  if (photos.length === 0) return <View style={{ height: FACE }} />;
  return (
    <View className="flex-row justify-center" accessible={false} importantForAccessibility="no-hide-descendants">
      {photos.map((photo, index) => (
        <View
          key={photo.pandaId}
          className="overflow-hidden rounded-full border-4 border-background bg-secondary"
          style={{ width: FACE + 8, height: FACE + 8, marginLeft: index === 0 ? 0 : OVERLAP, zIndex: photos.length - index }}
        >
          <PandaThumb pandaId={photo.pandaId} name={photo.name} photoUrl={photo.url} size={FACE} />
        </View>
      ))}
    </View>
  );
}

export default function SignInScreen() {
  const { scheme } = useIOSColors();
  const { requestCode, verifyCode, signInWithApple } = useSession();
  const photos = useStoryPhotos(localToday(), 3);
  // Mainland fans sign in by phone; email stays for those who registered with it.
  const [mode, setMode] = useState<"phone" | "email">("phone");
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
    setMode(next);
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
      <View className="gap-stack">
        <Faces photos={photos} />
        <Text variant="subheadline" className="text-center text-muted-foreground">
          {sentLabel ? `验证码已发到 ${sentLabel}` : "登录后，关注的、认识的熊猫，合集和去过的地点都存在你的账号里。"}
        </Text>
      </View>
      {!sentTo && appleAvailable ? (
        <View className="gap-row" pointerEvents={busy ? "none" : "auto"}>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.SIGN_IN}
            buttonStyle={
              scheme === "dark"
                ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE
                : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK
            }
            cornerRadius={999}
            style={{ height: 48, width: "100%" }}
            onPress={signInApple}
          />
          <View className="flex-row items-center gap-3 py-1">
            <View className="h-hairline flex-1 bg-border" />
            <Text variant="footnote" className="text-muted-foreground">
              {mode === "phone" ? "或使用手机号" : "或使用邮箱验证码"}
            </Text>
            <View className="h-hairline flex-1 bg-border" />
          </View>
        </View>
      ) : null}
      {sentTo ? (
        <Animated.View key="code" entering={PAGE_ENTER} className="gap-row">
          <TextField
            value={code}
            onChangeText={enterCode}
            placeholder="6 位验证码"
            accessibilityLabel="验证码"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            className="text-center tracking-widest tabular-nums"
            autoFocus
          />
          <Button onPress={() => void verify(code)} disabled={busy || code.length !== 6}>
            <Text>登录</Text>
          </Button>
          <ResendButton key={sentAt} sentAt={sentAt} disabled={busy} onPress={() => void resend()} />
          <Button variant="plain" onPress={() => setSentTo(null)} disabled={busy}>
            <Text>{"phone" in sentTo ? "换个手机号" : "换个邮箱"}</Text>
          </Button>
        </Animated.View>
      ) : (
        <View className="gap-row">
          {mode === "phone" ? (
            <PhoneField value={phone} onChangeText={setPhone} onSubmitEditing={submit} autoFocus={!appleAvailable} />
          ) : (
            <TextField
              value={email}
              onChangeText={setEmail}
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
          <Button onPress={() => void send()} disabled={busy || !ready}>
            <Text>获取验证码</Text>
          </Button>
          <Button variant="plain" onPress={() => switchMode(mode === "phone" ? "email" : "phone")} disabled={busy}>
            <Text>{mode === "phone" ? "用邮箱登录" : "用手机号登录"}</Text>
          </Button>
          {mode === "email" ? (
            <Text variant="footnote" className="px-inset text-center text-muted-foreground">
              已经用邮箱注册过？用邮箱登录后，可在「账号与数据」绑定手机号，以后两种方式都能登录同一个账号。
            </Text>
          ) : null}
        </View>
      )}
      {error ? (
        <Text variant="footnote" className="px-inset text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
      <SignInConsent />
    </Page>
  );
}
