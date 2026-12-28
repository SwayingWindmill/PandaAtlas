import { ApiExtraModels, ApiProperty, ApiPropertyOptional, getSchemaPath } from "@nestjs/swagger";

export class PandaNewsCountDto {
  @ApiProperty({ description: "What is counted, as in 回国第 13 天." }) public label!: string;
  @ApiProperty({ format: "date", description: "The first day of the count." }) public since!: string;
  @ApiProperty({ type: Number, nullable: true, description: "How many days it takes at least, where that was announced." })
  public days!: number | null;
}

export class PandaNewsEnglishDto {
  @ApiProperty() public title!: string;
  @ApiProperty() public line!: string;
}

export class PandaNewsPhotoDto {
  @ApiProperty() public url!: string;
  @ApiProperty({ description: "Who is in it." }) public pandaSlug!: string;
  @ApiProperty() public credit!: string;
}

@ApiExtraModels(PandaNewsCountDto)
export class PandaNewsItemDto {
  @ApiProperty() public id!: string;
  @ApiProperty({ type: [String], minItems: 1, description: "Who it happened to; the first one stands for all." })
  public pandaSlugs!: string[];
  @ApiProperty({ format: "date" }) public happenedOn!: string;
  @ApiProperty() public title!: string;
  @ApiProperty({ description: "What happened, in one or two sentences that stay true once it is over." }) public line!: string;
  @ApiPropertyOptional({ type: PandaNewsEnglishDto, description: "The same in English." }) public en?: PandaNewsEnglishDto;
  @ApiProperty({ description: "It goes on for a while." }) public ongoing!: boolean;
  // `type` with `nullable` loses the null in the generated client.
  @ApiProperty({ oneOf: [{ $ref: getSchemaPath(PandaNewsCountDto) }, { type: "null" }] })
  public count!: PandaNewsCountDto | null;
  @ApiProperty({ type: [PandaNewsPhotoDto] }) public photos!: PandaNewsPhotoDto[];
  @ApiProperty({ description: "Where it was read (https)." }) public sourceUrl!: string;
  @ApiProperty() public sourcePublisher!: string;
  @ApiProperty({ format: "date", description: "When the source was published." }) public publishedOn!: string;
  @ApiProperty({ format: "date-time", description: "When this entry was last checked against the source." })
  public updatedAt!: string;
}

export class PandaNewsDto {
  @ApiProperty() public version!: string;
  @ApiProperty({ type: [PandaNewsItemDto] }) public items!: PandaNewsItemDto[];
}
