import { cn } from '@/lib/utils';
import { Slot } from '@rn-primitives/slot';
import { cva, type VariantProps } from 'class-variance-authority';
import * as React from 'react';
import { Platform, Text as RNText, type Role } from 'react-native';

// Text styles, named by purpose. Sizes, line heights and what each is for: src/design/tokens.ts.
// A screen uses only these; hierarchy inside a size comes from weight and color. Titles, names and figures
// are in the heading font, which has one weight: never add a weight class to them.
const BALANCE = Platform.select({ web: 'text-balance' });

const textVariants = cva(
  cn(
    'text-body text-foreground',
    Platform.select({
      web: 'select-text',
    })
  ),
  {
    variants: {
      variant: {
        default: '',
        hero: cn('text-hero font-display', BALANCE),
        display: cn('text-display font-display', BALANCE),
        title: cn('text-title font-display', BALANCE),
        stat: 'text-stat font-display tabular-nums',
        figure: 'text-figure font-display tabular-nums',
        headline: 'text-headline font-semibold',
        body: 'text-body',
        subheadline: 'text-subheadline',
        footnote: 'text-footnote',
        // 科普 reading column.
        readingTitle: cn('text-reading-title font-display', BALANCE),
        readingHeading: cn('text-reading-heading font-display', BALANCE),
        readingLead: 'text-reading-lead text-muted-foreground',
        readingBody: 'text-reading-body',
        readingCaption: 'text-reading-caption text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  }
);

type TextVariantProps = VariantProps<typeof textVariants>;

type TextVariant = NonNullable<TextVariantProps['variant']>;

const ROLE: Partial<Record<TextVariant, Role>> = {
  hero: 'heading',
  display: 'heading',
  title: 'heading',
  readingTitle: 'heading',
  readingHeading: 'heading',
};

const ARIA_LEVEL: Partial<Record<TextVariant, string>> = {
  hero: '1',
  display: '1',
  title: '2',
  readingTitle: '1',
  readingHeading: '2',
};

const TextClassContext = React.createContext<string | undefined>(undefined);

function Text({
  className,
  asChild = false,
  variant = 'default',
  ...props
}: React.ComponentProps<typeof RNText> &
  React.RefAttributes<typeof RNText> &
  TextVariantProps & {
    asChild?: boolean;
  }) {
  const textClass = React.useContext(TextClassContext);
  const Component = asChild ? Slot : RNText;
  return (
    <Component
      className={cn(textVariants({ variant }), textClass, className)}
      role={variant ? ROLE[variant] : undefined}
      // A small-text heading (a grouped section's footnote title, a card's headline) gets a level too, so
      // the web does not read it as a page's h1: 2 for a section, 3 for a card's own title.
      aria-level={(variant ? ARIA_LEVEL[variant] : undefined) ?? (props.role === 'heading' ? (variant === 'headline' ? '3' : '2') : undefined)}
      // Dynamic Type: every text style follows the system text size. Layouts that would
      // clip at accessibility sizes read useWindowDimensions().fontScale and restack.
      allowFontScaling
      {...props}
    />
  );
}

export { Text, TextClassContext };
