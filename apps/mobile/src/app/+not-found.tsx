import { router } from "expo-router";

import { Page } from "@/components/page";
import { Note } from "@/components/words";

/** A link to a page the app no longer has. */
export default function NotFoundScreen() {
  return (
    <Page title="这里没有熊猫">
      <Note action="回到山坡上" onAction={() => router.dismissTo("/")}>
        这个链接指的地方已经不在了。
      </Note>
    </Page>
  );
}
