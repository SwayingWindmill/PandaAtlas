export type CommandNavigationKey = "ArrowDown" | "ArrowUp" | "Home" | "End";

export interface CommandFilterableItem {
  value: string;
  keywords?: readonly string[];
}

export interface ComboboxAriaInput {
  isOpen: boolean;
  listId: string;
  activeOptionId: string | null | undefined;
}

export interface ComboboxAriaProps {
  role: "combobox";
  "aria-autocomplete": "list";
  "aria-expanded": boolean;
  "aria-controls"?: string;
  "aria-activedescendant"?: string;
}

export function matchesCommandFilter(
  value: string,
  search: string,
  keywords?: readonly string[],
): boolean {
  const needle = search.trim().toLocaleLowerCase();
  if (!needle) return true;

  if (value.toLocaleLowerCase().includes(needle)) {
    return true;
  }

  if (keywords) {
    for (const keyword of keywords) {
      if (keyword && keyword.toLocaleLowerCase().includes(needle)) {
        return true;
      }
    }
  }

  return false;
}

export function resolveActiveCommandIndex(
  itemIds: readonly string[],
  activeId: string | null | undefined,
): number {
  if (itemIds.length === 0) return -1;
  if (!activeId) return 0;
  const index = itemIds.indexOf(activeId);
  return index >= 0 ? index : 0;
}

export function getNextCommandIndex(
  currentIndex: number,
  count: number,
  key: CommandNavigationKey,
  loop = false,
): number {
  if (count <= 0) return -1;

  switch (key) {
    case "Home":
      return 0;
    case "End":
      return count - 1;
    case "ArrowDown": {
      if (currentIndex < 0) return 0;
      const next = currentIndex + 1;
      if (next >= count) return loop ? 0 : count - 1;
      return next;
    }
    case "ArrowUp": {
      if (currentIndex < 0) return count - 1;
      const prev = currentIndex - 1;
      if (prev < 0) return loop ? count - 1 : 0;
      return prev;
    }
  }
}

export function shouldSelectOnEnter(
  key: string,
  isComposing: boolean,
  defaultPrevented: boolean,
): boolean {
  return key === "Enter" && !isComposing && !defaultPrevented;
}

export function getComboboxAriaProps({
  isOpen,
  listId,
  activeOptionId,
}: ComboboxAriaInput): ComboboxAriaProps {
  const props: ComboboxAriaProps = {
    role: "combobox",
    "aria-autocomplete": "list",
    "aria-expanded": isOpen,
  };

  if (isOpen) {
    props["aria-controls"] = listId;
    if (activeOptionId) {
      props["aria-activedescendant"] = activeOptionId;
    }
  }

  return props;
}
