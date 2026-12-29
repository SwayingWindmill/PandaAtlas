import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { Feed } from "@zhipanda/my-panda/live";
import { SchedulableTriggerInputTypes, cancelScheduledNotificationAsync, getAllScheduledNotificationsAsync, scheduleNotificationAsync } from "expo-notifications";
import { Platform } from "react-native";

import { CHANNEL, mayNotify } from "@/features/notifications/push";
import { reportError } from "@/lib/error-reporting";

import { nextStart } from "./showings";

const PREFIX = "live:";
const QUERY_KEY = ["phone", "live-reminders"] as const;
/** The app's web build, which only we see, has nothing to wake a phone with. */
const canRemind = Platform.OS !== "web";

const scheduled = async () => (await getAllScheduledNotificationsAsync()).map(({ identifier }) => identifier).filter((id) => id.startsWith(PREFIX));
const feedOfReminder = (id: string) => id.split(":")[1]!;

export type Reminded = "set" | "unset" | "refused" | "failed" | "no phone";

/** One notification when a camera goes live the next time. The phone keeps it, and forgets it once it has been shown. */
export function useReminders() {
  const client = useQueryClient();
  const { data } = useQuery({ queryKey: QUERY_KEY, queryFn: scheduled, enabled: canRemind, networkMode: "always", staleTime: 0 });
  return {
    waiting: new Set(data?.map(feedOfReminder)),
    async toggle(feed: Feed): Promise<Reminded> {
      if (!canRemind) return "no phone";
      try {
        const before = (await scheduled()).filter((id) => feedOfReminder(id) === feed.key);
        await Promise.all(before.map((id) => cancelScheduledNotificationAsync(id)));
        if (before.length > 0) return "unset";
        if (!(await mayNotify(true))) return "refused";
        const start = nextStart(feed, new Date());
        await scheduleNotificationAsync({
          // A tap is answered once for each identifier, so every start has its own.
          identifier: `${PREFIX}${feed.key}:${start.getTime()}`,
          content: { title: `${feed.name.zh}在直播了`, body: "点开就能看熊猫。", data: { kind: "live", feed: feed.key } },
          trigger: { type: SchedulableTriggerInputTypes.DATE, date: start, channelId: CHANNEL },
        });
        return "set";
      } catch (error) {
        reportError(error, "mutation");
        return "failed";
      } finally {
        await client.invalidateQueries({ queryKey: QUERY_KEY });
      }
    },
  };
}
