export function joinNames(names: readonly string[], locale: "zh" | "en"): string {
  if (locale === "zh") return names.join("、");
  return new Intl.ListFormat("en", { type: "conjunction" }).format(names);
}
