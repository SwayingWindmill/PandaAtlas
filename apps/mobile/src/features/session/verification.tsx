import { useEffect, useState } from "react";
import { View } from "react-native";

import { Icon } from "@/components/icon";
import { ShieldCheck } from "@/components/icons";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { type AuthProvider, isAppleSignInAvailable } from "@/features/session/apple-auth";
import { maskedPhone } from "@/features/session/phone";
import { type SignInTarget, useSession } from "@/features/session/session";
import { supabase } from "@/lib/supabase";

const CODE_LENGTH = 6;

function sendMessage(error: { status?: number; code?: string; message: string }): string {
  // The Send SMS hook words its refusals in Chinese; show them as they are.
  if (/\p{Script=Han}/u.test(error.message)) return error.message;
  if (error.status === 429 || error.code?.startsWith("over_")) {
    return "发送太频繁了，请稍后再试。";
  }
  return "暂时没能发送验证码，请稍后再试。";
}

function verifyMessage(error: { status?: number; code?: string }): string {
  if (error.code === "otp_expired") return "验证码不对或已过期，请检查或重新发送。";
  if (error.status === 429 || error.code?.startsWith("over_")) {
    return "操作太频繁了，请稍后再试。";
  }
  return "暂时没能验证，请稍后再试。";
}

/** The shield over the title, as iOS opens a security sheet: one bare glyph, no disc behind it. */
function Header({ title, children }: { title: string; children: string }) {
  return (
    <View className="items-center gap-stack-tight">
      <Icon icon={ShieldCheck} size={40} tone="tint" strokeWidth={1.5} />
      <Text variant="title" className="text-center">
        {title}
      </Text>
      <Text variant="subheadline" className="text-center text-muted-foreground">
        {children}
      </Text>
    </View>
  );
}

/**
 * Re-verifies the signed-in fan with Apple ID or a fresh email or SMS code before sensitive account actions.
 * Sending is strictly user-initiated on button press so mounting the card never prompts or mails on its own.
 */
export function Verification({
  email,
  phone = null,
  authProvider = "email",
  onVerified,
}: {
  email: string | null;
  phone?: string | null;
  authProvider?: AuthProvider;
  onVerified: () => void;
}) {
  // Email stays the default channel; a fan with only a phone gets the code by SMS.
  const channel: SignInTarget | null = email ? { email } : phone ? { phone: `+${phone.replace(/^\+/, "")}` } : null;
  const address = email ?? (phone ? maskedPhone(phone) : null);
  const noun = email ? "邮箱" : "手机";
  const { reauthenticateWithApple } = useSession();
  const [appleAvailable, setAppleAvailable] = useState<boolean | null>(null);
  const [useEmailFallback, setUseEmailFallback] = useState(false);
  const [sent, setSent] = useState(false);
  const [code, setCode] = useState("");
  const [sending, setSending] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (authProvider !== "apple") return;
    let active = true;
    void isAppleSignInAvailable().then((available) => {
      if (active) setAppleAvailable(available);
    });
    return () => {
      active = false;
    };
  }, [authProvider]);

  async function verifyApple() {
    if (verifying) return;
    setVerifying(true);
    setError(null);
    try {
      const outcome = await reauthenticateWithApple();
      if (outcome === "verified") onVerified();
    } catch {
      setError("没能完成 Apple 验证，请稍后再试。");
    } finally {
      setVerifying(false);
    }
  }

  async function send() {
    if (!channel || sending || verifying) return;
    setSending(true);
    setError(null);
    try {
      const { error: sendError } = await supabase.auth.signInWithOtp({
        ...channel,
        options: { shouldCreateUser: false },
      });
      if (sendError) {
        setError(sendMessage(sendError));
        return;
      }
      setSent(true);
      setCode("");
    } catch {
      setError("暂时没能发送验证码，请稍后再试。");
    } finally {
      setSending(false);
    }
  }

  async function verify() {
    if (!channel || code.length !== CODE_LENGTH || verifying || sending) return;
    setVerifying(true);
    setError(null);
    try {
      const { error: verifyError } = await supabase.auth.verifyOtp(
        "phone" in channel
          ? { phone: channel.phone, token: code, type: "sms" }
          : { email: channel.email, token: code, type: "email" },
      );
      if (verifyError) {
        setError(verifyMessage(verifyError));
        return;
      }
      onVerified();
    } catch {
      setError("暂时没能验证，请稍后再试。");
    } finally {
      setVerifying(false);
    }
  }

  if (authProvider === "apple" && appleAvailable === null) return null;

  const appleMode = authProvider === "apple" && appleAvailable === true && !useEmailFallback;

  if (appleMode) {
    return (
      <View className="gap-stack rounded-card bg-card p-stack" style={{ borderCurve: "continuous" }}>
        <Header title="先验证是你本人">导出数据和注销账号前，需要通过 Apple ID 确认是你本人。</Header>
        <Button onPress={() => void verifyApple()} disabled={verifying}>
          <Text>通过 Apple 再次验证</Text>
        </Button>
        {email ? (
          <Button
            variant="plain"
            onPress={() => {
              setError(null);
              setUseEmailFallback(true);
            }}
            disabled={verifying}
          >
            <Text>改用邮箱验证码</Text>
          </Button>
        ) : null}
        {error ? (
          <Text variant="footnote" className="text-center text-destructive" accessibilityLiveRegion="polite">
            {error}
          </Text>
        ) : null}
      </View>
    );
  }

  return (
    <View className="gap-stack rounded-card bg-card p-stack" style={{ borderCurve: "continuous" }}>
      <Header title="先验证是你本人">
        {sent && address
          ? `验证码已发到 ${address}，输入 6 位验证码后继续。`
          : address
            ? `导出数据和注销账号前，需要向 ${address} 发送验证码确认是你本人。`
            : "导出数据和注销账号前，需要先用登录邮箱完成一次验证码确认。"}
      </Header>
      {sent && channel ? (
        <View className="gap-row">
          <TextField
            value={code}
            onChangeText={(value) => setCode(value.replace(/\D/g, "").slice(0, CODE_LENGTH))}
            placeholder="6 位验证码"
            accessibilityLabel={`${noun}验证码`}
            inputMode="numeric"
            keyboardType="number-pad"
            autoComplete="one-time-code"
            textContentType="oneTimeCode"
            className="bg-secondary text-center tracking-widest tabular-nums"
          />
          <Button onPress={() => void verify()} disabled={code.length !== CODE_LENGTH || verifying || sending}>
            <Text>验证</Text>
          </Button>
          <Button variant="plain" onPress={() => void send()} disabled={sending || verifying}>
            <Text>重新发送验证码</Text>
          </Button>
        </View>
      ) : (
        <Button onPress={() => void send()} disabled={!channel || sending}>
          <Text>发送验证码</Text>
        </Button>
      )}
      {error ? (
        <Text variant="footnote" className="text-center text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
