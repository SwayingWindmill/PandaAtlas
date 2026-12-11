export const CONTRIBUTION_REQUIRED_FIELDS = [
  "targetPandaId",
  "fieldKey",
  "value",
  "lastVerifiedOn",
  "sourceTitle",
  "sourceLocator",
] as const;

export type ContributionFieldKey = (typeof CONTRIBUTION_REQUIRED_FIELDS)[number];

export type ContributionFieldValues = Record<ContributionFieldKey, string>;

export type ContributionFieldMessages = Record<ContributionFieldKey, string>;

export type ContributionFieldErrors = Partial<Record<ContributionFieldKey, string>>;

export function validateContributionFields(
  values: ContributionFieldValues,
  messages: ContributionFieldMessages,
): ContributionFieldErrors {
  const errors: ContributionFieldErrors = {};
  for (const field of CONTRIBUTION_REQUIRED_FIELDS) {
    if (!values[field].trim()) {
      errors[field] = messages[field];
    }
  }
  return errors;
}

export function firstInvalidContributionField(
  errors: ContributionFieldErrors,
): ContributionFieldKey | null {
  for (const field of CONTRIBUTION_REQUIRED_FIELDS) {
    if (errors[field]) return field;
  }
  return null;
}
