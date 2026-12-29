import { type FacePhoto, eyeAt } from "@zhipanda/my-panda/questions";
import { type ComponentRef, useRef, useState } from "react";
import { Modal, View } from "react-native";

import { Icon } from "@/components/icons";
import { Text } from "@/components/ui/text";
import { Words } from "@/components/words";
import { ASK, ON_PHOTO } from "@/design/colors";
import { track } from "@/features/analytics/analytics";
import { shareCardImage } from "@/features/pandas/share-card";
import type { Shown } from "@/features/portraits/shot";

import { Head } from "./head";

const WIDTH = 286;
const WHITE = { color: ON_PHOTO.ink } as const;
/** As near as the first look in the game. */
const NEAR = 420;
const COUNTED = ["一", "两", "三"] as const;

/** A picture with nothing but the eye on it, to be sent to a friend. */
export function ShareFace({ panda, photo, ground, looks, onClose }: { panda: Shown; photo: FacePhoto; ground: string; looks: number | null; onClose: () => void }) {
  const picture = useRef<ComponentRef<typeof View>>(null);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [x, y] = photo.eyes ? eyeAt(photo) : [500, 500];

  async function send() {
    setBusy(true);
    setFailed(false);
    track("share", { kind: "panda_card", slug: panda.slug });
    try {
      await shareCardImage(picture, panda.slug);
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  }

  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View className="flex-1 items-center justify-center gap-4" style={{ backgroundColor: ASK.veil }} accessibilityViewIsModal>
        <View ref={picture} collapsable={false} accessible accessibilityLabel="要发的图，上面只有一只眼圈" style={{ width: WIDTH, borderRadius: 34, overflow: "hidden", backgroundColor: ground }}>
          <View style={{ height: WIDTH }}><Head slug={panda.slug} photo={photo} width={WIDTH} height={WIDTH} box={[x - NEAR / 2, y - NEAR / 2, NEAR]} /></View>
          <View className="px-5 pt-4 pb-5">
            <Text variant="heading" role="none" style={WHITE}>它是谁？</Text>
            <Text className="pt-0.5" style={WHITE}>{looks ? `我${COUNTED[looks - 1]}眼认出来的，你要几眼？` : "你认得出来吗？"}</Text>
            <View className="flex-row items-center gap-1.5 pt-4">
              <Icon name="eyes" size={24} color={ON_PHOTO.ink} />
              <Text variant="headline" className="font-display" style={WHITE}>吱熊猫</Text>
            </View>
          </View>
        </View>
        <View style={{ width: WIDTH }}><Words main wide label="发出去" disabled={busy} onPress={() => void send()} /></View>
        <Words label="先不发" ink={ON_PHOTO.ink} onPress={onClose} />
        {failed ? <Text accessibilityLiveRegion="polite" style={WHITE}>图没做出来，再试一次。</Text> : null}
      </View>
    </Modal>
  );
}
