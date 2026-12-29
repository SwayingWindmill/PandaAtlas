import { useQuery } from "@tanstack/react-query";
import { router, useLocalSearchParams } from "expo-router";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Choose } from "@/features/my-panda/choose";
import { hasFace, rosterQueryOptions } from "@/features/roster/roster";

export default function ChooseScreen() {
  // Whoever comes from the page of the widgets goes on there.
  const { then } = useLocalSearchParams<{ then?: string }>();
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  return (
    <Page>
      {roster ? (
        <Choose pandas={roster.filter(hasFace)} onChosen={() => router.dismissTo(then === "widgets" ? "/widgets" : "/")} />
      ) : isError ? (
        <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} />
      ) : (
        <Text variant="headline">熊猫正在过来</Text>
      )}
    </Page>
  );
}
