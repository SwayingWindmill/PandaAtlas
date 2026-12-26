import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page, goBack } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Note, Words } from "@/components/words";
import { type CorrectionDraft, EMPTY_DRAFT, LIMITS, TOPICS, buildSubmission, draftProblem } from "@/features/corrections/correction";
import { type CorrectionTarget, correctionTargetQueryOptions, submitCorrection } from "@/features/corrections/submissions";
import { localToday } from "@/features/engagement/seen";
import { useSession } from "@/features/session/session";

function Form({ target }: { target: CorrectionTarget }) {
  const [draft, setDraft] = useState<CorrectionDraft>(EMPTY_DRAFT);
  // What is missing shows once the fan has tried to send, and follows the draft from then on.
  const [tried, setTried] = useState(false);
  const [status, setStatus] = useState<"writing" | "sending" | "sent" | "failed">("writing");
  const set = (part: Partial<CorrectionDraft>) => setDraft((current) => ({ ...current, ...part }));
  const problem = tried ? draftProblem(draft) : null;

  async function send() {
    setTried(true);
    if (draftProblem(draft)) return;
    setStatus("sending");
    try {
      await submitCorrection(buildSubmission(draft, target, localToday(new Date())));
      setStatus("sent");
    } catch {
      setStatus("failed");
    }
  }

  if (status === "sent") {
    return <Note action={`回到${target.name}`} onAction={goBack}>收到了，谢谢你。我们核对后，结果会写在「我指出的错误」里。</Note>;
  }
  return (
    <>
      <View role="radiogroup" accessibilityLabel="哪里不对" className="flex-row flex-wrap gap-x-6">
        {TOPICS.map(({ fieldKey, label }) => <Words key={fieldKey} label={label} chosen={draft.topic === fieldKey} onPress={() => set({ topic: fieldKey })} />)}
      </View>
      <View className="gap-6 pt-6">
        <TextField value={draft.value} onChangeText={(value) => set({ value: value.slice(0, LIMITS.value) })} placeholder="应该是什么" accessibilityLabel="应该是什么" multiline />
        <TextField value={draft.sourceTitle} onChangeText={(text) => set({ sourceTitle: text.slice(0, LIMITS.sourceTitle) })} placeholder="你在哪里看到的" accessibilityLabel="你在哪里看到的" />
        <TextField value={draft.locator} onChangeText={(text) => set({ locator: text.slice(0, LIMITS.locator) })} placeholder="网址，或书名和页码" accessibilityLabel="网址，或书名和页码" autoCapitalize="none" autoCorrect={false} inputMode="url" />
        {problem ?? (status === "failed" ? "没送到，再试一次。" : null) ? <Text accessibilityLiveRegion="polite">{problem ?? "没送到，再试一次。"}</Text> : null}
        <Words main label="告诉你们" disabled={status === "sending"} onPress={() => void send()} />
      </View>
    </>
  );
}

export default function CorrectScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { state } = useSession();
  const { data: target, isError, refetch } = useQuery(correctionTargetQueryOptions(slug));
  return (
    <Page title={target ? `${target.name}哪里写错了？` : "哪里写错了？"} keyboardShouldPersistTaps="handled">
      {state.status === "signedOut" ? (
        <Note action="登录" onAction={() => router.push("/sign-in")}>登录后就能告诉我们，核对的结果会回给你。</Note>
      ) : state.status === "unavailable" || (!target && isError) ? (
        <LoadFailed message="现在写不了，稍后再试。" onRetry={() => void refetch()} />
      ) : target && state.status === "signedIn" ? (
        <Form target={target} />
      ) : null}
    </Page>
  );
}
