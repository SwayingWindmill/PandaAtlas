import { SwitchRow } from "@/components/grouped-list";
import { ChartColumn } from "@/components/icons";
import { tapHaptic } from "@/lib/haptics";

import { analyticsConsent, setAnalyticsConsent } from "./analytics";

export const ANALYTICS_FOOTNOTE = "记录你看了哪些熊猫和场馆、用了哪些功能，只用来改进 app。关掉后不再记录，还没发出的也会删掉。";

/** 帮助改进吱熊猫: the first-launch answer, changeable later. Off drops the events not sent yet. */
export function AnalyticsSwitch({ separator }: { separator?: boolean }) {
  const consent = analyticsConsent.useValue();
  if (consent === null) return null;
  return (
    <SwitchRow
      glyph={ChartColumn}
      label="帮助改进吱熊猫"
      value={consent === "granted"}
      separator={separator}
      onChange={(next) => {
        tapHaptic();
        setAnalyticsConsent(next ? "granted" : "declined");
      }}
    />
  );
}
