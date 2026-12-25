import type { PhotoFocus } from "@zhipanda/my-panda";
import { View } from "react-native";

import { RemoteImage } from "@/components/remote-image";

/** A round crop of a photo, zoomed in on the panda's face. The button around it carries the name. */
export function PandaFace({ url, focus, size }: { url: string | null; focus: PhotoFocus | null; size: number }) {
  const at = focus ? `${focus.x}% ${focus.y}%` : "50% 50%";
  return (
    <View
      aria-hidden
      className="overflow-hidden rounded-full bg-media-placeholder"
      style={{ width: size, height: size }}
    >
      <RemoteImage
        source={url}
        accessible={false}
        contentFit="cover"
        contentPosition={focus ? { left: `${focus.x}%`, top: `${focus.y}%` } : "center"}
        style={{ width: size, height: size, transformOrigin: at, transform: [{ scale: focus?.zoom ?? 1 }] }}
      />
    </View>
  );
}
