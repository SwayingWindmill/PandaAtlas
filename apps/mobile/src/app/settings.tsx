import { useQuery } from "@tanstack/react-query";
import * as Application from "expo-application";
import Constants from "expo-constants";
import { Image } from "expo-image";
import { useState } from "react";
import { Linking, Platform } from "react-native";

import { Line } from "@/components/line";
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
  return <Line icon="clear" label="清掉存下的图片和页面" detail={said} onPress={() => void clear()} />;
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
          <Line first icon="me" label="我的账号" href="/account" />
          <Line icon="bell" label="收到的通知" href="/notifications" />
          <Line icon="paper" label="我指出的错误" href="/contributions" />
        </>
      ) : state.status === "signedOut" ? (
        <>
          <Text className="pb-4">登录后，去过的地方和见过的熊猫换了手机也还在，关注的熊猫有消息会告诉你。</Text>
          <Words main wide icon="key" label="登录" href="/sign-in" />
        </>
      ) : state.status === "unavailable" ? (
        <Text>账号暂时用不了，稍后再试。</Text>
      ) : null}

      <Part title="关于吱熊猫">
        <Text className="pb-3">
          {stats ? `这里有 ${stats.pandas.toLocaleString("zh-CN")} 只大熊猫的资料，来自 ${stats.sources.toLocaleString("zh-CN")} 处公开记录。` : ""}
          每只熊猫的故事后面都写着出处，大照片上写着是谁拍的，认脸的照片等你猜对了再写；小照片点进去就看得到。有些大照片的背景往上补过、压暗过，好给名字留地方，小的那几张还调清楚了一些。
        </Text>
        <Line
          first
          icon="letter"
          label="写信给我们"
          detail={noMail ? FEEDBACK_EMAIL : null}
          onPress={() => void Linking.openURL(feedbackMailto(APP)).catch(() => setNoMail(true))}
        />
        <Line icon="shield" label={legalDocuments.privacy.label} url={legalDocuments.privacy.url} />
        <Line icon="paper" label={legalDocuments.terms.label} url={legalDocuments.terms.url} />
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
            <Text className="pb-3 text-soft">开着时会记下你看了哪些熊猫和地方，只用来改进这个 App。关掉就不再记，没发出的也会删掉。</Text>
          </>
        ) : null}
        <Clear />
        {signedIn || state.status === "unavailable" ? <Line icon="out" label="退出登录" onPress={() => void signOut()} /> : null}
        <Text variant="footnote" className="pt-6 text-soft">
          {`版本 ${versionLabel(APP)}${stats ? `，资料 ${stats.version}` : ""}`}
        </Text>
      </Part>
    </Page>
  );
}
