import { useEffect, useState } from "react";

import { Words } from "@/components/words";
import { secondsUntilResend } from "@/features/session/otp";

/** 重新发送验证码, after the minute Supabase makes a fan wait between two codes. */
export function ResendButton({ sentAt, disabled, onPress }: { sentAt: number; disabled: boolean; onPress: () => void }) {
  const [now, setNow] = useState(Date.now);
  const left = secondsUntilResend(sentAt, now);
  useEffect(() => {
    if (left === 0) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [left]);
  return (
    <Words label={left > 0 ? `${left} 秒后可重新发送` : "重新发送验证码"} onPress={onPress} disabled={disabled || left > 0} />
  );
}
