import { TabList, TabSlot, TabTrigger, type TabTriggerSlotProps, Tabs } from "expo-router/ui";
import { usePathname } from "expo-router";
import { Pressable, StyleSheet, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";
import { PALETTE } from "@/design/colors";
import { useColors } from "@/lib/theme";

import { Icon, type IconName } from "./icons";

const ENTRIES = [
  { name: "index", href: "/", label: "首页", icon: "home" },
  { name: "pandas", href: "/pandas", label: "熊猫", icon: "panda" },
  { name: "faces", href: "/faces", label: "认脸", icon: "eyes" },
  { name: "places", href: "/places", label: "去看它", icon: "pin" },
  { name: "me", href: "/me", label: "我的", icon: "me" },
] as const satisfies readonly { name: string; href: string; label: string; icon: IconName }[];

function Entry({ icon, label, onStage, isFocused, ref: _ref, ...press }: TabTriggerSlotProps & { icon: IconName; label: string; onStage: boolean }) {
  const colors = useColors();
  const color = onStage ? (isFocused ? colors.onStage : colors.softOnStage) : isFocused ? colors.ink : colors.soft;
  return (
    <Pressable {...press} role="tab" aria-selected={isFocused} accessibilityLabel={label} style={styles.entry} className="active:opacity-60">
      <Icon name={icon} color={color} bold={isFocused} />
      <Text variant="label" style={{ color }}>{label}</Text>
    </Pressable>
  );
}

function Bar({ onStage, children, ...rest }: ViewProps & { onStage: boolean }) {
  const insets = useSafeAreaInsets();
  const { page, line, stage } = useColors();
  return (
    <View {...rest} style={{ alignItems: "center", backgroundColor: onStage ? stage : page, borderTopWidth: 1, borderTopColor: onStage ? PALETTE.dark.ground : line }}>
      <View className="w-full max-w-120 flex-row" style={{ height: 60 + insets.bottom }}>
        {children}
      </View>
    </View>
  );
}

// TabTrigger lays its child out in a row, so a class would lose to it.
const styles = StyleSheet.create({ entry: { flex: 1, flexDirection: "column", justifyContent: "flex-start", alignItems: "center", gap: 2, paddingTop: 9 } });

/** The five places of the app. The bar goes dark with the page faces are guessed on. */
export function TabPages() {
  const onStage = usePathname() === "/faces";
  return (
    <Tabs>
      {/* It grows with its page by default, and would push the bar off the screen. */}
      <TabSlot style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }} />
      <TabList asChild>
        <Bar onStage={onStage} role="tablist">
          {ENTRIES.map(({ name, href, label, icon }) => (
            <TabTrigger key={name} name={name} href={href} asChild>
              <Entry icon={icon} label={label} onStage={onStage} />
            </TabTrigger>
          ))}
        </Bar>
      </TabList>
    </Tabs>
  );
}
