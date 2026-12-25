import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";

import { Icon } from "@/components/icon";
import { Bell, Check, Eye, Heart } from "@/components/icons";
import { useStacked } from "@/components/grouped-list";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { track } from "@/features/analytics/analytics";
import { setFollowing, useFollowed } from "@/features/engagement/favorites";
import { guestSeenQueryOptions, setGuestFollowing, setGuestSeen } from "@/features/engagement/guest-store";
import { loadSeen, localToday, markSeen, seenIdsQueryKey, shortDay, unmarkSeen } from "@/features/engagement/seen";
import {
  handleFirstFollowPushDecision,
  shouldPromptAfterFirstFollow,
} from "@/features/notifications/first-follow-push-prompt";
import { FirstFollowPushPrompt } from "@/features/notifications/first-follow-push-prompt-sheet";
import { checkNativePushPermission, registerPushDeviceForAccount } from "@/features/notifications/push";
import { chooseMyPanda, useMyPanda } from "@/features/my-panda/store";
import { useSession } from "@/features/session/session";
import { selectionHaptic, successHaptic, tapHaptic } from "@/lib/haptics";
import { cn } from "@/lib/utils";

/** 关注 takes a little more of the row than 见过, as the primary action. */
const FOLLOW_FLEX = { flex: 1.3 } as const;
const SEEN_FLEX = { flex: 1 } as const;

/**
 * 选它做我的熊猫 under a panda's name, in the pink that belongs to it, then 关注 (the filled capsule, grey once
 * followed) and 见过. Signed-out fans store actions locally on the device and sync after sign-in.
 */
export function PandaActions({
  pandaId,
  slug,
  name,
  deceased = false,
}: {
  pandaId: string;
  slug: string;
  name: string;
  deceased?: boolean;
}) {
  const stacked = useStacked();
  const row = stacked ? "flex-row flex-wrap items-center gap-2.5" : "flex-row items-center gap-2.5";
  const fill = stacked ? undefined : FOLLOW_FLEX;
  const half = stacked ? undefined : SEEN_FLEX;
  const { state } = useSession();
  const followed = useFollowed();
  const mine = useMyPanda();
  const signedIn = state.status === "signedIn";
  const signedOut = state.status === "signedOut";
  const accountId = signedIn ? state.accountId : "";
  // Under the account's private key, so signing out or switching accounts drops it (see SessionProvider).
  const key = ["private", accountId, "seen", pandaId] as const;
  const queryClient = useQueryClient();
  // undefined while unknown or after a failed read, which keeps 见过 disabled.
  const remoteSeen = useQuery({ queryKey: key, queryFn: () => loadSeen(pandaId), enabled: signedIn });
  const guestSeenMap = useQuery({ ...guestSeenQueryOptions(), enabled: signedOut });
  const guestEntry = guestSeenMap.data?.[pandaId];
  const seen = signedIn
    ? remoteSeen.data
    : signedOut && guestSeenMap.data !== undefined
      ? guestEntry
        ? { seenOn: guestEntry.seenOn }
        : null
      : undefined;

  const toggleSeen = useMutation({
    mutationFn: async () => {
      const day = localToday();
      if (signedOut) {
        const next = await setGuestSeen(pandaId, seen ? null : day);
        const entry = next[pandaId];
        return entry ? { seenOn: entry.seenOn } : null;
      }
      const saved = seen ? await unmarkSeen(pandaId) : await markSeen(pandaId, day);
      if (!saved) throw new Error("Seen update failed");
      return seen ? null : { seenOn: day };
    },
    onSuccess: (record) => {
      // The success tap lands with the label change, once the save succeeds.
      if (record) successHaptic();
      else selectionHaptic();
      if (signedIn) {
        queryClient.setQueryData(key, record);
        void queryClient.invalidateQueries({ queryKey: seenIdsQueryKey(accountId) });
      }
    },
  });

  const following = followed?.has(pandaId) ?? false;
  const mountedRef = useRef(true);
  const promptedRef = useRef(false);
  const promptCheckPendingRef = useRef(false);
  const accountIdRef = useRef<string | null>(signedIn ? accountId : null);
  const [promptAccountId, setPromptAccountId] = useState<string | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    accountIdRef.current = signedIn ? accountId : null;
  }, [accountId, signedIn]);

  const maybePromptFirstFollowPush = (targetAccountId: string, followPromise: Promise<boolean>) => {
    if (promptedRef.current || promptCheckPendingRef.current || promptAccountId !== null) return;
    promptCheckPendingRef.current = true;
    void shouldPromptAfterFirstFollow({
      signedIn: true,
      followPromise,
      checkPermission: checkNativePushPermission,
    })
      .then((shouldPrompt) => {
        if (!shouldPrompt) return;
        if (!mountedRef.current || promptedRef.current || accountIdRef.current !== targetAccountId) return;
        setPromptAccountId(targetAccountId);
      })
      .finally(() => {
        promptCheckPendingRef.current = false;
      });
  };

  const resolvePrompt = (action: "enable" | "dismiss") => {
    if (promptedRef.current) return;
    promptedRef.current = true;
    const targetAccountId = promptAccountId;
    const canEnable = action === "enable" && signedIn && targetAccountId === accountId;
    handleFirstFollowPushDecision({
      action: canEnable ? "enable" : "dismiss",
      accountId: targetAccountId ?? accountId,
      close: () => {
        if (mountedRef.current) setPromptAccountId(null);
      },
      enablePush: registerPushDeviceForAccount,
    });
  };

  if (deceased) return null;

  const isMine = mine?.panda?.id === pandaId;
  return (
    <>
      <Pressable
        role="button"
        accessibilityLabel={isMine ? `${name}是你的熊猫，去首页看它` : `选${name}做我的熊猫`}
        disabled={mine === null}
        onPress={() => {
          if (isMine) {
            router.dismissTo("/");
            return;
          }
          successHaptic();
          chooseMyPanda({ id: pandaId, slug, name });
        }}
        className={cn("min-h-12 flex-row items-center justify-center gap-2 rounded-pill px-6 active:opacity-70", isMine ? "border-2 border-pink" : "bg-pink")}
        style={{ borderCurve: "continuous" }}
      >
        <Icon icon={isMine ? Check : Heart} size="subhead" color={isMine ? undefined : semantic.color.light.label} tone="label" strokeWidth={2.2} />
        <Text variant="headline" role="none" className={isMine ? undefined : "text-black"}>
          {isMine ? "它是你的熊猫" : "选它做我的熊猫"}
        </Text>
      </Pressable>
      <View className={row}>
        <Button
          variant="secondary"
          className="px-5"
          style={fill}
          disabled={(!signedIn && !signedOut) || followed === null}
          accessibilityLabel={following ? `已关注${name}，点按取消` : `关注${name}`}
          onPress={() => {
            tapHaptic();
            if (!signedIn && !signedOut) return;
            if (!following) track("panda_follow", { slug });
            if (signedIn) {
              const followPromise = setFollowing(state.accountId, pandaId, !following);
              if (!following) maybePromptFirstFollowPush(state.accountId, followPromise);
            } else {
              void setGuestFollowing(pandaId, !following);
            }
          }}
        >
          <Icon icon={Bell} size="subhead" tone="label" strokeWidth={2} />
          <Text className="text-body font-semibold">{following ? "已关注" : "关注"}</Text>
        </Button>
        <Button
          variant="secondary"
          className="px-4"
          style={half}
          disabled={(!signedIn && !signedOut) || toggleSeen.isPending || seen === undefined}
          accessibilityLabel={seen ? `${seen.seenOn ? shortDay(seen.seenOn) : ""}见过${name}，点按取消` : `记下见过${name}`}
          onPress={() => toggleSeen.mutate()}
        >
          <Icon icon={Eye} size="subhead" tone="label" strokeWidth={2} />
          <Text className="text-body font-semibold" numberOfLines={1}>
            {seen ? `见过${seen.seenOn ? `　${shortDay(seen.seenOn)}` : ""}` : "见过"}
          </Text>
        </Button>
      </View>
      <FirstFollowPushPrompt
        visible={signedIn && promptAccountId === accountId}
        pandaName={name}
        onEnable={() => resolvePrompt("enable")}
        onDismiss={() => resolvePrompt("dismiss")}
      />
    </>
  );
}
