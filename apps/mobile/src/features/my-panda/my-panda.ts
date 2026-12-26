



/** The one panda a fan chose. It stays on this device; no account is needed. */
export interface MyPanda {
  id: string;
  slug: string;
  name: string;
}

export function parseMyPanda(stored: string | null): MyPanda | null {
  if (!stored) return null;
  try {
    const value = JSON.parse(stored) as Partial<MyPanda> | null;
    if (typeof value?.id !== "string" || typeof value.slug !== "string" || typeof value.name !== "string") return null;
    return { id: value.id, slug: value.slug, name: value.name };
  } catch {
    return null;
  }
}
