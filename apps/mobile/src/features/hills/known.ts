import { createStoredPref } from "@/lib/stored-pref";

/** The pandas whose faces this fan has found, by id, first one first. They stay on this phone. */
const pref = createStoredPref<readonly string[]>({
  key: "zhipanda:known-faces:v1",
  parse: (stored) => {
    if (!stored) return [];
    try {
      const value: unknown = JSON.parse(stored);
      return Array.isArray(value) ? value.filter((id): id is string => typeof id === "string") : [];
    } catch {
      return [];
    }
  },
  serialize: (ids) => JSON.stringify(ids),
});

export const useKnownFaces = pref.useValue;

export async function rememberFace(id: string): Promise<void> {
  const known = await pref.read();
  if (!known.includes(id)) pref.set([...known, id]);
}
