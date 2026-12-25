import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { View } from "react-native";

import { Bell, Check, Eye, Heart } from "@/components/icons";
import { StageButton } from "@/components/stage-button";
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

/**
 * 选它做我的熊猫 on a panda's stage, in the pink that belongs to it, then 关注 and 见过. Only a panda recorded as
 * alive can be chosen. Signed-out fans store actions locally on the device and sync after sign-in.
 */
export function PandaActions({
  pandaId,
  slug,
  name,
  alive,
}: {
  pandaId: string;
  slug: string;
  name: string;
  alive: boolean;
}) {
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

  const isMine = mine?.panda?.id === pandaId;
  return (
    <>
      <View className="flex-row flex-wrap gap-row">
        {alive ? (
          <StageButton
            primary={!isMine}
            ringed={isMine}
            icon={isMine ? Check : Heart}
            label={isMine ? "它是你的熊猫" : "选它做我的熊猫"}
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
          />
        ) : null}
        <StageButton
          icon={following ? Check : Bell}
          label={following ? "已关注" : "关注"}
          accessibilityLabel={following ? `已关注${name}，点按取消` : `关注${name}`}
          disabled={(!signedIn && !signedOut) || followed === null}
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
        />
        <StageButton
          icon={seen ? Check : Eye}
          label={seen ? `见过${seen.seenOn ? `　${shortDay(seen.seenOn)}` : ""}` : "见过"}
          accessibilityLabel={seen ? `${seen.seenOn ? shortDay(seen.seenOn) : ""}见过${name}，点按取消` : `记下见过${name}`}
          disabled={(!signedIn && !signedOut) || toggleSeen.isPending || seen === undefined}
          onPress={() => toggleSeen.mutate()}
        />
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
