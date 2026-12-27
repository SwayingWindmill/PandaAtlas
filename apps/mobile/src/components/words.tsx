import { type Href, router } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import type { ReactNode } from "react";
import { Pressable, type Role, View, type ViewStyle } from "react-native";

import { Icon, type IconName } from "@/components/icons";
import { useGround } from "@/components/page";
import { Text } from "@/components/ui/text";
import { LIFT, PINK } from "@/design/colors";
import { cn } from "@/lib/utils";

interface WordsProps {
  label: string;
  icon?: IconName;
  onPress?: () => void;
  href?: Href;
  /** A page of a website, opened over the app. */
  url?: string;
  /** What stands under the words. */
  detail?: string | null;
  /** The main thing to do on the page: the one pink thing on it. */
  main?: boolean;
  /** As wide as the page, where it stands alone. */
  wide?: boolean;
  /** One of several to choose from. */
  chosen?: boolean;
  disabled?: boolean;
  accessibilityLabel?: string;
}

/** Words to press. Nothing around them says so: on these pages, large words can be pressed. */
export function Words({ label, icon, onPress, href, url, detail, main = false, wide = false, chosen, disabled = false, accessibilityLabel }: WordsProps) {
  const role: Role = href || url ? "link" : chosen === undefined ? "button" : "radio";
  return (
    <Pressable
      role={role}
      disabled={disabled}
      accessibilityLabel={accessibilityLabel ?? (detail ? `${label}，${detail}` : label)}
      aria-checked={chosen}
      onPress={url ? () => void WebBrowser.openBrowserAsync(url) : href ? () => router.push(href) : onPress}
      hitSlop={4}
      style={main ? { boxShadow: LIFT.button, backgroundImage: PINK.lit } : undefined}
      className={cn("min-h-12 max-w-full justify-center self-start active:opacity-60", main && "h-15 rounded-pill bg-pink px-7", wide && "items-center self-stretch", disabled && "opacity-50")}
    >
      <View className="flex-row items-center gap-2.5">
        {icon ? <Icon name={icon} size={24} color={main ? PINK.ink : undefined} /> : null}
        <Text variant="headline" className={cn(chosen === false && "text-soft")} style={main ? { color: PINK.ink } : undefined}>
          {label}
        </Text>
      </View>
      {detail ? <Text className="pb-2 text-soft">{detail}</Text> : null}
    </Pressable>
  );
}

/** A few to choose from, next to each other. */
export function Choices<T extends string>({ value, options, onChange, label }: {
  value: T;
  options: readonly { value: T; label: string }[];
  onChange: (value: T) => void;
  label: string;
}) {
  return (
    <View role="radiogroup" accessibilityLabel={label} className="flex-row flex-wrap gap-x-6">
      {options.map((option) => (
        <Words key={option.value} label={option.label} chosen={option.value === value} onPress={() => onChange(option.value)} />
      ))}
    </View>
  );
}

/** Something that is on or off, and says which. */
export function OnOff({ label, said = label, on, onChange }: {
  label: string;
  /** What a screen reader says, where the label alone does not tell what it is about. */
  said?: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      role="switch"
      aria-checked={on}
      accessibilityLabel={said}
      onPress={() => onChange(!on)}
      className="min-h-12 flex-row items-center justify-between gap-6 active:opacity-60"
    >
      <Text variant="headline" className="min-w-0 flex-1">
        {label}
      </Text>
      <Text variant="headline" className={cn(!on && "text-soft")}>
        {on ? "开着" : "关着"}
      </Text>
    </Pressable>
  );
}

/** A part of a page that goes from side to side on its own colour. */
export function Band({ children, className, style }: { children: ReactNode; className?: string; style?: ViewStyle }) {
  const onLayout = useGround(typeof style?.backgroundColor === "string" ? style.backgroundColor : undefined);
  return (
    <View className={cn("py-12", className)} style={style} onLayout={onLayout}>
      <View className="w-full max-w-120 self-center px-gutter">{children}</View>
    </View>
  );
}

/** The name of a part of a page. */
export function Title({ icon, className, children }: { icon?: IconName; className?: string; children: string }) {
  return (
    <View className={cn("flex-row items-center gap-2.5", className)}>
      {icon ? <Icon name={icon} size={28} /> : null}
      <Text variant="title" className="min-w-0 shrink">{children}</Text>
    </View>
  );
}

/** A part of a page under its own name. */
export function Part({ title, icon, children }: { title: string; icon?: IconName; children: ReactNode }) {
  return (
    <View className="pt-10">
      <Title icon={icon} className="pb-2">{title}</Title>
      {children}
    </View>
  );
}

/** What a page says when it has nothing yet, or could not read it. */
export function Note({ children, action, onAction }: { children: string; action?: string; onAction?: () => void }) {
  return (
    <View className="gap-3">
      <Text variant="headline">{children}</Text>
      {action && onAction ? <Words main label={action} onPress={onAction} /> : null}
    </View>
  );
}
