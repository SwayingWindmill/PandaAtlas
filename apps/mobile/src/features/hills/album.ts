import type { Art } from "./scene";
import type { Sitter } from "./land";
import { loadTextureSource } from "./load-texture";
import type { Painter, Texture } from "./paint";
import { PAGES, PICTURES } from "./pictures";

/** Large pictures kept at hand. Each takes about 7 MB of the phone's graphics memory. */
const KEPT = 6;

/** The pictures of the hills, loaded into one GL context. `failed` hears of a picture that cannot be read. */
export function createAlbum(painter: Painter, pandas: readonly Sitter[], failed: (error: unknown) => void): Art & { ready: Promise<void> } {
  const pages: Texture[] = [];
  const kept = new Map<number, Texture | null>();

  /** Null while loading, and for good when it cannot be read: the small picture stands in. */
  function keep(key: number, picture: number): Texture | null {
    const found = kept.get(key);
    if (found !== undefined) {
      kept.delete(key);
      kept.set(key, found);
      return found;
    }
    kept.set(key, null);
    loadTextureSource(picture).then((source) => {
      kept.set(key, painter.texture(source));
      const loaded = [...kept].filter((entry): entry is [number, Texture] => entry[1] !== null);
      for (const [old, texture] of loaded.slice(0, Math.max(0, loaded.length - KEPT * 2))) {
        painter.drop(texture);
        kept.delete(old);
      }
    }, failed);
    return null;
  }

  const pictureOf = (index: number) => PICTURES[pandas[index]?.slug ?? ""];
  return {
    ready: Promise.all(
      PAGES.map(async (picture, page) => {
        pages[page] = painter.texture(await loadTextureSource(picture));
      }),
    ).then(() => undefined),
    page(index) {
      const picture = pictureOf(index);
      const texture = picture && pages[picture.page];
      return texture ? { texture, frame: picture.frame } : null;
    },
    close(index) {
      const picture = pictureOf(index);
      return picture ? keep(index, picture.close) : null;
    },
    name(index) {
      const picture = pictureOf(index);
      // A panda renamed since the pictures were made keeps its name in the story only.
      if (!picture || picture.word !== pandas[index]?.name) return null;
      const texture = keep(-1 - index, picture.wordImage);
      return texture ? { texture, shape: picture.wordShape } : null;
    },
  };
}
