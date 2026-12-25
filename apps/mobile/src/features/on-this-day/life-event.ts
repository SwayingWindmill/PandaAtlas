import type { components } from "@zhipanda/api-client";

type Schemas = components["schemas"];
export type LifeEvent = Schemas["PublicLifeEventSummaryDto"];
export type Residency = Schemas["PublicResidencySummaryDto"];
export type Evidence = Schemas["PublicEvidenceSummaryDto"];

function eventText(event: LifeEvent, place: (id: string | undefined) => string | null): string | null {
  const to = place(event.toPlaceId);
  const from = place(event.fromPlaceId);
  switch (event.eventType) {
    case "birth":
      return to ? `在${to}出生` : "出生";
    case "arrival":
      return to ? `抵达${to}` : "抵达新家";
    case "transfer":
      if (from && to) return `从${from}搬到${to}`;
      return to ? `搬到${to}` : "搬家";
    case "return":
      return to ? `回国，住进${to}` : "回国";
    case "public_debut":
      return to ? `在${to}首次与公众见面` : "首次与公众见面";
    case "naming":
      return "有了名字";
    case "death":
      return to ? `在${to}离世` : "离世";
    default:
      return null;
  }
}

/**
 * What a life event was for this panda, or null for a kind the app does not tell. A birth names the mother
 * too; for her it is the day her cub was born, not her own birthday.
 */
export function describeEvent(
  event: LifeEvent,
  place: (placeId: string | undefined) => string | null,
  birthDate: string | null,
): string | null {
  if (event.eventType === "birth" && birthDate && event.occurredOn && birthDate.slice(0, 10) !== event.occurredOn.slice(0, 10)) {
    const at = place(event.toPlaceId);
    return at ? `在${at}迎来幼崽出生` : "迎来幼崽出生";
  }
  return eventText(event, place);
}
