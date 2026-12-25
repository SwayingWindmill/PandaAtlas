import { useQuery } from "@tanstack/react-query";
import { View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { LinkList } from "@/components/link-list";
import { LoadFailed } from "@/components/load-failed";
import { StagePage } from "@/components/stage-page";
import { MyPandaHero } from "@/features/my-panda/hero";
import { BirthdayFaces, FaceTeaser, FollowedFaces } from "@/features/my-panda/home-sections";
import { useMyPanda } from "@/features/my-panda/store";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { FollowedChanges } from "@/features/today/followed-changes";
import { PAGE_COLUMN } from "@/lib/surface";

export default function MyPandaScreen() {
  const insets = useSafeAreaInsets();
  const stored = useMyPanda();
  const { data: pandas, isError, refetch } = useQuery(pandaIndexQueryOptions());
  // A panda that is no longer published leaves the question open again.
  const mine = (stored?.panda && pandas?.find((panda) => panda.id === stored.panda?.id)) || null;
  const failed = isError && !pandas;

  return (
    <StagePage
      lightStage={failed}
      stage={
        stored && pandas ? (
          <MyPandaHero mine={mine} pandas={pandas} />
        ) : failed ? (
          <View className="px-gutter" style={[PAGE_COLUMN, { paddingTop: insets.top + 24 }]}>
            <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} />
          </View>
        ) : (
          <View className="bg-black" style={{ height: 620 }} accessibilityLabel="正在加载" />
        )
      }
    >
      <FaceTeaser />
      <BirthdayFaces pandas={pandas ?? []} />
      <FollowedFaces pandas={pandas ?? []} />
      <FollowedChanges />
      <LinkList
        links={[
          { label: "看直播", href: "/live" },
          { label: "听熊猫叫", href: "/sounds" },
          { label: "认识大熊猫", href: "/learn" },
          { label: "熊猫日历", href: "/calendar" },
          { label: "那年今天", href: "/on-this-day" },
        ]}
      />
    </StagePage>
  );
}
