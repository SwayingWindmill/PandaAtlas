import { router } from "expo-router";
import { type ComponentRef, useRef, useState } from "react";
import { Pressable, StyleSheet, View } from "react-native";
import Animated from "react-native-reanimated";
import Svg, { Defs, Line, LinearGradient, Rect, Stop } from "react-native-svg";
import { useCSSVariable } from "uniwind";

import { useStacked } from "@/components/grouped-list";
import { PandaThumb } from "@/components/panda-thumb";
import { ProgressRing } from "@/components/progress-ring";
import { RemoteImage } from "@/components/remote-image";
import { Scrim } from "@/components/scrim";
import { Button } from "@/components/ui/button";
import { Text } from "@/components/ui/text";
import { PAGE_ENTER } from "@/design/motion";
import { semantic } from "@/design/tokens";
import { useInstitutionHero } from "@/features/institutions/institution-hero";
import type { InstitutionDetail } from "@/features/institutions/institutions";
import { openPanda } from "@/features/pandas/panda-row";
import type { PandaListItem } from "@/features/pandas/pandas";
import { longDate } from "@/features/pandas/profile";
import { track } from "@/features/analytics/analytics";
import { exportTicketImage } from "@/features/visits/ticket-export";
import { VisitPhotoCollage } from "@/features/visits/visit-photo-collage";
import type { LocalVisitPhoto } from "@/features/visits/visit-photos-model";
import { HAIRLINE, concentric } from "@/lib/surface";
import { useIOSColors } from "@/lib/theme";
import { cn } from "@/lib/utils";

const HERO_HEIGHT = 168;
const NOTCH_SIZE = 24;
const EMPTY_PHOTOS: LocalVisitPhoto[] = [];
const INNER_RADIUS = concentric(semantic.radius.card.value, semantic.spacing.inset.value);

export type TicketInstitution = Pick<InstitutionDetail, "slug" | "name" | "meta" | "residents">;

function chunkPandas(pandas: readonly PandaListItem[], perRow: number): PandaListItem[][] {
  const rows: PandaListItem[][] = [];
  for (let i = 0; i < pandas.length; i += perRow) {
    rows.push(pandas.slice(i, i + perRow));
  }
  return rows;
}

/**
 * Collectible notched check-in souvenir ticket shown right after saving a venue visit
 * or when reopening a visit entry from 看猫日记.
 */
export function SouvenirTicket({
  institution,
  facilityName,
  visitedOn,
  visitCount,
  note,
  photos = EMPTY_PHOTOS,
  photoNotice = null,
  newlyLitPandas,
  seenIds,
  queuedOffline = false,
  showVisitsLink = true,
  doneLabel = "返回场馆页",
  onOpenPanda = openPanda,
  onDone,
}: {
  institution: TicketInstitution;
  facilityName: string;
  visitedOn: string;
  visitCount: number;
  note: string | null;
  photos?: readonly LocalVisitPhoto[];
  photoNotice?: string | null;
  newlyLitPandas: PandaListItem[];
  seenIds: ReadonlySet<string>;
  queuedOffline?: boolean;
  showVisitsLink?: boolean;
  doneLabel?: string;
  onOpenPanda?: (pandaSlug: string) => void;
  onDone: () => void;
}) {
  const colors = useIOSColors();
  const stacked = useStacked();
  const [tint, cardGround] = useCSSVariable(["--color-highlight-soft", "--color-card"]);
  const hero = useInstitutionHero(institution.residents);
  const ticketRef = useRef<ComponentRef<typeof View> | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState(false);

  const totalResidents = institution.residents.length;
  const venueSeenCount = institution.residents.filter((panda) => seenIds.has(panda.id)).length;
  const pct = totalResidents > 0 ? Math.round((venueSeenCount / totalResidents) * 100) : 0;
  const allSeenAtVenue = totalResidents > 0 && venueSeenCount >= totalResidents;

  const shownPandas = newlyLitPandas.slice(0, 6);
  const extraCount = newlyLitPandas.length > 6 ? newlyLitPandas.length - 6 : 0;
  const perRow = shownPandas.length === 4 ? 2 : 3;
  const pandaRows = stacked ? shownPandas.map((p) => [p]) : chunkPandas(shownPandas, perRow);

  const dateBadge = visitCount > 1 ? `${longDate(visitedOn)}　第 ${visitCount} 次到访` : longDate(visitedOn);
  const subtitle = [
    institution.meta || null,
    facilityName !== institution.name ? facilityName : null,
    "线下逛园纪念票根",
  ]
    .filter(Boolean)
    .join("　");

  async function handleExportTicket() {
    if (exporting) return;
    setExporting(true);
    setExportError(false);
    try {
      track("share", { kind: "visit_ticket", slug: institution.slug });
      await exportTicketImage(ticketRef, institution.slug, visitedOn);
    } catch {
      setExportError(true);
    } finally {
      setExporting(false);
    }
  }

  return (
    <Animated.View entering={PAGE_ENTER} className="gap-stack">
      <View
        ref={ticketRef}
        collapsable={false}
        accessibilityLabel={`${institution.name}的逛园纪念票根`}
        className="rounded-card bg-card dark:border-hairline dark:border-border"
        style={{ borderCurve: "continuous" }}
      >
        <View
          className="overflow-hidden rounded-t-card bg-media-placeholder"
          style={{ height: HERO_HEIGHT, borderCurve: "continuous" }}
        >
          {hero ? (
            <>
              <RemoteImage
                source={hero.url}
                style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                contentFit="cover"
                accessible={false}
                transition={0}
              />
              <Scrim id="souvenir-ticket-hero" height="72%" />
            </>
          ) : (
            <Svg aria-hidden style={StyleSheet.absoluteFill} width="100%" height="100%" preserveAspectRatio="none">
              <Defs>
                <LinearGradient id="souvenir-ticket-plate" x1="0" y1="0" x2="0" y2="1">
                  <Stop offset="0" stopColor={String(tint)} stopOpacity={1} />
                  <Stop offset="0.7" stopColor={String(tint)} stopOpacity={0.45} />
                  <Stop offset="1" stopColor={String(cardGround)} stopOpacity={1} />
                </LinearGradient>
              </Defs>
              <Rect x="0" y="0" width="100%" height="100%" fill="url(#souvenir-ticket-plate)" />
            </Svg>
          )}

          <View className="flex-1 justify-between p-inset">
            <View
              className={cn(
                "self-start rounded-pill px-2.5 py-1",
                hero ? "bg-glass-fallback" : "bg-background/85",
              )}
            >
              <Text
                variant="footnote"
                className={cn("font-semibold tabular-nums", hero ? "text-on-media" : "text-foreground")}
              >
                {dateBadge}
              </Text>
            </View>
            <View className="gap-0.5">
              <Text variant="title" className={hero ? "text-on-media" : "text-foreground"} numberOfLines={2}>
                {institution.name}
              </Text>
              <Text
                variant="footnote"
                className={hero ? "text-on-media/85" : "text-muted-foreground"}
                numberOfLines={1}
              >
                {subtitle}
              </Text>
            </View>
          </View>
        </View>

        {/* Left and right semi-circle ticket notches + dashed tear line */}
        <View
          className="relative h-6 justify-center"
          aria-hidden
          importantForAccessibility="no-hide-descendants"
        >
          <View className="px-5">
            <Svg height={2} width="100%">
              <Line
                x1="0"
                y1="1"
                x2="100%"
                y2="1"
                stroke={colors.separator}
                strokeWidth={1}
                strokeDasharray="5 4"
              />
            </Svg>
          </View>
          <View
            style={{
              position: "absolute",
              left: -NOTCH_SIZE / 2,
              width: NOTCH_SIZE,
              height: NOTCH_SIZE,
              borderRadius: NOTCH_SIZE / 2,
              backgroundColor: colors.background,
              borderWidth: colors.scheme === "dark" ? HAIRLINE : 0,
              borderColor: colors.separator,
            }}
          />
          <View
            style={{
              position: "absolute",
              left: -2,
              width: 4,
              height: NOTCH_SIZE - 2,
              backgroundColor: colors.background,
            }}
          />
          <View
            style={{
              position: "absolute",
              right: -NOTCH_SIZE / 2,
              width: NOTCH_SIZE,
              height: NOTCH_SIZE,
              borderRadius: NOTCH_SIZE / 2,
              backgroundColor: colors.background,
              borderWidth: colors.scheme === "dark" ? HAIRLINE : 0,
              borderColor: colors.separator,
            }}
          />
          <View
            style={{
              position: "absolute",
              right: -2,
              width: 4,
              height: NOTCH_SIZE - 2,
              backgroundColor: colors.background,
            }}
          />
        </View>

        <View className="gap-4 px-inset pt-1 pb-inset">
          {note ? (
            <View
              className="bg-background px-3.5 py-2.5"
              style={{ borderRadius: INNER_RADIUS, borderCurve: "continuous" }}
            >
              <Text variant="subheadline" className="text-foreground">
                {`「${note}」`}
              </Text>
            </View>
          ) : null}

          {photos.length > 0 ? (
            <View className="gap-1.5">
              <View className="flex-row items-baseline justify-between gap-2">
                <Text variant="footnote" className="font-semibold text-foreground">
                  当日实拍
                </Text>
                <Text variant="footnote" className="text-muted-foreground tabular-nums">
                  {`${photos.length} 张`}
                </Text>
              </View>
              <VisitPhotoCollage photos={photos} />
            </View>
          ) : null}

          <View className="gap-stack-tight">
            <View className="flex-row items-baseline justify-between gap-2">
              <Text variant="footnote" className="font-semibold text-foreground tabular-nums">
                {newlyLitPandas.length > 0 ? `当日点亮见过　${newlyLitPandas.length} 只` : "本次未标记见过大熊猫"}
              </Text>
              {allSeenAtVenue ? (
                <Text variant="footnote" className="font-semibold text-primary">
                  这里的你都认识了
                </Text>
              ) : extraCount > 0 ? (
                <Text variant="footnote" className="text-muted-foreground tabular-nums">
                  {`另有 ${extraCount} 只`}
                </Text>
              ) : null}
            </View>

            {pandaRows.length > 0 ? (
              <View className="gap-2">
                {pandaRows.map((row, rowIndex) => (
                  <View key={rowIndex} className={cn("gap-2", stacked ? "flex-col" : "flex-row")}>
                    {row.map((panda) => (
                      <Pressable
                        key={panda.id}
                        role="link"
                        accessibilityLabel={`查看${panda.name}资料`}
                        onPress={() => onOpenPanda(panda.slug)}
                        className={cn(
                          "min-h-11 items-center gap-1.5 bg-background px-2 py-2.5 active:opacity-75",
                          !stacked && "min-w-0 flex-1",
                        )}
                        style={{ borderRadius: INNER_RADIUS, borderCurve: "continuous" }}
                      >
                        <PandaThumb pandaId={panda.id} name={panda.name} size={44} shape="round" />
                        <Text variant="footnote" className="font-semibold" numberOfLines={1}>
                          {panda.name}
                        </Text>
                      </Pressable>
                    ))}
                    {!stacked && row.length < perRow && pandaRows.length > 1
                      ? Array.from({ length: perRow - row.length }, (_, padIndex) => (
                          <View key={`pad-${padIndex}`} className="min-w-0 flex-1" aria-hidden />
                        ))
                      : null}
                  </View>
                ))}
              </View>
            ) : (
              <Text variant="footnote" className="text-muted-foreground">
                已记下本次逛园足迹
              </Text>
            )}
          </View>

          <View
            className={cn(
              "border-t-hairline border-border pt-3",
              stacked ? "gap-2.5" : "flex-row items-center justify-between gap-3",
            )}
          >
            {totalResidents > 0 ? (
              <View className={cn("flex-row items-center gap-3", !stacked && "min-w-0 flex-1")}>
                <ProgressRing
                  size="regular"
                  value={venueSeenCount / totalResidents}
                  label={`${pct}%`}
                  accessibilityLabel={`本馆已见过 ${venueSeenCount} / ${totalResidents} 只`}
                />
                <View className="min-w-0 flex-1 gap-0.5">
                  <Text variant="subheadline" className="font-semibold tabular-nums" numberOfLines={stacked ? undefined : 1}>
                    {`本馆已见过 ${venueSeenCount} / ${totalResidents} 只`}
                  </Text>
                  <Text variant="footnote" className="text-muted-foreground" numberOfLines={stacked ? undefined : 1}>
                    {allSeenAtVenue ? "住在这里的都已见过" : `还有 ${totalResidents - venueSeenCount} 只待相遇`}
                  </Text>
                </View>
              </View>
            ) : (
              <Text variant="subheadline" className={cn("font-semibold", !stacked && "min-w-0 flex-1")}>
                已收进看猫日记
              </Text>
            )}
            <Text variant="footnote" className="shrink-0 text-muted-foreground">
              吱熊猫　看猫护照
            </Text>
          </View>

          {queuedOffline ? (
            <Text variant="footnote" className="font-medium text-warning" accessibilityLiveRegion="polite">
              已暂存本机，联网后自动同步
            </Text>
          ) : null}
          {photoNotice ? (
            <Text variant="footnote" className="font-medium text-warning" accessibilityLiveRegion="polite">
              {photoNotice}
            </Text>
          ) : null}
        </View>
      </View>

      <View className="gap-2.5">
        <Button onPress={() => void handleExportTicket()} disabled={exporting} accessibilityLabel="生成分享纪念长图">
          <Text>{exporting ? "正在生成长图…" : "生成分享纪念长图"}</Text>
        </Button>
        {exportError ? (
          <Text variant="footnote" className="text-destructive" accessibilityLiveRegion="polite">
            没能生成纪念长图，请再试一次。
          </Text>
        ) : null}
        {showVisitsLink ? (
          <View className={cn("gap-2.5", stacked ? "flex-col" : "flex-row")}>
            <Button
              variant="secondary"
              className={stacked ? undefined : "flex-1"}
              onPress={() => router.push("/visits")}
            >
              <Text>查看看猫日记</Text>
            </Button>
            <Button variant="secondary" className={stacked ? undefined : "flex-1"} onPress={onDone}>
              <Text>{doneLabel}</Text>
            </Button>
          </View>
        ) : (
          <Button variant="secondary" onPress={onDone}>
            <Text>{doneLabel}</Text>
          </Button>
        )}
      </View>
    </Animated.View>
  );
}
