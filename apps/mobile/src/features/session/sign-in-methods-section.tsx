import { useState } from "react";
import { View } from "react-native";

import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { rejectedCodeMessage } from "@/features/session/otp";
import { maskedPhone, toMainlandE164 } from "@/features/session/phone";
import { PhoneField } from "@/features/session/phone-field";
import { usePhoneSignIn } from "@/features/session/phone-sign-in";
import { ResendButton } from "@/features/session/resend-button";
import {
  SignInMethodError,
  requestPhoneBind,
  unbindPhone,
  verifyPhoneBind,
} from "@/features/session/sign-in-methods";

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
    <View className="gap-3">
      <Text>
          {sentTo ? `验证码已发到 ${maskedPhone(sentTo)}` : "加上以后可以用它登录。只支持中国大陆的手机号。"}
        </Text>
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
            className="tracking-widest tabular-nums"
            autoFocus
          />
          <Words main label="绑定" onPress={() => void bind(code)} disabled={busy || code.length !== 6} />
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
           
            autoFocus
          />
          <Words main label="获取验证码" onPress={() => target && void send(target)} disabled={busy || !target} />
        </>
      )}
      <Words label="取消" onPress={onDone} disabled={busy} />
      {error ? (
        <Text accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}

/**
 * 登录方式 on 账号与数据: the phone and email this account signs in with. Supabase Auth keeps both on one user,
 * so binding never makes a second account, and the last remaining method cannot be removed.
 */
export function SignInMethodsSection({ email, phone }: { email: string | null; phone: string | null }) {
  const byPhone = usePhoneSignIn();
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
    <View className="gap-3">
      {phone || byPhone ? <Text variant="headline">{phone ? `手机号 ${maskedPhone(phone)}` : "还没有加手机号"}</Text> : null}
      {email ? <Text variant="headline">{`邮箱 ${email}`}</Text> : null}
      {canUnbindPhone ? <Words label="去掉手机号" onPress={() => void unbind()} disabled={busy} /> : null}
      {byPhone && !phone && !binding ? <Words label="加上手机号" onPress={() => setBinding(true)} /> : null}
      {binding && !phone ? <BindPhoneCard onDone={() => setBinding(false)} /> : null}
      {error ? (
        <Text accessibilityLiveRegion="polite">
          {error}
        </Text>
      ) : null}
    </View>
  );
}
