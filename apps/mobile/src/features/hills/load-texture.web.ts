import { Asset } from "expo-asset";

export async function loadTextureSource(picture: number): Promise<TexImageSource> {
  const image = new Image();
  image.src = Asset.fromModule(picture).uri;
  await image.decode();
  return image;
}
