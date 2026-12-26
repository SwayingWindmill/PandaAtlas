import { Image } from "expo-image";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { HILL_TYPE } from "@/design/hill-type";

import { PICTURES } from "./pictures";
import { Press } from "./press";
import { Ridge } from "./ridge";

export interface Stander {
  id: string;
  slug: string;
  name: string;
  /** What stands under the name. */
  detail?: string;
  /** Said to a screen reader in place of the name. */
  label?: string;
}

export const hasPicture = (panda: { slug: string }) => PICTURES[panda.slug] !== undefined;

/** Up to four pandas side by side behind the edge of a hill, their names on it. All must have a picture. */
export function Standing<T extends Stander>({ pandas, tone, ink, chosen, onPress }: {
  pandas: readonly T[];
  tone: string;
  ink: string;
  /** When pandas are being picked: who is. The others are faint. */
  chosen?: ReadonlySet<string>;
  onPress: (panda: T) => void;
}) {
  const faint = (panda: Stander) => (chosen && !chosen.has(panda.id) ? styles.faint : null);
  return (
    <>
      <View style={styles.standing}>
        {pandas.map((panda) => {
          const picture = PICTURES[panda.slug]!;
          return (
            <Press key={panda.id} role={chosen ? "checkbox" : "link"} checked={chosen?.has(panda.id)} label={panda.label ?? panda.name} onPress={() => onPress(panda)} style={styles.stand}>
              <Image source={picture.plain} style={[{ height: 190 * picture.tall, width: "100%" }, faint(panda)]} contentFit="contain" contentPosition="bottom" />
            </Press>
          );
        })}
        <Ridge edge="rise" color={tone} style={styles.foot} />
      </View>
      <View style={[styles.names, { backgroundColor: tone }]}>
        {pandas.map((panda) => (
          <Pressable key={panda.id} aria-hidden importantForAccessibility="no" accessibilityElementsHidden tabIndex={-1} onPress={() => onPress(panda)} style={[styles.name, faint(panda)]}>
            <Text numberOfLines={1} adjustsFontSizeToFit style={[pandas.length > 3 || panda.name.length > 4 ? HILL_TYPE.action : HILL_TYPE.name, styles.centred, { color: ink }]}>{panda.name}</Text>
            {panda.detail ? <Text style={[HILL_TYPE.body, styles.centred, { color: ink }]}>{panda.detail}</Text> : null}
          </Pressable>
        ))}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  standing: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-evenly", paddingTop: 24, paddingHorizontal: 8 },
  stand: { flex: 1, maxWidth: 190, marginBottom: 8 },
  foot: { bottom: -1 },
  names: { flexDirection: "row", justifyContent: "space-evenly", paddingHorizontal: 8, paddingBottom: 40 },
  name: { flex: 1, maxWidth: 190, alignItems: "center" },
  centred: { textAlign: "center" },
  faint: { opacity: 0.38 },
});
