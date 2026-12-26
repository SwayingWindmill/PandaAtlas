import type { Href } from "expo-router";
import { View } from "react-native";

import { Page } from "@/components/page";
import { Words } from "@/components/words";

const PATHS: readonly { label: string; detail: string; href: Href }[] = [
  { label: "那年今天", detail: "往年的这一天，熊猫们有过什么事", href: "/on-this-day" },
  { label: "认识大熊猫", detail: "黑眼圈、竹子，还有怎么认脸", href: "/learn" },
  { label: "听熊猫叫", detail: "轻轻的叫声，还有啃竹子的声音", href: "/sounds" },
  { label: "我去过的地方", detail: "哪天去的，见到了谁", href: "/visits" },
  { label: "账号和设置", detail: "通知、隐私，写信给我们", href: "/settings" },
];

export default function MoreScreen() {
  return (
    <Page title="到处走走">
      <View className="gap-5">
        {PATHS.map((path) => <Words key={path.label} {...path} />)}
      </View>
    </Page>
  );
}
