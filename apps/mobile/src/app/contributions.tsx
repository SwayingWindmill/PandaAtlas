import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";
import { View } from "react-native";

import { LoadFailed } from "@/components/load-failed";
import { Page } from "@/components/page";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { contributionsQueryOptions } from "@/features/corrections/submissions";
import { statusLabel } from "@/features/corrections/correction";
import { shortDay } from "@/features/engagement/seen";
import { pandaIndexQueryOptions } from "@/features/pandas/pandas";
import { useAccount } from "@/features/session/account";
import { failedWithoutData } from "@/lib/query-failed";
import { useRefetchOnFocus } from "@/lib/use-focus-refetch";

/** The mistakes a fan pointed out, and what became of each. */
export default function ContributionsScreen() {
  const { accountId, unavailable } = useAccount();
  const list = useQuery({ ...contributionsQueryOptions(accountId ?? ""), enabled: accountId !== null });
  useRefetchOnFocus(list.refetch, accountId !== null);
  const { data: index } = useQuery(pandaIndexQueryOptions());
  const pandas = useMemo(() => new Map(index?.map((panda) => [panda.id, panda])), [index]);
  return (
    <Page title="我指出的错误">
      {unavailable || failedWithoutData(list) ? <LoadFailed message="暂时打不开。" onRetry={() => void list.refetch()} /> : null}
      {list.data?.length === 0 ? <Text variant="headline">还没有。在熊猫的故事下面点「哪里写错了」，就会记在这里。</Text> : null}
      {list.data?.map((item) => {
        const panda = pandas.get(item.targetPandaId);
        return (
          <View key={item.submissionId} className="pb-6">
            <Words
              label={panda?.name ?? "一只熊猫"}
              href={panda ? { pathname: "/pandas/[slug]", params: { slug: panda.slug } } : undefined}
              detail={`${shortDay(item.submittedAt.slice(0, 10))}说的，${statusLabel(item.status)}`}
            />
            {item.statusExplanation ? <Text>{item.statusExplanation}</Text> : null}
          </View>
        );
      })}
    </Page>
  );
}
