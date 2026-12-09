import { useState } from "react";
import { Pressable, View } from "react-native";
import Animated from "react-native-reanimated";

import { ListSection } from "@/components/grouped-list";
import { TextField } from "@/components/text-field";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import { rejectedCodeMessage } from "@/features/session/otp";
import { maskedPhone, toMainlandE164 } from "@/features/session/phone";
import { PhoneField } from "@/features/session/phone-field";
import { ResendButton } from "@/features/session/resend-button";
import {
  SignInMethodError,
  requestPhoneBind,
  unbindPhone,
  verifyPhoneBind,
} from "@/features/session/sign-in-methods";
import { HAIRLINE } from "@/lib/surface";

function MethodRow({
  label,
  value,
  action,
  onAction,
  disabled,
  last,
}: {
  label: string;
  value: string | null;
  action?: { label: string; tone: "tint" | "destructive" };
  onAction?: () => void;
  disabled?: boolean;
  last?: boolean;
}) {
  return (
    <View>
      <View className="min-h-11 flex-row items-center gap-3 px-4 py-3">
        <Text variant="body" className="w-14">
          {label}
        </Text>
        <Text variant="body" className="min-w-0 flex-1 text-muted-foreground" numberOfLines={1}>
          {value ?? "未绑定"}
        </Text>
        {action ? (
          <Pressable
            role="button"
            accessibilityLabel={`${action.label}${label}`}
            onPress={onAction}
            disabled={disabled}
            hitSlop={8}
            className={disabled ? "opacity-50" : undefined}
          >
            <Text variant="body" className={action.tone === "tint" ? "text-primary" : "text-destructive"}>
              {action.label}
            </Text>
          </Pressable>
        ) : null}
      </View>
      {last ? null : <View className="ml-4 bg-border" style={{ height: HAIRLINE }} />}
    </View>
  );
}

/** Binds a mainland phone to this account: a code to the new number, then the phone signs in here too. */
function BindPhoneCard({ onDone }: { onDone: () => void }) {
  const [phone, setPhone] = useState("");
  const [code, setCode] = useState("");
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [sentAt, setSentAt] = useState(0);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const target = toMainlandE164(phone);

  async function run(work: () => Promise<void>) {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught) {
      if (caught instanceof SignInMethodError && caught.codeRejected) {
        setError(rejectedCodeMessage(sentAt, Date.now()));
        setCode("");
      } else {
        setError(caught instanceof SignInMethodError ? caught.message : "没能完成，请稍后再试。");
      }
    } finally {
      setBusy(false);
    }
  }

  const send = (to: string) =>
    run(async () => {
      await requestPhoneBind(to);
      setSentTo(to);
      setSentAt(Date.now());
      setCode("");
    });

  const bind = (entered: string) =>
    run(async () => {
      await verifyPhoneBind(sentTo!, entered);
      onDone();
    });

  function enterCode(value: string) {
    const digits = value.replace(/\D/g, "").slice(0, 6);
    setCode(digits);
    if (digits.length === 6 && digits !== code && !busy) void bind(digits);
  }

  return (
    <Animated.View entering={PAGE_ENTER} className="gap-row rounded-card bg-card p-stack" style={{ borderCurve: "continuous" }}>
      <View className="gap-hair-gap">
        <Text variant="headline" role="heading">
          绑定手机号
        </Text>
        <Text variant="subheadline" className="text-muted-foreground">
          {sentTo ? `验证码已发到 ${maskedPhone(sentTo)}` : "绑定后可以用手机号登录这个账号。只支持中国大陆手机号。"}
        </Text>
      </View>
      {sentTo ? (
        <>
          <TextField
            value={code}
            onChangeText={enterCode}
            placeholder="6 位验证码"
            accessibilityLabel="手机验证码"
            keyboardType="number-pad"
            textContentType="oneTimeCode"
            autoComplete="one-time-code"
            className="bg-secondary text-center tracking-widest tabular-nums"
            autoFocus
          />
          <Button onPress={() => void bind(code)} disabled={busy || code.length !== 6}>
            <Text>绑定</Text>
          </Button>
          <ResendButton key={sentAt} sentAt={sentAt} disabled={busy} onPress={() => void send(sentTo)} />
        </>
      ) : (
        <>
          <PhoneField
            value={phone}
            onChangeText={setPhone}
            onSubmitEditing={() => {
              if (target && !busy) void send(target);
            }}
            className="bg-secondary"
            autoFocus
          />
          <Button onPress={() => target && void send(target)} disabled={busy || !target}>
            <Text>获取验证码</Text>
          </Button>
        </>
      )}
      <Button variant="plain" onPress={onDone} disabled={busy}>
        <Text>取消</Text>
      </Button>
      {error ? (
        <Text variant="footnote" className="text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </Animated.View>
  );
}

/**
 * 登录方式 on 账号与数据: the phone and email this account signs in with. Supabase Auth keeps both on one user,
 * so binding never makes a second account, and the last remaining method cannot be removed.
 */
export function SignInMethodsSection({ email, phone }: { email: string | null; phone: string | null }) {
  const [binding, setBinding] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // Email is the other method today; Supabase refuses to unlink the last identity either way.
  const canUnbindPhone = phone !== null && email !== null;

  async function unbind() {
    setBusy(true);
    setError(null);
    try {
      await unbindPhone();
    } catch (caught) {
      setError(caught instanceof SignInMethodError ? caught.message : "没能完成，请稍后再试。");
    } finally {
      setBusy(false);
    }
  }

  return (
    <View className="gap-row">
      <ListSection
        title="登录方式"
        footer={phone && email ? "至少保留一种登录方式。两种都绑定后，用哪一种都能登录同一个账号。" : undefined}
      >
        <MethodRow
          label="手机号"
          value={phone ? maskedPhone(phone) : null}
          action={
            phone
              ? canUnbindPhone
                ? { label: "解绑", tone: "destructive" }
                : undefined
              : binding
                ? undefined
                : { label: "绑定", tone: "tint" }
          }
          onAction={phone ? () => void unbind() : () => setBinding(true)}
          disabled={busy}
        />
        <MethodRow label="邮箱" value={email} last />
      </ListSection>
      {binding && !phone ? <BindPhoneCard onDone={() => setBinding(false)} /> : null}
      {error ? (
        <Text variant="footnote" className="px-inset text-destructive" accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
