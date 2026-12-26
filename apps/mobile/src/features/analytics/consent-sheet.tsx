import * as WebBrowser from "expo-web-browser";
import { Modal, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { legalDocuments } from "@/features/legal/legal";

import { analyticsConsent, setAnalyticsConsent, track } from "./analytics";

function DocumentLink({ id }: { id: keyof typeof legalDocuments }) {
  const document = legalDocuments[id];
  const label = `《${document.label}》`;
  return (
    <Text
      role="link"
      accessibilityRole="link"
      accessibilityLabel={label}
      className="font-strong text-foreground underline"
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
          className="gap-4 bg-background px-5 pt-7"
          style={{ paddingBottom: Math.max(insets.bottom, 16) + 24 }}
        >
          <View className="w-full max-w-120 gap-4 self-center">
            <Text variant="display" nativeID="consent-title">
              欢迎来看熊猫
            </Text>
            <Text>
              先看一下<DocumentLink id="terms" />和<DocumentLink id="privacy" />。
            </Text>
            <Text>
              你同意的话，我们会记下你看了哪只熊猫、去了哪个场馆的页面、有没有关注和分享，还有手机系统和 App 版本，只用来改进这个 App。你写的字和你在哪里都不记，也不卖给别人、不投广告。
            </Text>
            <Text>不同意也能照常用，以后可以在「账号和设置」里改。</Text>
            <View className="pt-1">
              <Words main label="同意并继续" onPress={() => { setAnalyticsConsent("granted"); track("onboarding_complete"); track("app_open"); }} />
              <Words label="不同意" onPress={() => setAnalyticsConsent("declined")} />
            </View>
          </View>
        </View>
      </View>
    </Modal>
  );
}
