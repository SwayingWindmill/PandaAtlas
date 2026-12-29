import type { PhotoFocus } from "@zhipanda/my-panda";
import type { FamilyMember, FamilyTree } from "@zhipanda/my-panda/family";

export interface FamilyPanda extends FamilyMember {
  name: string;
  /** Its name in the other language, for the search. */
  alias: string | null;
  gone: boolean;
  photo: string | null;
  focus: PhotoFocus | null;
  ground: string | null;
}

export type PandaTree = FamilyTree<FamilyPanda>;
