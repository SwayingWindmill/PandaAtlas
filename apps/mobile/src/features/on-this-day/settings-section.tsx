import { ListCell, ListSection } from "@/components/grouped-list";
import { tapHaptic } from "@/lib/haptics";

import { setMemoryPrefs, useMemoryPrefs } from "./prefs";

/** The way back for everything a fan chose to see less of on 那年今天. */
export function OnThisDaySettings() {
  const prefs = useMemoryPrefs();
  if (!prefs?.less.length) return null;
  return (
    <ListSection>
      <ListCell
        label={`恢复少显示的 ${prefs.less.length} 项`}
        tone="tint"
        onPress={() => {
          tapHaptic();
          setMemoryPrefs({ less: [] });
        }}
        last
      />
    </ListSection>
  );
}
