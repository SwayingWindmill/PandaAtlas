import { cva, type VariantProps } from "class-variance-authority";
import * as React from "react";
import { Platform, Text as RNText, type Role } from "react-native";

import { cn } from "@/lib/utils";

// Each weight of the font is a font of its own, so no style asks for a font weight.
const textVariants = cva(cn("text-body font-body text-ink", Platform.select({ web: "select-text" })), {
  variants: {
    variant: {
      default: "",
      poster: "text-poster font-display",
      display: "text-display font-display",
      heading: "text-heading font-display",
      title: "text-title font-display",
      telling: "text-telling font-display",
      figure: "text-figure font-display",
      headline: "text-headline font-strong",
      body: "text-body",
      footnote: "text-footnote",
      label: "text-label",
      readingHeading: "text-title font-display",
      readingLead: "text-reading-lead font-strong",
      readingBody: "text-reading-body",
      readingCaption: "text-footnote",
    },
  },
  defaultVariants: { variant: "default" },
});

type TextVariant = NonNullable<VariantProps<typeof textVariants>["variant"]>;

const LEVEL: Partial<Record<TextVariant, string>> = { poster: "1", display: "1", heading: "2", title: "2", readingHeading: "2" };

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({ className, variant = "default", ...props }: React.ComponentProps<typeof RNText> & { variant?: TextVariant }) {
  const around = React.useContext(TextClassContext);
  const role: Role | undefined = props.role ?? (LEVEL[variant] ? "heading" : undefined);
  return <RNText className={cn(textVariants({ variant }), around, className)} aria-level={role === "heading" ? (LEVEL[variant] ?? "2") : undefined} {...props} role={role} />;
}

export { Text, TextClassContext };
