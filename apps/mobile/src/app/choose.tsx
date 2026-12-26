import { useQuery } from "@tanstack/react-query";
import { router } from "expo-router";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Choose } from "@/features/my-panda/choose";
import { hasPicture, rosterQueryOptions } from "@/features/roster/roster";

export default function ChooseScreen() {
  const { data: roster, isError, refetch } = useQuery(rosterQueryOptions());
  return (
    <Page>
      {roster ? (
        <View className="-mx-gutter">
          <Choose pandas={roster.filter(hasPicture)} onChosen={() => router.dismissTo("/")} />
        </View>
      ) : isError ? (
        <LoadFailed message="熊猫们暂时没读出来。" onRetry={() => void refetch()} />
      ) : (
        <Text variant="headline">熊猫正在过来</Text>
      )}
    </Page>
  );
}
