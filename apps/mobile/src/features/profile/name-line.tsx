import { router } from "expo-router";
import { useState } from "react";
import { Pressable, TextInput, View } from "react-native";

import { Icon } from "@/components/icon";
import { Pencil } from "@/components/icons";
import { StageButton } from "@/components/stage-button";
import { Text } from "@/components/ui/text";
import { semantic } from "@/design/tokens";
import { NICKNAME_MAX, displayName, useProfile } from "@/features/profile/profile";
import { useSession } from "@/features/session/session";
import { successHaptic } from "@/lib/haptics";

/** Whose page it is, on the dark stage: the fan's name, which can be changed here, or the way to an account. */
export function NameLine() {
  const { state } = useSession();
  const { profile, rename } = useProfile();
  const [draft, setDraft] = useState<string | null>(null);
  const [status, setStatus] = useState<"idle" | "saving" | "failed">("idle");

  if (state.status === "unavailable") {
    return (
      <Text variant="body" className="text-on-media">
        账号暂时不可用，请稍后再试。
      </Text>
    );
  }
  if (state.status === "signedOut") {
    return (
      <View className="flex-row flex-wrap items-center justify-between gap-row">
        <Text variant="body" className="min-w-0 flex-1 text-on-media">
          记录只在这台手机上。登录后，关注的、见过的和去过的，换了手机也在。
        </Text>
        <StageButton label="登录" onPress={() => router.push("/sign-in")} />
      </View>
    );
  }
  // Holds the line while the name is on its way.
  if (state.status === "loading" || !profile) return <View className="min-h-11" accessibilityLabel="正在加载" />;

  if (draft === null) {
    return (
      <View className="flex-row items-center gap-stack-tight">
        <Text variant="headline" className="shrink text-on-media" numberOfLines={1}>
          {displayName(profile, state.email)}
        </Text>
        <Pressable role="button" accessibilityLabel="改名字" onPress={() => setDraft(profile.nickname)} className="size-11 items-center justify-center active:opacity-60">
          <Icon icon={Pencil} size="subhead" tone="onMedia" />
        </Pressable>
      </View>
    );
  }

  async function save(nickname: string) {
    setStatus("saving");
    // Without a network the request throws instead of answering.
    const saved = await rename(nickname).catch(() => false);
    setStatus(saved ? "idle" : "failed");
    if (!saved) return;
    successHaptic();
    setDraft(null);
  }

  return (
    <View className="gap-row">
      <TextInput
        value={draft}
        onChangeText={(value) => setDraft(value.slice(0, NICKNAME_MAX))}
        placeholder="名字"
        placeholderTextColor={semantic.color.dark.secondaryLabel}
        accessibilityLabel="名字"
        autoFocus
        maxFontSizeMultiplier={2}
        className="h-12 rounded-control bg-on-media/15 px-inset text-body text-on-media"
        style={{ borderCurve: "continuous" }}
      />
      <View className="flex-row gap-stack-tight">
        <StageButton label="保存" primary disabled={status === "saving" || draft.trim() === ""} onPress={() => void save(draft)} />
        <StageButton
          label="取消"
          onPress={() => {
            setStatus("idle");
            setDraft(null);
          }}
        />
      </View>
      {status === "failed" ? (
        <Text variant="body" className="text-on-media" aria-live="polite">
          没能保存，请再试一次。
        </Text>
      ) : null}
    </View>
  );
}
