import { Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Icon } from "@/components/icon";
import { Bell } from "@/components/icons";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { PAGE_COLUMN } from "@/lib/surface";

/**
 * One-time bottom sheet shown after a signed-in fan's first successful follow on native devices
 * when notification permission can still be requested.
 */
export function FirstFollowPushPrompt({
  visible,
  pandaName,
  onEnable,
  onDismiss,
}: {
  visible: boolean;
  pandaName: string;
  onEnable: () => void;
  onDismiss: () => void;
}) {
  const insets = useSafeAreaInsets();
  if (!visible) return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={onDismiss}>
      <View className="flex-1 justify-end bg-glass-fallback">
        <View
          role="dialog"
          aria-labelledby="first-follow-push-title"
          className="gap-4 rounded-t-group bg-background px-5 pt-7"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        >
          <View className="w-full gap-4" style={PAGE_COLUMN}>
            <View className="flex-row items-center gap-2.5">
              <Icon icon={Bell} size="body" tone="label" strokeWidth={2} />
              <Text variant="title" nativeID="first-follow-push-title" className="min-w-0 flex-1">
                {`要接收${pandaName}的提醒吗？`}
              </Text>
            </View>
            <Text variant="subheadline" className="text-muted-foreground">
              开启通知后，你关注的熊猫过生日或有重要新动态时，我们会发消息提醒你。
            </Text>
            <View className="gap-2.5 rounded-control bg-card px-4 py-3.5">
              <Text variant="subheadline" className="font-semibold">
                不会打扰你
              </Text>
              <Text variant="footnote" className="text-muted-foreground">
                每天最多 3 条推送；同一天有多只熊猫过生日会合并成 1 条，百科微调默认不推送。
              </Text>
            </View>
            <Text variant="footnote" className="text-muted-foreground">
              以后随时可在「我的 → 通知设置」里调整。
            </Text>
            <View className="gap-2.5 pt-1">
              <Button className="rounded-control" accessibilityLabel="开启提醒" onPress={onEnable}>
                <Text>开启提醒</Text>
              </Button>
              <Button variant="secondary" className="rounded-control" accessibilityLabel="暂不开启" onPress={onDismiss}>
                <Text>暂不开启</Text>
              </Button>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
