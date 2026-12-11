export function normalizeProgressValue(
  value: number | null | undefined,
  max = 100,
): number | null {
  if (typeof value !== "number" || !Number.isFinite(value)) return null;
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  return Math.min(Math.max(value, 0), safeMax);
}

export function formatProgressValueLabel(value: number, max = 100): string {
  const safeMax = Number.isFinite(max) && max > 0 ? max : 100;
  const clamped = Math.min(Math.max(value, 0), safeMax);
  return `${Math.round((clamped / safeMax) * 100)}%`;
}

export function resolveToggleAccessibleName({
  label,
  accessibleContext,
  accessibleContextSeparator = ": ",
  ariaLabel,
}: {
  label: string;
  accessibleContext?: string;
  accessibleContextSeparator?: string;
  ariaLabel?: string;
}): string | undefined {
  const trimmedLabel = label.trim();
  const trimmedContext = accessibleContext?.trim();
  const trimmedAriaLabel = ariaLabel?.trim();

  if (trimmedAriaLabel) {
    if (trimmedAriaLabel.toLocaleLowerCase().startsWith(trimmedLabel.toLocaleLowerCase())) {
      return trimmedAriaLabel;
    }
    return `${trimmedLabel}${accessibleContextSeparator}${trimmedAriaLabel}`;
  }

  if (trimmedContext) {
    return `${trimmedLabel}${accessibleContextSeparator}${trimmedContext}`;
  }

  return undefined;
}

export function buildDescribedBy(...ids: Array<string | null | undefined | false>): string | undefined {
  const tokens: string[] = [];
  for (const id of ids) {
    if (!id) continue;
    for (const token of id.split(/\s+/u)) {
      if (token && !tokens.includes(token)) tokens.push(token);
    }
  }
  return tokens.length > 0 ? tokens.join(" ") : undefined;
}

export function normalizeOtpInput(raw: string, length = 6): string {
  return raw.replace(/\D/gu, "").slice(0, length);
}
