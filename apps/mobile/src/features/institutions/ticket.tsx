import { router } from "expo-router";
import { type Ref, useState } from "react";
import { Pressable, View } from "react-native";
import Animated, { ZoomIn } from "react-native-reanimated";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { Band, type PartRef, Title, Words } from "@/components/words";
import { PINK, ROOM } from "@/design/colors";
import { localToday } from "@/features/engagement/seen";
import { useVisitKeeper } from "@/features/visits/keep-visit";
import { useMyRecords } from "@/features/visits/my-records";
import { successHaptic } from "@/lib/haptics";

import type { Facility } from "./institutions";

const HEIGHT = 152;
const STUB = 106;
const NOTCH = 26;
const DASHES = 9;

const dayOf = (day: string) => {
  const [year, month, date] = day.split("-").map(Number);
  return `${year} 年 ${month} 月 ${date} 日`;
};

function Notch({ side }: { side: "top" | "bottom" }) {
  return <View aria-hidden className="absolute rounded-pill" style={{ right: STUB - NOTCH / 2, [side]: -NOTCH / 2, width: NOTCH, height: NOTCH, backgroundColor: PINK.flat }} />;
}

/** One press on the day of a visit stamps the ticket; whom one met is written down after that. */
export function Ticket({ venue, facility, name, now, ref }: { venue: string; facility: Facility; name: string; now: Date; ref: Ref<PartRef> }) {
  const today = localToday(now);
  const { visits, failed } = useMyRecords();
  const { keep } = useVisitKeeper();
  const [status, setStatus] = useState<"idle" | "keeping" | "failed" | "waiting">("idle");
  const been = visits?.some((visit) => visit.placeId === facility.id && visit.visitedOn === today) ?? false;
  async function stamp() {
    setStatus("keeping");
    try {
      const kept = await keep({ placeId: facility.id, visitedOn: today, note: "", pandaIds: [] });
      successHaptic();
      setStatus(kept === "waiting" ? "waiting" : "idle");
    } catch {
      setStatus("failed");
    }
  }
  const write = () => router.push({ pathname: "/institutions/[slug]/checkin", params: { slug: venue, site: facility.slug } });
  const ink = { color: ROOM.ink };
  const doing = been ? "记下见到了谁" : "今天去过了";
  return (
    <Band ref={ref} style={{ backgroundColor: PINK.flat }}>
      <Title ink={PINK.ink}>去过了，留张票根</Title>
      <Pressable role={been ? "link" : "button"} disabled={status === "keeping" || (visits === undefined && !failed)} accessibilityLabel={`${name}，${dayOf(today)}，${doing}`} onPress={been ? write : () => void stamp()} className="mt-5 flex-row overflow-hidden active:opacity-85" style={{ height: HEIGHT, borderRadius: 26, borderCurve: "continuous", backgroundColor: ROOM.white }}>
        <View className="min-w-0 flex-1 justify-center px-5">
          <Text variant="title" role="none" numberOfLines={1} adjustsFontSizeToFit style={ink}>{name}</Text>
          <Text className="tabular-nums" style={ink}>{dayOf(today)}</Text>
          <Text className="pt-1 font-strong underline" style={ink}>{doing}</Text>
        </View>
        <View aria-hidden className="justify-between py-5">
          {Array.from({ length: DASHES }, (_, index) => <View key={index} style={{ width: 2.5, height: 7, borderRadius: 2, backgroundColor: PINK.flat }} />)}
        </View>
        <View className="items-center justify-center" style={{ width: STUB }}>
          {been ? (
            <Animated.View entering={ZoomIn.duration(320)}>
              <View style={{ transform: [{ rotate: "-12deg" }] }}><Icon name="paw" size={64} color={PINK.flat} filled /></View>
            </Animated.View>
          ) : <Icon name="ticket" size={46} color={ROOM.ink} />}
        </View>
        <Notch side="top" />
        <Notch side="bottom" />
      </Pressable>
      <View accessibilityLiveRegion="polite" className="pt-2">
        {status === "failed" ? <Text style={{ color: PINK.ink }}>没记下来，再点一次试试。</Text> : null}
        {status === "waiting" ? <Text style={{ color: PINK.ink }}>现在没连上网，先记在手机里，连上后会自己存好。</Text> : null}
      </View>
      {been ? <Words label="我去过的地方" ink={PINK.ink} href="/visits" /> : <Words label="补记以前去的" ink={PINK.ink} onPress={write} />}
    </Band>
  );
}
