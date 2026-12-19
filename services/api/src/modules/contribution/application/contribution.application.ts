import type { DatabaseTransaction } from "../../../platform/database/database.service.js";
import { DomainError } from "../../../platform/errors/domain-error.js";
import type { PandaReferencePort } from "../../panda/application/panda.application.js";

export const MAX_CONTRIBUTION_ASSERTIONS = 50;
export const MAX_CONTRIBUTION_SOURCES = 50;
export const MAX_ASSERTION_SOURCE_KEYS = 20;
export const MAX_ASSERTION_VALUE_BYTES = 16_384;
export const MAX_ASSERTION_VALUE_DEPTH = 10;

export type AssertionValueViolation = "missing" | "unserializable" | "too_large" | "too_deep";

const UTF8_ENCODER = new TextEncoder();

function exceedsJsonDepth(value: unknown, depth: number, ancestors: Set<object>): boolean {
  if (typeof value !== "object" || value === null) return false;
  if (depth >= MAX_ASSERTION_VALUE_DEPTH || ancestors.has(value)) return true;
  ancestors.add(value);
  try {
    const children = Array.isArray(value) ? value : Object.values(value);
    for (const child of children) {
      if (exceedsJsonDepth(child, depth + 1, ancestors)) return true;
    }
    return false;
  } finally {
    ancestors.delete(value);
  }
}

export function validateAssertionValue(value: unknown): AssertionValueViolation | undefined {
  if (value === undefined) return "missing";
  let serialized: string | undefined;
  try {
    serialized = JSON.stringify(value);
  } catch {
    return "unserializable";
  }
  if (typeof serialized !== "string") return "unserializable";
  if (UTF8_ENCODER.encode(serialized).byteLength > MAX_ASSERTION_VALUE_BYTES) return "too_large";
  if (exceedsJsonDepth(value, 0, new Set())) return "too_deep";
  return undefined;
}

export type ContributionSubmissionType = "correction" | "sourced_information";
export type ContributionSourceKind = "url" | "publication" | "document" | "other";
export type ContributionCertainty = "confirmed" | "provisional";

export type ContributionJsonValue =
  | string
  | number
  | boolean
  | null
  | ContributionJsonValue[]
  | { [key: string]: ContributionJsonValue };

export interface ContributionAssertionInput {
  assertionKey: string;
  fieldKey: string;
  value: ContributionJsonValue;
  certainty: ContributionCertainty;
  lastVerifiedOn: string;
  sourceKeys: string[];
}

export interface ContributionReviewAssertion {
  assertionKey: string;
  fieldKey: string;
  value: ContributionJsonValue;
  certainty: ContributionCertainty;
  lastVerifiedOn: string;
  sourceIds: string[];
}

export interface ContributionSourceInput {
  sourceKey: string;
  sourceKind: ContributionSourceKind;
  title: string;
  locator: string;
  publisher?: string;
  publishedOn?: string;
}

export interface SubmitContributionInput {
  accountId: string;
  submissionType: ContributionSubmissionType;
  targetPandaId: string;
  publicVersionSeen: string;
  assertions: ContributionAssertionInput[];
  sources: ContributionSourceInput[];
  correlationId: string;
}

export interface ContributionRecord {
  submissionId: string;
  submissionType: ContributionSubmissionType;
  targetPandaId: string;
  publicVersionSeen: string;
  revisionNumber: number;
  status: ContributorStatus;
  statusExplanation?: string;
  submittedAt: Date;
}

export interface ContributionSourceRecord extends Omit<ContributionSourceInput, "sourceKey"> {
  sourceId: string;
}

export interface ContributionReviewSurface {
  submissionId: string;
  contributorAccountId?: string;
  targetPandaId: string;
  revisionNumber: number;
  publicVersionSeen: string;
  assertions: ContributionReviewAssertion[];
  sources: ContributionSourceRecord[];
}

export interface ContributionRepository {
  submit(input: SubmitContributionInput): Promise<ContributionRecord>;
  listOwn(accountId: string): Promise<ContributionRecord[]>;
  getOwn(accountId: string, submissionId: string): Promise<ContributionRecord | undefined>;
  getReviewSurface(submissionId: string): Promise<ContributionReviewSurface | undefined>;
}

export interface ContributionReviewPort {
  getReviewSurface(submissionId: string): Promise<ContributionReviewSurface | undefined>;
}

// A contribution is submitted, then carries one review outcome.
export const CONTRIBUTOR_STATUSES = ["submitted", "accepted", "not_accepted", "duplicate", "out_of_scope"] as const;
export type ContributorStatus = (typeof CONTRIBUTOR_STATUSES)[number];
export type ContributionReviewStatus = Exclude<ContributorStatus, "submitted">;

export interface ContributionReviewOutcomeInput {
  submissionId: string;
  revisionNumber: number;
  status: ContributionReviewStatus;
  explanation: string;
  decisionId: string;
  actorAccountId: string;
  correlationId: string;
}

// Records a Review decision's contributor-visible outcome in the decision's transaction.
export interface ContributionReviewParticipant {
  recordReviewOutcome(transaction: DatabaseTransaction, input: ContributionReviewOutcomeInput): Promise<void>;
}

export type ContributionPort = ContributionRepository;

export const CONTRIBUTION_PORT = Symbol("CONTRIBUTION_PORT");
export const CONTRIBUTION_REVIEW_PORT = Symbol("CONTRIBUTION_REVIEW_PORT");
export const CONTRIBUTION_REVIEW_PARTICIPANT = Symbol("CONTRIBUTION_REVIEW_PARTICIPANT");

export class ContributionApplication implements ContributionPort, ContributionReviewPort {
  public constructor(
    private readonly repository: ContributionRepository,
    private readonly pandas: PandaReferencePort,
  ) {}

  public async submit(input: SubmitContributionInput): Promise<ContributionRecord> {
    if (input.assertions.length === 0) {
      throw new DomainError("invalid", "contribution.assertionsRequired", "A contribution requires at least one assertion.");
    }
    if (input.assertions.length > MAX_CONTRIBUTION_ASSERTIONS) {
      throw new DomainError(
        "invalid",
        "contribution.tooManyAssertions",
        `A contribution may include at most ${MAX_CONTRIBUTION_ASSERTIONS} assertions.`,
      );
    }
    if (input.sources.length === 0) {
      throw new DomainError("invalid", "contribution.sourcesRequired", "A contribution requires at least one source.");
    }
    if (input.sources.length > MAX_CONTRIBUTION_SOURCES) {
      throw new DomainError(
        "invalid",
        "contribution.tooManySources",
        `A contribution may include at most ${MAX_CONTRIBUTION_SOURCES} sources.`,
      );
    }
    const keys = input.assertions.map((assertion) => assertion.assertionKey);
    if (new Set(keys).size !== keys.length) {
      throw new DomainError(
        "invalid",
        "contribution.duplicateAssertionKey",
        "Contribution assertion keys must be unique within a revision.",
      );
    }
    const sourceKeys = input.sources.map((source) => source.sourceKey);
    if (new Set(sourceKeys).size !== sourceKeys.length) {
      throw new DomainError(
        "invalid",
        "contribution.duplicateSourceKey",
        "Contribution source keys must be unique within a revision.",
      );
    }
    const knownSourceKeys = new Set(sourceKeys);
    for (const assertion of input.assertions) {
      if (assertion.sourceKeys.length > MAX_ASSERTION_SOURCE_KEYS) {
        throw new DomainError(
          "invalid",
          "contribution.tooManyAssertionSourceKeys",
          `Each contribution assertion may cite at most ${MAX_ASSERTION_SOURCE_KEYS} sources.`,
        );
      }
      if (
        assertion.sourceKeys.length === 0 ||
        assertion.sourceKeys.some((sourceKey) => !knownSourceKeys.has(sourceKey))
      ) {
        throw new DomainError(
          "invalid",
          "contribution.unknownSource",
          "Every contribution assertion must cite at least one of the contribution's sources.",
        );
      }
      const valueViolation = validateAssertionValue(assertion.value);
      if (valueViolation !== undefined) {
        throw new DomainError(
          "invalid",
          "contribution.invalidAssertionValue",
          `Assertion value must be valid JSON within ${MAX_ASSERTION_VALUE_BYTES} UTF-8 bytes and nesting depth ${MAX_ASSERTION_VALUE_DEPTH}.`,
        );
      }
    }
    if (!(await this.pandas.exists(input.targetPandaId))) {
      throw new DomainError("not_found", "contribution.targetNotFound", "The contributed panda does not exist.");
    }
    return this.repository.submit(input);
  }

  public listOwn(accountId: string): Promise<ContributionRecord[]> {
    return this.repository.listOwn(accountId);
  }

  public getOwn(accountId: string, submissionId: string): Promise<ContributionRecord | undefined> {
    return this.repository.getOwn(accountId, submissionId);
  }

  public getReviewSurface(submissionId: string): Promise<ContributionReviewSurface | undefined> {
    return this.repository.getReviewSurface(submissionId);
  }
}
