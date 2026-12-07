import * as WebBrowser from "expo-web-browser";
import { Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { legalDocuments } from "@/features/legal/legal";
import { PAGE_COLUMN } from "@/lib/surface";

import { analyticsConsent, setAnalyticsConsent, track } from "./analytics";

function DocumentLink({ id }: { id: keyof typeof legalDocuments }) {
  const document = legalDocuments[id];
  const label = `《${document.label}》`;
  return (
    <Text
      role="link"
      accessibilityRole="link"
      accessibilityLabel={label}
      className="font-semibold text-foreground underline"
      onPress={() => void WebBrowser.openBrowserAsync(document.url)}
    >
      {label}
    </Text>
  );
}

/** The first-launch sheet over 首页: the two documents, what usage is recorded, and the choice. Either answer keeps the app usable. */
export function ConsentSheet() {
  const consent = analyticsConsent.useValue();
  const insets = useSafeAreaInsets();
  // null while the stored answer loads, so a fan who has answered never sees the sheet flash.
  if (consent !== "unanswered") return null;

  return (
    <Modal visible transparent animationType="slide" onRequestClose={() => undefined}>
      <View className="flex-1 justify-end bg-glass-fallback">
        <View
          role="dialog"
          aria-labelledby="consent-title"
          className="gap-4 rounded-t-group bg-background px-5 pt-7"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        >
          <View className="w-full gap-4" style={PAGE_COLUMN}>
            <Text variant="title" nativeID="consent-title">
              欢迎来到吱熊猫
            </Text>
            <Text variant="subheadline" className="text-muted-foreground">
              使用吱熊猫前，请先阅读
              <DocumentLink id="terms" />和<DocumentLink id="privacy" />。
            </Text>
            <View className="gap-2.5 rounded-control bg-card px-4 py-3.5">
              <Text variant="subheadline" className="font-semibold">
                我们会记录哪些使用情况
              </Text>
              <Text variant="footnote" className="text-muted-foreground">
                打开了 app、看了哪只熊猫和哪个场馆、关注、打卡、分享这类操作，以及 app 版本和系统类型。
              </Text>
              <Text variant="footnote" className="text-muted-foreground">
                不记录你写的文字、位置和设备硬件编号。只用来改进 app，不卖给别人，也不用来投广告。
              </Text>
            </View>
            <Text variant="footnote" className="text-muted-foreground">
              不同意也能正常使用，只是不会记录使用情况。以后可以在「设置」里改。
            </Text>
            <View className="gap-2.5 pt-1">
              <Button
                className="rounded-control"
                accessibilityLabel="同意并继续"
                onPress={() => {
                  setAnalyticsConsent("granted");
                  track("onboarding_complete");
                  track("app_open");
                }}
              >
                <Text>同意并继续</Text>
              </Button>
              <Button
                variant="secondary"
                className="rounded-control"
                accessibilityLabel="不同意"
                onPress={() => setAnalyticsConsent("declined")}
              >
                <Text>不同意</Text>
              </Button>
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
