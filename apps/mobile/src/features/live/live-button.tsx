import * as WebBrowser from "expo-web-browser";

import { IconButton } from "@/components/page";

import { feedOf } from "./showings";

/** To the live camera of a place, where it has one. We know the hours of a few, and tell them on a page of their own. */
export function LiveButton({ venue, stream }: { venue: string | null; stream: string | null }) {
  const feed = venue ? feedOf(venue) : undefined;
  if (feed) return <IconButton icon="live" label="看直播" href={{ pathname: "/live", params: { at: feed.key } }} />;
  return stream ? <IconButton icon="live" label="看直播" onPress={() => void WebBrowser.openBrowserAsync(stream)} /> : null;
}
