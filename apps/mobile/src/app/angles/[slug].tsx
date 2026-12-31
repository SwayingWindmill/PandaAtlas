import { useQuery } from "@tanstack/react-query";
import { type FacePhoto, boxIn, headIn, photoId, photosOf } from "@zhipanda/my-panda/questions";
import { router, useLocalSearchParams } from "expo-router";
import { View, useWindowDimensions } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ASK, BLACK, ON_PHOTO } from "@/design/colors";
import { GUTTER } from "@/design/tokens";
import { Laid } from "@/features/faces/glide";
import { Outline, Patches } from "@/features/faces/head";
import { useFaceMemory } from "@/features/faces/known";
import { PAGE_WIDTH } from "@/features/portraits/cover";
import { rosterQueryOptions } from "@/features/roster/roster";

/** A photo it was recognised in, or nothing but the eye patches in it. */
function Angle({ slug, photo, found, width, height }: { slug: string; photo: FacePhoto; found: boolean; width: number; height: number }) {
  const rect = headIn(photo, width, height);
  const box = boxIn(photo, rect);
  return (
    <View className="items-center justify-center overflow-hidden" style={{ width, height }} accessible accessibilityLabel={found ? `认出来的一个角度，照片 ${photo.by}` : "还没认到的角度"}>
      {found ? (
        <>
          <Laid slug={slug} photo={photo} rect={rect} />
          {photo.eyes ? <View style={{ position: "absolute", left: box.left, top: box.top }}><Outline photo={photo} size={box.width} wait={300} /></View> : null}
          <Text variant="label" numberOfLines={1} className="absolute inset-x-0 bottom-0 px-3 pt-6 pb-2" style={{ color: ON_PHOTO.ink, backgroundImage: ON_PHOTO.foot }}>{`照片 ${photo.by}`}</Text>
        </>
      ) : photo.eyes ? <Patches photo={photo} size={width * 0.7} color={ASK.unknown} /> : <Text role="none" variant="display" style={{ color: ASK.unknown }}>?</Text>}
    </View>
  );
}

/** One panda from every side there is a photo of, those it was not recognised from yet in the dark. */
export default function AnglesScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const width = Math.min(useWindowDimensions().width, PAGE_WIDTH);
  const memory = useFaceMemory();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  const panda = roster?.find((one) => one.slug === slug);
  if (!panda || !memory) {
    return <Page colour={BLACK}>{isError ? <LoadFailed message="它的照片暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">{roster ? "没找到这只熊猫。" : "它正在转过头来"}</Text>}</Page>;
  }
  const isFound = (photo: FacePhoto) => memory.seen.includes(photoId(panda, photo));
  const photos = [...photosOf(panda)].sort((a, b) => Number(isFound(b)) - Number(isFound(a)));
  const across = photos.length > 1 ? 2 : 1;
  return (
    <Page alone title={panda.name} colour={BLACK}>
      <Text className="-mt-3 pb-5">{photos.length > 1 ? `认出 ${photos.filter(isFound).length} / ${photos.length} 个角度` : "现在只有它的一张脸"}</Text>
      <View className="flex-row flex-wrap self-center" style={{ width, marginHorizontal: -GUTTER }}>
        {photos.map((photo) => <Angle key={photoId(panda, photo)} slug={slug} photo={photo} found={isFound(photo)} width={width / across} height={width * 0.68} />)}
      </View>
      <View className="gap-1 pt-6 pb-10">
        <Words main wide label="接着认" onPress={() => router.push("/guess")} />
        <Text role="link" className="self-center px-4 py-3 font-strong" onPress={() => router.push({ pathname: "/pandas/[slug]", params: { slug } })}>它的故事</Text>
      </View>
    </Page>
  );
}
