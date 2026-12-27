import { Controller, Get, Inject, Optional, Query } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiQuery, ApiServiceUnavailableResponse, ApiTags } from "@nestjs/swagger";
import { Public } from "../../../platform/auth/public.decorator.js";
import { ProblemException } from "../../../platform/http/problem.exception.js";
import { NEWS_PORT, type NewsPort } from "../../news/application/news.application.js";
import { ComparisonCatalogError } from "../application/comparison-catalog.js";
import { LearningCatalogError } from "../application/learning-catalog.js";
import { OverseasStatusCatalogError } from "../application/overseas-status-catalog.js";
import { PandaNewsCatalogError } from "../application/panda-news-catalog.js";
import { VenueNewsCatalogError } from "../application/venue-news-catalog.js";
import { CachedCatalogReader } from "../infrastructure/cached-catalog-reader.js";
import { ComparisonsDto } from "./comparisons.dto.js";
import { LearningCatalogDto } from "./learning.dto.js";
import { OverseasStatusDto } from "./overseas-status.dto.js";
import { PandaNewsDto } from "./panda-news.dto.js";
import { VenueNewsDto } from "./venue-news.dto.js";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

@ApiTags("Comparisons")
@Controller("comparisons")
export class ComparisonsController {
  public constructor(@Inject(CachedCatalogReader) private readonly catalogs: CachedCatalogReader) {}

  @Get()
  @Public()
  @ApiOperation({
    operationId: "listComparisons",
    summary: "Published 比一比: pairs of pandas the team compares side by side, newest first",
  })
  @ApiOkResponse({ type: ComparisonsDto })
  @ApiServiceUnavailableResponse({ description: "The stored comparison catalog is invalid." })
  public async list() {
    try {
      return await this.catalogs.comparisons();
    } catch (error) {
      if (error instanceof ComparisonCatalogError) {
        throw new ProblemException(503, "comparisons.unavailable", "Comparisons are not available.");
      }
      throw error;
    }
  }
}

@ApiTags("Learning")
@Controller("learning")
export class LearningController {
  public constructor(@Inject(CachedCatalogReader) private readonly catalogs: CachedCatalogReader) {}

  @Get()
  @Public()
  @ApiOperation({
    operationId: "getLearningCatalog",
    summary: "Published 科普 articles, terms, face guides, face challenges and month themes",
  })
  @ApiOkResponse({ type: LearningCatalogDto })
  @ApiServiceUnavailableResponse({ description: "The stored learning catalog is missing or invalid." })
  public async getCatalog() {
    try {
      return await this.catalogs.learning();
    } catch (error) {
      if (error instanceof LearningCatalogError) {
        throw new ProblemException(503, "learning.unavailable", "Learning content is not available.");
      }
      throw error;
    }
  }
}

@ApiTags("Overseas status")
@Controller("overseas-status")
export class OverseasStatusController {
  public constructor(@Inject(CachedCatalogReader) private readonly catalogs: CachedCatalogReader) {}

  @Get()
  @Public()
  @ApiOperation({
    operationId: "listOverseasStatus",
    summary: "Published 海外大熊猫状态: location, announced return and quarantine stage, each with its source",
  })
  @ApiOkResponse({ type: OverseasStatusDto })
  @ApiServiceUnavailableResponse({ description: "The stored overseas status catalog is invalid." })
  public async list() {
    try {
      return await this.catalogs.overseasStatus();
    } catch (error) {
      if (error instanceof OverseasStatusCatalogError) {
        throw new ProblemException(503, "overseas_status.unavailable", "Overseas status is not available.");
      }
      throw error;
    }
  }
}

@ApiTags("Panda news")
@Controller("panda-news")
export class PandaNewsController {
  public constructor(@Inject(CachedCatalogReader) private readonly catalogs: CachedCatalogReader) {}

  @Get()
  @Public()
  @ApiOperation({
    operationId: "listPandaNews",
    summary: "Published 熊猫近况: what happened to pandas lately, each with its source, the latest first",
  })
  @ApiOkResponse({ type: PandaNewsDto })
  @ApiServiceUnavailableResponse({ description: "The stored panda news catalog is invalid." })
  public async list() {
    try {
      return await this.catalogs.pandaNews();
    } catch (error) {
      if (error instanceof PandaNewsCatalogError) {
        throw new ProblemException(503, "panda_news.unavailable", "Panda news is not available.");
      }
      throw error;
    }
  }
}

@ApiTags("Venue news")
@Controller("venue-news")
export class VenueNewsController {
  public constructor(
    @Inject(CachedCatalogReader) private readonly catalogs: CachedCatalogReader,
    @Optional() @Inject(NEWS_PORT) private readonly news?: NewsPort,
  ) {}

  @Get()
  @Public()
  @ApiOperation({
    operationId: "listVenueNews",
    summary: "Published 场馆动态: neutral facts from institutions' own announcements, each with its source",
  })
  @ApiQuery({ name: "institution", required: false, description: "Institution slug" })
  @ApiOkResponse({ type: VenueNewsDto })
  @ApiServiceUnavailableResponse({ description: "The stored venue news catalog is invalid." })
  public async list(@Query("institution") institution?: string) {
    if (institution !== undefined && !SLUG.test(institution)) {
      throw new ProblemException(400, "venue_news.institution_invalid", "institution must be a slug.");
    }
    try {
      const allCurated = await this.catalogs.venueNews();
      const curatedItems =
        institution === undefined
          ? allCurated.items
          : allCurated.items.filter((item) => item.institutionSlug === institution);
      const live = this.news ? await this.news.listPublishedOfficialVenueNews(institution) : [];
      if (live.length === 0) {
        return institution === undefined ? allCurated : { version: allCurated.version, items: curatedItems };
      }
      const seenUrls = new Set(curatedItems.map((item) => item.sourceUrl));
      const merged = [
        ...curatedItems,
        ...live.filter((item) => !seenUrls.has(item.sourceUrl)),
      ].sort((a, b) => b.publishedOn.localeCompare(a.publishedOn) || b.updatedAt.localeCompare(a.updatedAt));
      return { version: allCurated.version, items: merged };
    } catch (error) {
      if (error instanceof VenueNewsCatalogError) {
        throw new ProblemException(503, "venue_news.unavailable", "Venue news is not available.");
      }
      throw error;
    }
  }
}
