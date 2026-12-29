import { requireOptionalNativeModule } from "expo";

/** What expo-widgets does not tell: see modules/home-widgets. */
interface HomeWidgets {
  /** The widgets on the home screen: with their size on Android, and their family on an iPhone. */
  placed(): Promise<{ name: string; width?: number; height?: number; family?: string }[]>;
  /** Android only, like all below. Whether the launcher can be asked to put a widget on the home screen. */
  canPin?(): boolean;
  /** Has the launcher ask the fan. */
  pin?(name: string): boolean;
  /** What a widget was last given, with the answers it was given since, as JSON. */
  props?(name: string): Promise<string | null>;
}

/** None on the web. */
export const homeWidgets = requireOptionalNativeModule<HomeWidgets>("HomeWidgets");
