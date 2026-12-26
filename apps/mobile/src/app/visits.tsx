import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { type Href, router } from "expo-router";
import { useMemo, useState } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Note, Words } from "@/components/words";
import { shortDay } from "@/features/engagement/seen";
import { institutionListQueryOptions } from "@/features/institutions/institutions";
import { type PandaListItem, pandaIndexQueryOptions, placeName, placesQueryOptions } from "@/features/pandas/pandas";
import { Shelf } from "@/features/portraits/shelf";
import { shortPlace } from "@/features/roster/places";
import { hasPicture } from "@/features/roster/roster";
import { useMyRecords } from "@/features/visits/my-records";
import { useVisitKeeper } from "@/features/visits/keep-visit";
import { groupVisitsByYear, matchSeenPandasForVisit } from "@/features/visits/visit-diary";
import { type LocalVisitPhoto, clearVisitPhotos, photoScopeFor, useAllVisitPhotos } from "@/features/visits/visit-photos";
import { getVisitPhotos } from "@/features/visits/visit-photos-model";
import { type Visit } from "@/features/visits/visits";

const ROW = 3;

function Entry({ visit, place, venue, pandas, photos, onRemove }: {
  visit: Visit;
  place: string;
  venue: Href | undefined;
  pandas: readonly PandaListItem[];
  photos: readonly LocalVisitPhoto[];
  onRemove: () => Promise<void>;
}) {
  const [asking, setAsking] = useState<"no" | "yes" | "failed">("no");
  const standing = pandas.filter(hasPicture).slice(0, ROW);
  const others = pandas.filter((panda) => !standing.includes(panda));
  return (
    <View className="pb-10">
      <Text className="tabular-nums">{shortDay(visit.visitedOn)}</Text>
      <Text variant="title" onPress={venue ? () => router.push(venue) : undefined} role={venue ? "link" : undefined}>
        {place}
      </Text>
      {standing.length > 0 ? (
        <View className="-mx-gutter">
          <Shelf pandas={standing.map(({ id, slug, name }) => ({ id, slug, name }))} onPress={({ slug }) => router.push({ pathname: "/pandas/[slug]", params: { slug } })} />
        </View>
      ) : null}
      {others.length > 0 ? <Text>{`${standing.length > 0 ? "还" : ""}见到了${others.map(({ name }) => name).join("、")}。`}</Text> : null}
      {visit.note ? <Text variant="headline">{visit.note}</Text> : null}
      {photos.length > 0 ? (
        <View className="flex-row flex-wrap gap-2 pt-3">
          {photos.map((photo, index) => (
            <Image key={photo.id} source={photo.uri} style={{ flexGrow: 1, flexBasis: photos.length === 1 ? "100%" : "45%", height: photos.length === 1 ? 240 : 150 }} contentFit="cover" accessibilityLabel={`那天的第 ${index + 1} 张照片`} />
          ))}
        </View>
      ) : null}
      {asking === "no" ? (
        <Text role="button" accessibilityLabel={`删掉${shortDay(visit.visitedOn)}去${place}的记录`} className="self-start py-3 text-soft" onPress={() => setAsking("yes")}>
          删掉
        </Text>
      ) : (
        <View className="flex-row gap-x-6">
          <Words label="真的删掉" onPress={() => void onRemove().catch(() => setAsking("failed"))} />
          <Words label="留着" onPress={() => setAsking("no")} />
        </View>
      )}
      {asking === "failed" ? <Text accessibilityLiveRegion="polite">没删掉，再试一次。</Text> : null}
    </View>
  );
}

export default function VisitsScreen() {
  const { remove } = useVisitKeeper();
  const { accountId, visits: written, seen, failed, whole, reload } = useMyRecords();
  const { data: index } = useQuery(pandaIndexQueryOptions());
  const { data: places } = useQuery(placesQueryOptions());
  const { data: institutions } = useQuery(institutionListQueryOptions());
  const photoMap = useAllVisitPhotos();
  const scope = photoScopeFor(accountId);

  const pandas = useMemo(() => new Map(index?.map((panda) => [panda.id, panda])), [index]);
  const venues = useMemo(() => new Map(institutions?.map((item) => [item.institutionId, item.slug])), [institutions]);

  async function takeBack(visit: Visit) {
    await remove(visit);
    const again = written?.some((other) => other.checkinId !== visit.checkinId && other.placeId === visit.placeId && other.visitedOn === visit.visitedOn);
    if (!again) await clearVisitPhotos(scope, visit.placeId, visit.visitedOn).catch(() => undefined);
  }

  return (
    <Page title="我去过的地方">
      {failed ? <LoadFailed message={whole ? "刚才没读到新的，这里可能不是最新的。" : "你的记录暂时没读出来。"} onRetry={reload} /> : null}
      {written?.length === 0 && !failed ? (
        <Note action="去看看熊猫都住哪" onAction={() => router.dismissTo("/places")}>
          还没有。去一个熊猫的家，点「我去了这里」，记下那天见到了谁。
        </Note>
      ) : null}
      {written
        ? groupVisitsByYear(written).map(({ year, visits }) => (
            <View key={year}>
              <Text variant="display" className="pb-4 tabular-nums">
                {year}
              </Text>
              {visits.map((visit) => {
                const place = places?.get(visit.placeId);
                const venue = place?.institutionId ? venues.get(place.institutionId) : undefined;
                return (
                  <Entry
                    key={visit.checkinId}
                    visit={visit}
                    place={shortPlace(placeName(place) ?? "一个熊猫的家")}
                    venue={venue ? { pathname: "/institutions/[slug]", params: { slug: venue } } : undefined}
                    pandas={matchSeenPandasForVisit(visit, seen ?? [], pandas)}
                    photos={getVisitPhotos(photoMap, scope, visit.placeId, visit.visitedOn)}
                    onRemove={() => takeBack(visit)}
                  />
                );
              })}
            </View>
          ))
        : null}
    </Page>
  );
}
