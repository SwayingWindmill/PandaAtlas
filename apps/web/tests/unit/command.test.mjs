import assert from "node:assert/strict";
import test from "node:test";

import {
  getComboboxAriaProps,
  getNextCommandIndex,
  matchesCommandFilter,
  resolveActiveCommandIndex,
  shouldSelectOnEnter,
} from "../../components/ui/command-logic.ts";

test("matchesCommandFilter matches value and keywords case-insensitively", () => {
  const keywords = ["美香", "Mei Xiang", "mei-xiang"];

  assert.equal(matchesCommandFilter("panda-1", "", keywords), true);
  assert.equal(matchesCommandFilter("panda-1", "   ", keywords), true);
  assert.equal(matchesCommandFilter("panda-1", "PANDA-1", keywords), true);
  assert.equal(matchesCommandFilter("panda-1", "美香", keywords), true);
  assert.equal(matchesCommandFilter("panda-1", "mei xiang", keywords), true);
  assert.equal(matchesCommandFilter("panda-1", "MEI-XIANG", keywords), true);
  assert.equal(matchesCommandFilter("panda-1", "xi-lun", keywords), false);
});

test("getNextCommandIndex handles ArrowDown, ArrowUp, Home, and End navigation", () => {
  assert.equal(getNextCommandIndex(0, 3, "ArrowDown"), 1);
  assert.equal(getNextCommandIndex(2, 3, "ArrowDown"), 2);
  assert.equal(getNextCommandIndex(2, 3, "ArrowDown", true), 0);

  assert.equal(getNextCommandIndex(2, 3, "ArrowUp"), 1);
  assert.equal(getNextCommandIndex(0, 3, "ArrowUp"), 0);
  assert.equal(getNextCommandIndex(0, 3, "ArrowUp", true), 2);

  assert.equal(getNextCommandIndex(2, 3, "Home"), 0);
  assert.equal(getNextCommandIndex(0, 3, "End"), 2);

  assert.equal(getNextCommandIndex(-1, 3, "ArrowDown"), 0);
  assert.equal(getNextCommandIndex(-1, 3, "ArrowUp"), 2);
  assert.equal(getNextCommandIndex(0, 0, "ArrowDown"), -1);
});

test("resolveActiveCommandIndex preserves valid active ID and falls back to first item", () => {
  assert.equal(resolveActiveCommandIndex(["opt-a", "opt-b", "opt-c"], "opt-b"), 1);
  assert.equal(resolveActiveCommandIndex(["opt-a", "opt-b", "opt-c"], "opt-missing"), 0);
  assert.equal(resolveActiveCommandIndex(["opt-a", "opt-b", "opt-c"], null), 0);
  assert.equal(resolveActiveCommandIndex([], "opt-a"), -1);
});

test("shouldSelectOnEnter guards against IME composition and defaultPrevented", () => {
  assert.equal(shouldSelectOnEnter("Enter", false, false), true);
  assert.equal(shouldSelectOnEnter("Enter", true, false), false);
  assert.equal(shouldSelectOnEnter("Enter", false, true), false);
  assert.equal(shouldSelectOnEnter("ArrowDown", false, false), false);
});

test("getComboboxAriaProps omits aria-controls and aria-activedescendant when closed", () => {
  assert.deepEqual(
    getComboboxAriaProps({
      isOpen: false,
      listId: "cmd-list",
      activeOptionId: "opt-1",
    }),
    {
      role: "combobox",
      "aria-autocomplete": "list",
      "aria-expanded": false,
    },
  );

  assert.deepEqual(
    getComboboxAriaProps({
      isOpen: true,
      listId: "cmd-list",
      activeOptionId: "opt-1",
    }),
    {
      role: "combobox",
      "aria-autocomplete": "list",
      "aria-expanded": true,
      "aria-controls": "cmd-list",
      "aria-activedescendant": "opt-1",
    },
  );

  assert.deepEqual(
    getComboboxAriaProps({
      isOpen: true,
      listId: "cmd-list",
      activeOptionId: null,
    }),
    {
      role: "combobox",
      "aria-autocomplete": "list",
      "aria-expanded": true,
      "aria-controls": "cmd-list",
    },
  );
});
