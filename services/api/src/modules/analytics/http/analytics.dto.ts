import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsIn,
  IsISO8601,
  IsObject,
  IsOptional,
  IsUUID,
  Matches,
  MaxLength,
  ValidateNested,
} from "class-validator";

export class AnalyticsEventDto {
  @ApiProperty({ format: "uuid", description: "Made by the app; a retried event keeps its id." })
  @IsUUID()
  public id!: string;

  @ApiProperty({ example: "panda_view" })
  @MaxLength(40)
  public name!: string;

  @ApiProperty({ format: "date-time" })
  @IsISO8601({ strict: true })
  public occurredAt!: string;

  @ApiPropertyOptional({
    type: "object",
    additionalProperties: { oneOf: [{ type: "string" }, { type: "boolean" }] },
    description: "Only the keys each event allows; values are ids, slugs or enum words.",
  })
  @IsOptional()
  @IsObject()
  public properties?: Record<string, string | boolean>;
}

export class AnalyticsBatchDto {
  @ApiProperty({ format: "uuid", description: "A random id the app makes on first launch." })
  @IsUUID()
  public installId!: string;

  @ApiProperty({ enum: ["ios", "android", "web"] })
  @IsIn(["ios", "android", "web"])
  public platform!: "ios" | "android" | "web";

  @ApiProperty({ example: "1.4.0" })
  @Matches(/^[0-9A-Za-z.+-]{1,32}$/)
  public appVersion!: string;

  @ApiProperty({ type: () => AnalyticsEventDto, isArray: true, minItems: 1, maxItems: 50 })
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ValidateNested({ each: true })
  @Type(() => AnalyticsEventDto)
  public events!: AnalyticsEventDto[];
}

export class AnalyticsResultDto {
  @ApiProperty({ type: Number })
  public declare accepted: number;

  @ApiProperty({ type: Number, description: "Events dropped for an unknown name, an old time or a property not allowed." })
  public declare rejected: number;
}
