import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { type Href, router } from "expo-router";
import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Linking, Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Note, OnOff, Part, Words } from "@/components/words";
import {
  inboxQueryKey,
  inboxQueryOptions,
  markAllRead,
  markRead,
  preferencesQueryKey,
  preferencesQueryOptions,
  savePreference,
} from "@/features/notifications/inbox";
import { type Message, type Preference, type PreferenceRow, messageTime, messageView, preferenceRows, unreadCount } from "@/features/notifications/notifications";
import { type PushPermissionState, checkNativePushPermission, registerPushDeviceForAccount } from "@/features/notifications/push";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { useAccount } from "@/features/session/account";
import { useSession } from "@/features/session/session";
import { failedWithoutData } from "@/lib/query-failed";

/** "生日提醒，手机推送" is the switch 手机推送 under 生日提醒. */
function byKind(rows: readonly PreferenceRow[]): [string, { row: PreferenceRow; channel: string }[]][] {
  const kinds = new Map<string, { row: PreferenceRow; channel: string }[]>();
  for (const row of rows) {
    const [kind = row.label, channel = row.label] = row.label.split("，");
    kinds.set(kind, [...(kinds.get(kind) ?? []), { row, channel }]);
  }
  return [...kinds];
}

/** Whether the phone lets notifications through; `ask` shows the system's question. */
function usePushPermission(accountId: string | null) {
  const [permission, setPermission] = useState<PushPermissionState>("unsupported");
  const settle = useCallback(
    (next: PushPermissionState) => {
      setPermission(next);
      if (next === "granted" && accountId) void registerPushDeviceForAccount(accountId, { promptPermission: false });
    },
    [accountId],
  );
  useEffect(() => {
    if (!accountId) return;
    let here = true;
    const check = () => void checkNativePushPermission().then((next) => here && settle(next));
    check();
    const subscription = AppState.addEventListener("change", (state) => state === "active" && check());
    return () => {
      here = false;
      subscription.remove();
    };
  }, [accountId, settle]);
  const ask = () => {
    if (!accountId) return;
    void registerPushDeviceForAccount(accountId, { promptPermission: true }).then(checkNativePushPermission).then(settle);
  };
  return { permission, ask };
}

export default function NotificationsScreen() {
  const { state: session } = useSession();
  const { accountId, unavailable } = useAccount();
  const queryClient = useQueryClient();
  const enabled = accountId !== null;
  const inboxKey = inboxQueryKey(accountId ?? "");
  const inbox = useQuery({ ...inboxQueryOptions(accountId ?? ""), enabled });
  const stored = useQuery({ ...preferencesQueryOptions(accountId ?? ""), enabled });
  const { data: index } = useQuery(pandaIndexQueryOptions());
  const pandas = useMemo(() => new Map(index?.map((panda) => [panda.id, panda])), [index]);
  const { permission, ask } = usePushPermission(accountId);

  const change = async (edit: (message: Message) => Message) => {
    await queryClient.cancelQueries({ queryKey: inboxKey });
    queryClient.setQueryData<Message[]>(inboxKey, (current) => current?.map(edit));
  };
  const readOne = useMutation({
    mutationFn: (message: Message) => markRead(message.messageId),
    onSuccess: (updated) => change((item) => (item.messageId === updated.messageId ? updated : item)),
  });
  const readEvery = useMutation({
    mutationFn: markAllRead,
    onSuccess: () => {
      const now = new Date().toISOString();
      return change((item) => (item.readAt === null ? { ...item, readAt: now } : item));
    },
  });
  const save = useMutation({
    mutationFn: savePreference,
    onSuccess: async (saved) => {
      const queryKey = preferencesQueryKey(accountId ?? "");
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData<Preference[]>(queryKey, (current) =>
        current?.map((item) => (item.category === saved.category && item.channel === saved.channel ? saved : item)),
      );
    },
  });

  if (session.status === "signedOut") {
    return (
      <Page title="通知">
        <Note action="登录" onAction={() => router.push("/sign-in")}>
          登录后，关注的熊猫过生日、有新消息，都会告诉你。
        </Note>
      </Page>
    );
  }
  if (unavailable || failedWithoutData(inbox) || failedWithoutData(stored)) {
    return (
      <Page title="通知">
        <LoadFailed message="通知暂时打不开。" onRetry={() => void Promise.all([inbox.refetch(), stored.refetch()])} />
      </Page>
    );
  }
  const messages = inbox.data;
  const unread = messages ? unreadCount(messages) : 0;

  function open(message: Message, href: Href | null) {
    if (message.readAt === null) readOne.mutate(message);
    if (href && href !== "/notifications") router.push(href);
  }

  return (
    <Page title="通知">
      {messages?.length === 0 ? <Text variant="headline">还没有通知。在一只熊猫的故事下面关注它，有消息会写在这里。</Text> : null}
      {messages?.map((message) => {
        const { title, detail, href } = messageView(message, (id) => pandas.get(id)?.name ?? null, (id) => pandas.get(id)?.slug ?? null);
        const isNew = message.readAt === null;
        return (
          <Pressable
            key={message.messageId}
            role={href ? "link" : "button"}
            accessibilityLabel={`${isNew ? "没读过，" : ""}${title}${detail ? `，${detail}` : ""}`}
            onPress={() => open(message, href)}
            className="pb-6 active:opacity-60"
          >
            <Text variant={isNew ? "title" : "headline"}>{title}</Text>
            {detail ? <Text>{detail}</Text> : null}
            <Text variant="footnote" className="tabular-nums text-muted-foreground">
              {messageTime(message.createdAt)}
            </Text>
          </Pressable>
        );
      })}
      {unread > 0 ? <Words label="都读过了" onPress={() => readEvery.mutate()} /> : null}
      {readOne.isError || readEvery.isError ? <Text>没记下来，再试一次。</Text> : null}

      {stored.data ? (
        <Part title="想收到什么">
          {permission === "promptable" ? <Words main label="让手机提醒我" onPress={ask} /> : null}
          {permission === "denied" ? <Words label="去系统设置里打开通知" onPress={() => void Linking.openSettings()} /> : null}
          {byKind(preferenceRows(stored.data)).map(([kind, rows]) => (
            <View key={kind} className="pt-5">
              <Text className="text-muted-foreground">{kind}</Text>
              {rows.map(({ row, channel }) => (
                <OnOff
                  key={row.channel}
                  label={channel}
                  said={`${kind}，${channel}`}
                  on={row.enabled}
                  onChange={(on) => {
                    save.mutate({ category: row.category, channel: row.channel, enabled: on });
                    if (on && row.channel === "push") ask();
                  }}
                />
              ))}
            </View>
          ))}
          {save.isError ? <Text>没存下来，再试一次。</Text> : null}
        </Part>
      ) : null}
    </Page>
  );
}
