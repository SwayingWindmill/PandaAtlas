import { useQuery } from "@tanstack/react-query";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { Image } from "expo-image";
import * as WebBrowser from "expo-web-browser";
import { useState } from "react";
import { Linking, Platform } from "react-native";

import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { OnOff, Part, Words } from "@/components/words";
import { statsQueryOptions } from "@/features/about/stats";
import { analyticsConsent, setAnalyticsConsent } from "@/features/analytics/analytics";
import { type AppBuild, FEEDBACK_EMAIL, feedbackMailto, versionLabel } from "@/features/app-info/app-info";
import { legalDocuments } from "@/features/legal/legal";
import { useSession } from "@/features/session/session";
import { tapHaptic } from "@/lib/haptics";
import { clearOfflineCache } from "@/lib/offline-cache";

const APP: AppBuild = {
  version: Application.nativeApplicationVersion ?? Constants.expoConfig?.version ?? "",
  build: Application.nativeBuildVersion,
  os: Platform.OS,
  osVersion: Platform.Version,
};

function Clear() {
  const [said, setSaid] = useState<string | null>(null);
  async function clear() {
    setSaid("正在清");
    try {
      await Promise.all([clearOfflineCache(), Image.clearDiskCache(), Image.clearMemoryCache()]);
      setSaid("清好了");
    } catch {
      setSaid("没清掉，稍后再试");
    }
  }
  return <Words label="清掉存下的图片" detail={said} onPress={() => void clear()} />;
}

export default function SettingsScreen() {
  const { state, signOut } = useSession();
  const consent = analyticsConsent.useValue();
  const { data: stats } = useQuery(statsQueryOptions());
  const [noMail, setNoMail] = useState(false);
  const signedIn = state.status === "signedIn";
  return (
    <Page title="账号和设置">
      {signedIn ? (
        <>
          <Words label="我的账号" href="/account" />
          <Words label="收到的通知" href="/notifications" />
          <Words label="我指出的错误" href="/contributions" />
        </>
      ) : state.status === "signedOut" ? (
        <>
          <Text className="pb-4">登录后，你的熊猫和去过的地方换了手机也还在，关注的熊猫有消息会告诉你。</Text>
          <Words main label="登录" href="/sign-in" />
        </>
      ) : state.status === "unavailable" ? (
        <Text>账号暂时用不了，稍后再试。</Text>
      ) : null}

      <Part title="关于吱熊猫">
        <Text className="pb-3">
          {stats ? `这里有 ${stats.pandas.toLocaleString("zh-CN")} 只大熊猫的资料，来自 ${stats.sources.toLocaleString("zh-CN")} 处公开记录。` : ""}
          每只熊猫的故事后面都写着出处，照片下面写着是谁拍的。山坡上的熊猫是电脑照着真照片画的。
        </Text>
        <Words
          label="写信给我们"
          detail={noMail ? FEEDBACK_EMAIL : null}
          onPress={() => void Linking.openURL(feedbackMailto(APP)).catch(() => setNoMail(true))}
        />
        <Words label={legalDocuments.privacy.label} onPress={() => void WebBrowser.openBrowserAsync(legalDocuments.privacy.url)} />
        <Words label={legalDocuments.terms.label} onPress={() => void WebBrowser.openBrowserAsync(legalDocuments.terms.url)} />
      </Part>

      <Part title="这台手机上">
        {consent ? (
          <>
            <OnOff
              label="帮助改进吱熊猫"
              on={consent === "granted"}
              onChange={(on) => {
                tapHaptic();
                setAnalyticsConsent(on ? "granted" : "declined");
              }}
            />
            <Text className="pb-3 text-muted-foreground">开着时会记下你看了哪些熊猫和地方，只用来改进这个 App。关掉就不再记，没发出的也会删掉。</Text>
          </>
        ) : null}
        <Clear />
        {signedIn || state.status === "unavailable" ? <Words label="退出登录" onPress={() => void signOut()} /> : null}
        <Text variant="footnote" className="pt-6 text-muted-foreground">
          {`版本 ${versionLabel(APP)}${stats ? `，资料 ${stats.version}` : ""}`}
        </Text>
      </Part>
    </Page>
  );
}
