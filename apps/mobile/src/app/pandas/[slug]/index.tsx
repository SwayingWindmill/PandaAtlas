import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useState } from "react";
import { View } from "react-native";
import Animated from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { HeroHeader, useHeroScroll } from "@/components/hero-header";
import { Flag, FolderHeart } from "@/components/icons";
import { LoadFailed } from "@/components/load-failed";
import { Skeleton } from "@/components/ui/skeleton";
import { PAGE_ENTER } from "@/design/motion";
import { profileQueryOptions } from "@/features/pandas/profile";
import {
  FaceGuideSection,
  FamilySection,
  LifeSection,
  Memories,
  NewsSection,
  PhotosSection,
  ProfileLinks,
  SourcesSection,
  openPandaCorrection,
} from "@/features/pandas/profile-sections";
import { ProfileStage, stageGround, stagePhoto, useStagePhotoHeight } from "@/features/pandas/profile-stage";
import { recordView } from "@/features/pandas/recent";
import { useBottomClearance } from "@/lib/bottom-clearance";
import { PAGE_COLUMN } from "@/lib/surface";

function ProfileSkeleton({ slug }: { slug: string }) {
  const insets = useSafeAreaInsets();
  const photoHeight = useStagePhotoHeight();
  return (
    <View accessibilityLabel="正在加载资料" className="flex-1" style={{ backgroundColor: stageGround(slug) }}>
      <View style={{ height: photoHeight + insets.top - 72 }} />
      <View className="gap-stack px-gutter" style={PAGE_COLUMN}>
        <Skeleton className="h-14 w-32 bg-on-media/15" />
        <Skeleton className="h-5 w-4/5 bg-on-media/15" />
        <Skeleton className="h-20 w-3/5 bg-on-media/15" />
        <Skeleton className="h-12 w-full rounded-pill bg-on-media/15" />
      </View>
    </View>
  );
}

export default function ProfileScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: profile, isError: failed, refetch } = useQuery(profileQueryOptions(slug));
  const bottom = useBottomClearance();
  const photoHeight = useStagePhotoHeight();
  const [stageHeight, setStageHeight] = useState(Infinity);
  const { scrollY, onScroll, pastHero, pastStage } = useHeroScroll(photoHeight, stageHeight);
  const viewedId = profile?.id;
  useEffect(() => {
    if (viewedId) void recordView(viewedId);
  }, [viewedId]);

  if (!profile && failed) {
    return (
      <View className="flex-1 bg-background">
        <HeroHeader title="" pastHero />
        <View className="px-gutter pt-28" style={PAGE_COLUMN}>
          <LoadFailed message="资料暂时打不开。" onRetry={() => void refetch()} />
        </View>
      </View>
    );
  }
  if (!profile) {
    return (
      <View className="flex-1 bg-background">
        <HeroHeader title="" pastHero={false} stage={stageGround(slug)} />
        <ProfileSkeleton slug={slug} />
      </View>
    );
  }

  const params = { slug: profile.slug };
  return (
    <View className="flex-1 bg-background">
      <HeroHeader
        title={profile.name}
        pastHero={pastHero}
        stage={pastStage ? undefined : stageGround(profile.slug)}
        onShare={() => router.push({ pathname: "/pandas/[slug]/share", params })}
        menu={[
          { label: "加入合集", icon: FolderHeart, onPress: () => router.push({ pathname: "/pandas/[slug]/collect", params }) },
          { label: "资料有误", icon: Flag, onPress: () => openPandaCorrection(profile.slug) },
        ]}
      />
      <Animated.ScrollView
        className="flex-1"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{ paddingBottom: bottom }}
        onScroll={onScroll}
        scrollEventThrottle={16}
      >
        <ProfileStage profile={profile} scrollY={scrollY} onHeight={setStageHeight} />
        <Animated.View entering={PAGE_ENTER} className="gap-section px-gutter pt-section" style={PAGE_COLUMN}>
          <Memories profile={profile} />
          <FamilySection profile={profile} />
          <LifeSection profile={profile} />
          <PhotosSection profile={profile} shown={stagePhoto(profile)} />
          <FaceGuideSection profile={profile} />
          <NewsSection profile={profile} />
          <ProfileLinks profile={profile} />
          <SourcesSection profile={profile} />
        </Animated.View>
      </Animated.ScrollView>
    </View>
  );
}
