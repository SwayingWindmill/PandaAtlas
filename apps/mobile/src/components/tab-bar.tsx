import { TabList, TabSlot, TabTrigger, type TabTriggerSlotProps, Tabs } from "expo-router/ui";
import { Pressable, StyleSheet, View, type ViewProps } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";
import { BAR, LIFT } from "@/design/colors";
import { useColors, useNight } from "@/lib/theme";

import { Icon, type IconName } from "./icons";
import { TAB_BAR } from "./page";

const ENTRIES = [
  { name: "index", href: "/", label: "今天", icon: "home" },
  { name: "pandas", href: "/pandas", label: "熊猫", icon: "panda" },
  { name: "faces", href: "/faces", label: "认脸", icon: "eyes" },
  { name: "places", href: "/places", label: "去看它", icon: "pin" },
  { name: "me", href: "/me", label: "我的", icon: "me" },
] as const satisfies readonly { name: string; href: string; label: string; icon: IconName }[];

function Entry({ icon, label, isFocused, ref: _ref, ...press }: TabTriggerSlotProps & { icon: IconName; label: string }) {
  const colors = useColors();
  const color = isFocused ? colors.ink : colors.soft;
  return (
    <Pressable {...press} role="tab" aria-selected={isFocused} accessibilityLabel={label} style={styles.entry} className="active:opacity-60">
      <Icon name={icon} color={color} bold={isFocused} />
      <Text variant="label" className="font-strong" style={{ color }}>{label}</Text>
    </Pressable>
  );
}

/** Floats over the page. */
function Bar({ children, ...rest }: ViewProps) {
  const insets = useSafeAreaInsets();
  const night = useNight();
  return (
    <View {...rest} pointerEvents="box-none" style={{ position: "absolute", left: 0, right: 0, bottom: Math.max(insets.bottom, 14), paddingHorizontal: 14, alignItems: "center" }}>
      <View className="w-full max-w-110 flex-row px-1.5" style={{ height: TAB_BAR, borderRadius: TAB_BAR / 2, backgroundColor: BAR[night ? "dark" : "light"], boxShadow: night ? undefined : LIFT.bar }}>
        {children}
      </View>
    </View>
  );
}

// TabTrigger lays its child out in a row, so a class would lose to it.
const styles = StyleSheet.create({ entry: { flex: 1, flexDirection: "column", justifyContent: "center", alignItems: "center", gap: 1 } });

/** The five places of the app. */
export function TabPages() {
  return (
    <Tabs>
      {/* It grows with its page by default, and would push the bar off the screen. */}
      <TabSlot style={{ flexGrow: 1, flexShrink: 1, flexBasis: 0, minHeight: 0 }} />
      <TabList asChild>
        <Bar role="tablist">
          {ENTRIES.map(({ name, href, label, icon }) => (
            <TabTrigger key={name} name={name} href={href} asChild>
              <Entry icon={icon} label={label} />
            </TabTrigger>
          ))}
        </Bar>
      </TabList>
    </Tabs>
  );
}
