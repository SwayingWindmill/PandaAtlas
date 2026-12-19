import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type, Transform } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsIn,
  IsOptional,
  IsString,
  IsUUID,
  Matches,
  MaxLength,
  MinLength,
  Validate,
  ValidateNested,
  ValidatorConstraint,
  type ValidatorConstraintInterface,
} from "class-validator";
import type {
  ContributionCertainty,
  ContributionSourceKind,
  ContributionSubmissionType,
} from "../application/contribution.application.js";
import {
  CONTRIBUTOR_STATUSES,
  MAX_ASSERTION_SOURCE_KEYS,
  MAX_ASSERTION_VALUE_BYTES,
  MAX_ASSERTION_VALUE_DEPTH,
  MAX_CONTRIBUTION_ASSERTIONS,
  MAX_CONTRIBUTION_SOURCES,
  validateAssertionValue,
  type ContributorStatus,
} from "../application/contribution.application.js";

function trim(value: unknown): unknown {
  return typeof value === "string" ? value.trim() : value;
}

@ValidatorConstraint({ name: "assertionValueBounds", async: false })
class AssertionValueBoundsConstraint implements ValidatorConstraintInterface {
  public validate(value: unknown): boolean {
    return validateAssertionValue(value) === undefined;
  }

  public defaultMessage(): string {
    return `value must be valid JSON within ${MAX_ASSERTION_VALUE_BYTES} UTF-8 bytes and nesting depth ${MAX_ASSERTION_VALUE_DEPTH}`;
  }
}

export class ContributionAssertionDto {
  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/)
  public assertionKey!: string;

  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  public fieldKey!: string;

  @ApiProperty({
    oneOf: [
      { type: "string" },
      { type: "number" },
      { type: "boolean" },
      { type: "array", items: {} },
      { type: "object", additionalProperties: true },
      { type: "null" },
    ],
  })
  @Validate(AssertionValueBoundsConstraint)
  public value!: unknown;

  @ApiProperty({ enum: ["confirmed", "provisional"] })
  @IsIn(["confirmed", "provisional"])
  public certainty!: ContributionCertainty;

  @ApiProperty({ format: "date" })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  public lastVerifiedOn!: string;

  @ApiProperty({ type: String, isArray: true, minItems: 1, maxItems: MAX_ASSERTION_SOURCE_KEYS })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ASSERTION_SOURCE_KEYS)
  @ArrayUnique()
  @IsString({ each: true })
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/, { each: true })
  public sourceKeys!: string[];
}

export class ContributionSourceDto {
  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @Matches(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/)
  public sourceKey!: string;

  @ApiProperty({ enum: ["url", "publication", "document", "other"] })
  @IsIn(["url", "publication", "document", "other"])
  public sourceKind!: ContributionSourceKind;

  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(1)
  @MaxLength(500)
  public title!: string;

  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  public locator!: string;

  @ApiPropertyOptional()
  @Transform(({ value }) => trim(value))
  @IsOptional()
  @IsString()
  @MaxLength(500)
  public publisher?: string;

  @ApiPropertyOptional({ format: "date" })
  @IsOptional()
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  public publishedOn?: string;
}

export class SubmitContributionDto {
  @ApiProperty({ enum: ["correction", "sourced_information"] })
  @IsIn(["correction", "sourced_information"])
  public submissionType!: ContributionSubmissionType;

  @ApiProperty({ format: "uuid" })
  @IsUUID()
  public targetPandaId!: string;

  @ApiProperty()
  @Transform(({ value }) => trim(value))
  @IsString()
  @MinLength(1)
  @MaxLength(255)
  public publicVersionSeen!: string;

  @ApiProperty({
    type: () => ContributionAssertionDto,
    isArray: true,
    minItems: 1,
    maxItems: MAX_CONTRIBUTION_ASSERTIONS,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_CONTRIBUTION_ASSERTIONS)
  @ArrayUnique((assertion: ContributionAssertionDto) => assertion.assertionKey)
  @ValidateNested({ each: true })
  @Type(() => ContributionAssertionDto)
  public assertions!: ContributionAssertionDto[];

  @ApiProperty({
    type: () => ContributionSourceDto,
    isArray: true,
    minItems: 1,
    maxItems: MAX_CONTRIBUTION_SOURCES,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_CONTRIBUTION_SOURCES)
  @ArrayUnique((source: ContributionSourceDto) => source.sourceKey)
  @ValidateNested({ each: true })
  @Type(() => ContributionSourceDto)
  public sources!: ContributionSourceDto[];
}

export class ContributionRecordDto {
  @ApiProperty({ format: "uuid" })
  public declare submissionId: string;

  @ApiProperty({ enum: ["correction", "sourced_information"] })
  public declare submissionType: ContributionSubmissionType;

  @ApiProperty({ format: "uuid" })
  public declare targetPandaId: string;

  @ApiProperty()
  public declare publicVersionSeen: string;

  @ApiProperty({ minimum: 1 })
  public declare revisionNumber: number;

  @ApiProperty({ enum: CONTRIBUTOR_STATUSES })
  public declare status: ContributorStatus;

  @ApiPropertyOptional({ description: "The reviewer's explanation of the status." })
  public declare statusExplanation?: string;

  @ApiProperty({ format: "date-time" })
  public declare submittedAt: string;
}

export class ContributionListDto {
  @ApiProperty({ type: () => ContributionRecordDto, isArray: true })
  public declare items: ContributionRecordDto[];
}

export class ContributionReviewAssertionDto {
  @ApiProperty()
  public declare assertionKey: string;

  @ApiProperty()
  public declare fieldKey: string;

  @ApiProperty({
    oneOf: [
      { type: "string" },
      { type: "number" },
      { type: "boolean" },
      { type: "array", items: {} },
      { type: "object", additionalProperties: true },
      { type: "null" },
    ],
  })
  public declare value: unknown;

  @ApiProperty({ enum: ["confirmed", "provisional"] })
  public declare certainty: ContributionCertainty;

  @ApiProperty({ format: "date" })
  public declare lastVerifiedOn: string;

  @ApiProperty({ type: String, isArray: true })
  public declare sourceIds: string[];
}

export class ContributionReviewSourceDto {
  @ApiProperty()
  public declare sourceId: string;

  @ApiProperty({ enum: ["url", "publication", "document", "other"] })
  public declare sourceKind: ContributionSourceKind;

  @ApiProperty()
  public declare title: string;

  @ApiProperty()
  public declare locator: string;

  @ApiPropertyOptional()
  public declare publisher?: string;

  @ApiPropertyOptional({ format: "date" })
  public declare publishedOn?: string;
}

export class ContributionReviewSurfaceDto {
  @ApiProperty({ format: "uuid" })
  public declare submissionId: string;

  @ApiPropertyOptional({ format: "uuid" })
  public declare contributorAccountId?: string;

  @ApiProperty({ format: "uuid" })
  public declare targetPandaId: string;

  @ApiProperty({ minimum: 1 })
  public declare revisionNumber: number;

  @ApiProperty()
  public declare publicVersionSeen: string;

  @ApiProperty({ type: () => ContributionReviewAssertionDto, isArray: true })
  public declare assertions: ContributionReviewAssertionDto[];

  @ApiProperty({ type: () => ContributionReviewSourceDto, isArray: true })
  public declare sources: ContributionReviewSourceDto[];
}
