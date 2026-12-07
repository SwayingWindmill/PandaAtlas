import { Body, Controller, HttpCode, Inject, Post, Req } from "@nestjs/common";
import { ApiOkResponse, ApiOperation, ApiTags } from "@nestjs/swagger";
import type { IncomingMessage as HttpRequest } from "node:http";
import { Public } from "../../../platform/auth/public.decorator.js";
import { ProblemException } from "../../../platform/http/problem.exception.js";
import { RateLimit } from "../../../platform/rate-limit/rate-limit.decorator.js";
import { RequireCapabilities } from "../../identity/http/access.metadata.js";
import { getActorContext } from "../../identity/http/request-actor.js";
import { ANALYTICS_PORT, type AnalyticsApplication } from "../application/analytics.application.js";
import { AnalyticsBatchDto, AnalyticsResultDto } from "./analytics.dto.js";

@ApiTags("Analytics")
@Controller()
export class AnalyticsController {
  public constructor(@Inject(ANALYTICS_PORT) private readonly analytics: AnalyticsApplication) {}

  @Post("events")
  @Public()
  @HttpCode(200)
  @RateLimit("write", { keyStrategy: "ip" })
  @ApiOperation({ operationId: "recordGuestEvents" })
  @ApiOkResponse({ type: AnalyticsResultDto })
  public recordGuestEvents(@Body() batch: AnalyticsBatchDto) {
    return this.analytics.record(batch, null);
  }

  @Post("me/events")
  @RequireCapabilities("engagement.manage")
  @HttpCode(200)
  @RateLimit("write")
  @ApiOperation({ operationId: "recordMemberEvents" })
  @ApiOkResponse({ type: AnalyticsResultDto })
  public recordMemberEvents(@Req() request: HttpRequest, @Body() batch: AnalyticsBatchDto) {
    const actor = getActorContext(request);
    if (actor === undefined) {
      throw new ProblemException(500, "system.internal", "The actor context is unavailable.");
    }
    return this.analytics.record(batch, actor.accountId);
  }
}
