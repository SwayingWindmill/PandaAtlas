import assert from "node:assert/strict";
import { test } from "node:test";

import {
  buildDescribedBy,
  formatProgressValueLabel,
  normalizeOtpInput,
  normalizeProgressValue,
  resolveToggleAccessibleName,
} from "../../components/ui/accessibility-helpers.ts";
import {
  firstInvalidContributionField,
  validateContributionFields,
} from "../../features/contribute/validation.ts";

test("normalizeProgressValue clamps finite numbers and rejects non-finite inputs", () => {
  assert.equal(normalizeProgressValue(0), 0);
  assert.equal(normalizeProgressValue(42.5), 42.5);
  assert.equal(normalizeProgressValue(150), 100);
  assert.equal(normalizeProgressValue(-10), 0);
  assert.equal(normalizeProgressValue(5, 10), 5);
  assert.equal(normalizeProgressValue(12, 10), 10);
  assert.equal(normalizeProgressValue(undefined), null);
  assert.equal(normalizeProgressValue(null), null);
  assert.equal(normalizeProgressValue(Number.NaN), null);
});

test("formatProgressValueLabel returns rounded percentage strings", () => {
  assert.equal(formatProgressValueLabel(0, 100), "0%");
  assert.equal(formatProgressValueLabel(33.3333, 100), "33%");
  assert.equal(formatProgressValueLabel(66.6666, 100), "67%");
  assert.equal(formatProgressValueLabel(3, 4), "75%");
});

test("resolveToggleAccessibleName preserves visible label at the start (WCAG 2.5.3)", () => {
  assert.equal(
    resolveToggleAccessibleName({ label: "Favorite Mei Xiang" }),
    undefined,
  );
  assert.equal(
    resolveToggleAccessibleName({
      label: "Favorited",
      accessibleContext: "Mei Xiang",
      accessibleContextSeparator: ": ",
    }),
    "Favorited: Mei Xiang",
  );
  assert.equal(
    resolveToggleAccessibleName({
      label: "已收藏",
      accessibleContext: "美香",
      accessibleContextSeparator: "：",
    }),
    "已收藏：美香",
  );
  assert.equal(
    resolveToggleAccessibleName({
      label: "Email notifications",
      accessibleContext: "Birthday Activity",
      accessibleContextSeparator: ": ",
    }),
    "Email notifications: Birthday Activity",
  );
  // If an ariaLabel is passed that omits the visible label prefix, prepend it to enforce Label in Name.
  assert.equal(
    resolveToggleAccessibleName({
      label: "Seen",
      ariaLabel: "Mei Xiang",
    }),
    "Seen: Mei Xiang",
  );
  // If an ariaLabel already starts with the visible label (case-insensitive), keep it as-is.
  assert.equal(
    resolveToggleAccessibleName({
      label: "Favorited",
      ariaLabel: "Favorited: Mei Xiang",
    }),
    "Favorited: Mei Xiang",
  );
});

test("buildDescribedBy merges and deduplicates IDs cleanly", () => {
  assert.equal(buildDescribedBy(undefined, null, false), undefined);
  assert.equal(buildDescribedBy("field-hint", "field-error"), "field-hint field-error");
  assert.equal(buildDescribedBy("a b", "b c"), "a b c");
});

test("normalizeOtpInput strips non-digits before enforcing the 6-digit limit", () => {
  assert.equal(normalizeOtpInput("123 456"), "123456");
  assert.equal(normalizeOtpInput("123-456"), "123456");
  assert.equal(normalizeOtpInput("  12 34-56 78 "), "123456");
  assert.equal(normalizeOtpInput("ab12cd34ef56"), "123456");
  assert.equal(normalizeOtpInput("123"), "123");
});

test("validateContributionFields flags every empty required field and reports the first invalid field in DOM order", () => {
  const messages = {
    targetPandaId: "Select a target panda.",
    fieldKey: "Enter the field to correct or add.",
    value: "Enter the proposed value.",
    lastVerifiedOn: "Enter the last verified date.",
    sourceTitle: "Enter the source title.",
    sourceLocator: "Enter the source URL or bibliographic locator.",
  };

  const allEmpty = validateContributionFields(
    {
      targetPandaId: "",
      fieldKey: "   ",
      value: "",
      lastVerifiedOn: "",
      sourceTitle: "",
      sourceLocator: "",
    },
    messages,
  );
  assert.deepEqual(Object.keys(allEmpty), [
    "targetPandaId",
    "fieldKey",
    "value",
    "lastVerifiedOn",
    "sourceTitle",
    "sourceLocator",
  ]);
  assert.equal(firstInvalidContributionField(allEmpty), "targetPandaId");

  const partiallyFilled = validateContributionFields(
    {
      targetPandaId: "stable-panda-mei-xiang",
      fieldKey: "birth_date",
      value: "   ",
      lastVerifiedOn: "2026-07-30",
      sourceTitle: "",
      sourceLocator: "https://example.org",
    },
    messages,
  );
  assert.deepEqual(partiallyFilled, {
    value: messages.value,
    sourceTitle: messages.sourceTitle,
  });
  assert.equal(firstInvalidContributionField(partiallyFilled), "value");

  const valid = validateContributionFields(
    {
      targetPandaId: "stable-panda-mei-xiang",
      fieldKey: "birth_date",
      value: "1998-07-22",
      lastVerifiedOn: "2026-07-30",
      sourceTitle: "Zoo profile",
      sourceLocator: "https://example.org",
    },
    messages,
  );
  assert.deepEqual(valid, {});
  assert.equal(firstInvalidContributionField(valid), null);
});
