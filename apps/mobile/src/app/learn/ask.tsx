import { useQuery, useQueryClient } from "@tanstack/react-query";
import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { useRef, useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Note, Words } from "@/components/words";
import { type AskAnswer, AskError, type AskFailure, type AskLink, FAILURE_COPY, QUESTION_LIMIT, STARTERS, appHref, askPanda, askStatusQueryOptions, canSend, closesToday, questionLength, referenceUrl, sourceDetail } from "@/features/ask/ask";
import { useAccount } from "@/features/session/account";
import { useSession } from "@/features/session/session";
import { successHaptic, tapHaptic } from "@/lib/haptics";

interface Exchange {
  id: number;
  question: string;
  answer: AskAnswer | null;
}

function Source({ link }: { link: AskLink }) {
  const href = appHref(link.appPath);
  const outside = link.references.map((reference) => referenceUrl(reference.url)).find((url) => url !== null);
  if (href) return <Words label={link.title} detail={sourceDetail(link)} href={href as Href} />;
  return outside ? <Words label={link.title} detail={sourceDetail(link)} onPress={() => void WebBrowser.openBrowserAsync(outside)} /> : null;
}

function Conversation({ accountId, remaining, enabled }: { accountId: string; remaining: number; enabled: boolean }) {
  const queryClient = useQueryClient();
  const [draft, setDraft] = useState("");
  const [exchanges, setExchanges] = useState<Exchange[]>([]);
  const [failure, setFailure] = useState<AskFailure | null>(null);
  const next = useRef(1);
  const busy = exchanges.some(({ answer }) => answer === null);
  const closed = failure && closesToday(failure) ? failure : !enabled ? "disabled" : remaining === 0 ? "quotaExhausted" : null;

  async function send(text: string) {
    if (!canSend(text) || busy) return;
    tapHaptic();
    const id = next.current++;
    setFailure(null);
    setDraft("");
    setExchanges((list) => [{ id, question: text.trim(), answer: null }, ...list]);
    try {
      const answer = await askPanda(text);
      setExchanges((list) => list.map((item) => (item.id === id ? { ...item, answer } : item)));
      const { queryKey } = askStatusQueryOptions(accountId);
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, (current) => (current ? { ...current, remainingToday: answer.remainingToday } : current));
      if (answer.kind === "answer") successHaptic();
    } catch (error) {
      // The words go back to the fan.
      setExchanges((list) => list.filter((item) => item.id !== id));
      setDraft(text);
      setFailure(error instanceof AskError ? error.failure : "failed");
    }
  }

  return (
    <>
      {closed ? (
        <Text variant="headline" accessibilityLiveRegion="polite">{FAILURE_COPY[closed]}</Text>
      ) : (
        <>
          <TextField value={draft} onChangeText={setDraft} placeholder="想问什么" accessibilityLabel="你的问题" multiline editable={!busy} submitBehavior="blurAndSubmit" onSubmitEditing={() => void send(draft)} />
          <View className="pt-4">
            <Words main label="问" disabled={!canSend(draft) || busy} onPress={() => void send(draft)} />
          </View>
          <Text className="pt-3">{questionLength(draft) > QUESTION_LIMIT ? `太长了，最多 ${QUESTION_LIMIT} 字。` : `今天还能问 ${remaining} 次。`}</Text>
          {failure ? <Text accessibilityLiveRegion="polite">{FAILURE_COPY[failure]}</Text> : null}
        </>
      )}
      {exchanges.length === 0 && !closed ? (
        <View className="pt-8">
          {STARTERS.map((question) => <Words key={question} label={question} onPress={() => void send(question)} />)}
        </View>
      ) : null}
      {exchanges.map(({ id, question, answer }) => (
        <View key={id} className="pt-10" accessibilityLiveRegion="polite">
          <Text variant="title">{question}</Text>
          <Text variant="readingBody" selectable className="pt-2">{answer?.text ?? "正在翻资料"}</Text>
          {answer?.links.map((link) => <Source key={link.appPath} link={link} />)}
        </View>
      ))}
      <Text variant="footnote" className="pt-10">回答是电脑照着这里的文章和资料写的，可能说错，出处里的话才算数。问过的话不会留下来。</Text>
    </>
  );
}

export default function AskScreen() {
  const { state } = useSession();
  const { accountId } = useAccount();
  const { data, isError, refetch } = useQuery({ ...askStatusQueryOptions(accountId ?? ""), enabled: accountId !== null });
  return (
    <Page title="问一个问题" keyboardShouldPersistTaps="handled" keyboardDismissMode="interactive">
      {state.status === "signedOut" ? (
        <Note action="登录" onAction={() => router.push("/sign-in")}>登录后就能问，每天 20 次。</Note>
      ) : state.status === "unavailable" || (!data && isError) ? (
        <LoadFailed message="现在问不了，稍后再试。" onRetry={() => void refetch()} />
      ) : data && accountId ? (
        <Conversation accountId={accountId} remaining={data.remainingToday} enabled={data.enabled} />
      ) : null}
    </Page>
  );
}
