import type { Route } from "next";

import type { PublicLocale } from "@/lib/locales";

import { learningText, parseTermMarkup, termLocale, type LearningTerm } from "./learning";
import { TermTooltipLink } from "./term-tooltip-link";

/** Renders `[[term|label]]` marks as links to the term page, with its definition on hover or focus. */
export function TermText({
  source,
  locale,
  terms,
  idPrefix,
}: {
  source: string;
  locale: PublicLocale;
  terms: ReadonlyMap<string, LearningTerm>;
  /** Unique per paragraph on the page, so every tooltip id is unique. */
  idPrefix: string;
}) {
  return parseTermMarkup(source).map((piece, index) => {
    if (piece.kind === "text") return piece.value;
    const term = terms.get(piece.slug);
    if (!term) return piece.value;
    const tooltipId = `${idPrefix}-${piece.slug}-${index}`;
    return (
      <TermTooltipLink
        key={tooltipId}
        href={`/${termLocale(term, locale)}/learn/terms/${term.slug}` as Route}
        label={piece.value}
        termTitle={learningText(term.term, locale)}
        definition={learningText(term.definition, locale)}
        tooltipId={tooltipId}
      />
    );
  });
}
