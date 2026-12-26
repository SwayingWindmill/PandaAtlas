import { useQuery } from "@tanstack/react-query";
import { Image } from "expo-image";
import { router, useLocalSearchParams } from "expo-router";
import { useState } from "react";
import { Pressable, View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { TextField } from "@/components/text-field";
import { Text } from "@/components/ui/text";
import { Choices, Note, Words } from "@/components/words";
import { localToday, shortDay } from "@/features/engagement/seen";
import { shortPlace } from "@/features/hills/places";
import { hasPicture, Standing } from "@/features/hills/standing";
import { type InstitutionDetail, institutionQueryOptions } from "@/features/institutions/institutions";
import { useSession } from "@/features/session/session";
import { type Kept, useVisitKeeper } from "@/features/visits/keep-visit";
import { shiftVisitDate } from "@/features/visits/visit-diary";
import { type LocalVisitPhoto, MAX_VISIT_PHOTOS, photoScopeFor, pickAndPrepareVisitPhotos, saveVisitPhotos, useVisitPhotos } from "@/features/visits/visit-photos";
import { selectionHaptic, successHaptic } from "@/lib/haptics";
import { usePageColors } from "@/lib/theme";

const ROW = 3;
const NOTE_MAX = 120;

const inRows = <T,>(items: readonly T[], length: number) =>
  Array.from({ length: Math.ceil(items.length / length) }, (_, row) => items.slice(row * length, (row + 1) * length));

/** Where most of its pandas live: that is likely where the fan was. */
function busiest({ facilities, residents }: InstitutionDetail): string {
  const count = (id: string) => residents.filter((panda) => panda.placeId === id).length;
  return [...facilities].sort((a, b) => count(b.id) - count(a.id))[0]!.id;
}

function Outing({ place }: { place: InstitutionDetail }) {
  const today = localToday();
  const { state } = useSession();
  const { keep } = useVisitKeeper();
  const { label: ink, background } = usePageColors();
  const [facilityId, setFacilityId] = useState(() => busiest(place));
  const [day, setDay] = useState(today);
  const [met, setMet] = useState<ReadonlySet<string>>(new Set());
  const [note, setNote] = useState("");
  const scope = photoScopeFor(state.status === "signedIn" ? state.accountId : null);
  const savedPhotos = useVisitPhotos(scope, facilityId, day);
  const [added, setAdded] = useState<LocalVisitPhoto[] | null>(null);
  const photos = added ?? savedPhotos;
  const [status, setStatus] = useState<"asking" | "keeping" | "failed" | Kept>("asking");
  const [photosFailed, setPhotosFailed] = useState(false);

  const here = place.residents.filter((panda) => panda.placeId === facilityId || place.facilities.length === 1);
  const pictured = here.filter(hasPicture);
  const others = here.filter((panda) => !hasPicture(panda));
  const facility = place.facilities.find(({ id }) => id === facilityId)!;

  function meet(id: string) {
    selectionHaptic();
    setMet((before) => {
      const next = new Set(before);
      if (!next.delete(id)) next.add(id);
      return next;
    });
  }

  async function addPhotos() {
    setPhotosFailed(false);
    try {
      const picked = await pickAndPrepareVisitPhotos(MAX_VISIT_PHOTOS - photos.length);
      if (picked.length > 0) setAdded([...photos, ...picked].slice(0, MAX_VISIT_PHOTOS));
    } catch {
      setPhotosFailed(true);
    }
  }

  async function write() {
    setStatus("keeping");
    try {
      const kept = await keep({ placeId: facilityId, visitedOn: day, note: note.trim(), pandaIds: here.filter(({ id }) => met.has(id)).map(({ id }) => id) });
      if (added) await saveVisitPhotos(scope, facilityId, day, added).catch(() => setPhotosFailed(true));
      successHaptic();
      setStatus(kept);
    } catch {
      setStatus("failed");
    }
  }

  if (status === "sent" || status === "waiting") {
    const names = here.filter(({ id }) => met.has(id)).map(({ name }) => name);
    return (
      <View accessibilityLiveRegion="polite" className="gap-5">
        <Text variant="title">
          {`${shortDay(day)}，你去了${shortPlace(facility.name)}${names.length > 0 ? `，见到了${names.join("、")}` : ""}。`}
        </Text>
        {status === "waiting" ? <Text>现在没连上网，先记在手机里，连上后会自己存好。</Text> : null}
        {photosFailed ? <Text>手机空间不够，照片没存下来。</Text> : null}
        <Words main label="我去过的地方" onPress={() => router.replace("/visits")} />
      </View>
    );
  }

  return (
    <>
      {place.facilities.length > 1 ? (
        <Choices
          label="去的是哪里"
          value={facilityId}
          options={place.facilities.map(({ id, name }) => ({ value: id, label: shortPlace(name) }))}
          onChange={(id) => {
            setFacilityId(id);
            setMet(new Set());
            setAdded(null);
          }}
        />
      ) : null}
      <View className="flex-row flex-wrap items-center gap-x-6">
        <Text variant="headline" className="tabular-nums" accessibilityLiveRegion="polite">
          {day === today ? "今天" : shortDay(day)}
        </Text>
        <Words label="早一天" onPress={() => setDay(shiftVisitDate(day, -1, today))} />
        {day < today ? <Words label="晚一天" onPress={() => setDay(shiftVisitDate(day, 1, today))} /> : null}
      </View>

      <Text className="pt-4 text-muted-foreground">点一下见到的熊猫。</Text>
      <View className="-mx-gutter">
        {inRows(pictured, ROW).map((row) => (
          <Standing key={row[0]!.id} pandas={row.map(({ id, slug, name }) => ({ id, slug, name }))} tone={background} ink={ink} chosen={met} onPress={({ id }) => meet(id)} />
        ))}
      </View>
      <View className="flex-row flex-wrap gap-x-6">
        {others.map((panda) => (
          <Pressable
            key={panda.id}
            role="checkbox"
            aria-checked={met.has(panda.id)}
            accessibilityState={{ checked: met.has(panda.id) }}
            onPress={() => meet(panda.id)}
            className="min-h-12 justify-center active:opacity-60"
          >
            <Text variant="headline" className={met.has(panda.id) ? "underline" : "text-muted-foreground"}>
              {panda.name}
            </Text>
          </Pressable>
        ))}
      </View>

      <View className="pt-8">
        <TextField value={note} onChangeText={(text) => setNote(text.slice(0, NOTE_MAX))} placeholder="想记一句什么" accessibilityLabel="想记的话" multiline />
      </View>
      {photos.length > 0 ? (
        <View className="flex-row flex-wrap gap-2 pt-6">
          {photos.map((photo, index) => (
            <Pressable key={photo.id} role="button" accessibilityLabel={`拿掉第 ${index + 1} 张照片`} onPress={() => setAdded(photos.filter((other) => other !== photo))}>
              <Image source={photo.uri} style={{ width: 104, height: 104 }} contentFit="cover" accessible={false} />
            </Pressable>
          ))}
        </View>
      ) : null}
      {photos.length < MAX_VISIT_PHOTOS ? (
        <Words label="放几张照片" detail={photosFailed ? "这张没读出来，换一张试试。" : "只存在这台手机里"} onPress={() => void addPhotos()} />
      ) : null}
      <View className="gap-3 pt-6">
        <Words main label="记下来" disabled={status === "keeping"} onPress={() => void write()} />
        {status === "failed" ? <Text accessibilityLiveRegion="polite">没记下来，再试一次。</Text> : null}
      </View>
    </>
  );
}

export default function CheckinScreen() {
  const { slug } = useLocalSearchParams<{ slug: string }>();
  const { data: place, isError, refetch } = useQuery(institutionQueryOptions(slug));
  return (
    <Page title="见到了谁？" keyboardShouldPersistTaps="handled">
      {place && place.facilities.length > 0 ? (
        <Outing place={place} />
      ) : place ? (
        <Note>这个地方还不能记。</Note>
      ) : isError ? (
        <LoadFailed message="这个地方暂时没读出来。" onRetry={() => void refetch()} />
      ) : (
        <Text variant="headline">正在过去</Text>
      )}
    </Page>
  );
}
