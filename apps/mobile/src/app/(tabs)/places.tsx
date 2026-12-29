import { useQuery } from "@tanstack/react-query";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { MapPage } from "@/features/map/map-page";
import { useMyPanda, useNow } from "@/features/my-panda/store";
import { rosterQueryOptions } from "@/features/roster/roster";

export default function PlacesScreen() {
  const now = useNow();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  // The map starts at the home of the fan's own panda, so it waits until that is known.
  const mine = useMyPanda();
  if (roster?.some(({ home }) => home) && mine) return <MapPage roster={roster} clock={now} />;
  return (
    <Page tab title="去看它">
      {isError ? <LoadFailed message="熊猫的家暂时没读出来。" onRetry={() => void refetch()} /> : <Text variant="headline">正在问它们都住哪</Text>}
    </Page>
  );
}
