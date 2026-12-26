import { Asset } from "expo-asset";

/** expo-gl reads the file itself; the browser types only know images. */
export async function loadTextureSource(picture: number): Promise<TexImageSource> {
  const [asset] = await Asset.loadAsync(picture);
  if (!asset?.localUri) throw new Error("Picture not in the app");
  return { localUri: asset.localUri } as unknown as TexImageSource;
}
