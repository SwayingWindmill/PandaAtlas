import { View } from "react-native";

import { Icon } from "@/components/icon";
import { UserRound } from "@/components/icons";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Text } from "@/components/ui/text";

import { initial } from "./profile";

/**
 * The fan's avatar: the first character of their name on the tinted fill, as Contacts draws a
 * monogram. Signed out (or with no name) it renders a bare centered person glyph with no circle fill.
 */
export function ProfileAvatar({ name, size, quiet = false }: { name: string | null; size: number; quiet?: boolean }) {
  if (!name) {
    return (
      <View
        className="items-center justify-center"
        style={{ width: size, height: size }}
        accessible={false}
        aria-hidden
        importantForAccessibility="no-hide-descendants"
      >
        <Icon icon={UserRound} size={Math.round(size * 0.52)} tone="secondary" />
      </View>
    );
  }

  return (
    <Avatar
      alt={name}
      className="items-center justify-center"
      style={{ width: size, height: size, borderRadius: size / 2 }}
      accessible={false}
      aria-hidden
      importantForAccessibility="no-hide-descendants"
    >
      <AvatarFallback
        role="none"
        aria-label={undefined}
        className={!quiet ? "bg-highlight-soft" : "bg-secondary"}
      >
        <Text
          variant={size >= 64 ? "display" : "title"}
          className={quiet ? "text-muted-foreground" : "text-primary"}
          role="none"
        >
          {initial(name)}
        </Text>
      </AvatarFallback>
    </Avatar>
  );
}
