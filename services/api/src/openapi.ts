import type { INestApplication } from "@nestjs/common";
import { DocumentBuilder, SwaggerModule, type OpenAPIObject } from "@nestjs/swagger";
import { AnalyticsModule } from "./modules/analytics/analytics.module.js";
import { AskModule } from "./modules/ask/ask.module.js";
import { AuditModule } from "./modules/audit/audit.module.js";
import { CatalogModule } from "./modules/catalog/catalog.module.js";
import { ContributionModule } from "./modules/contribution/contribution.module.js";
import { DailyCheckinModule } from "./modules/daily-checkin/daily-checkin.module.js";
import { EngagementModule } from "./modules/engagement/engagement.module.js";
import { GameModule } from "./modules/game/game.module.js";
import { PopularityModule } from "./modules/popularity/popularity.module.js";
import { IdentityModule } from "./modules/identity/identity.module.js";
import { NewsModule } from "./modules/news/news.module.js";
import { NotificationModule } from "./modules/notification/notification.module.js";
import { PrivacyModule } from "./modules/privacy/privacy.module.js";
import { PublicReadModule } from "./modules/public-read/public-read.module.js";
import { PublicationModule } from "./modules/publication/publication.module.js";
import { ReviewModule } from "./modules/review/review.module.js";
import { UpdatesModule } from "./modules/updates/updates.module.js";

function normalizeOpenApi31Nullable(value: unknown): void {
  if (Array.isArray(value)) {
    for (const item of value) normalizeOpenApi31Nullable(item);
    return;
  }
  if (value === null || typeof value !== "object") return;

  const record = value as Record<string, unknown>;
  if (typeof record.nullable === "boolean") {
    const nullable = record.nullable;
    delete record.nullable;
    if (nullable) {
      if (typeof record.type === "string") {
        record.type = [record.type, "null"];
      } else if (typeof record.$ref === "string") {
        const reference = record.$ref;
        delete record.$ref;
        record.anyOf = [{ $ref: reference }, { type: "null" }];
      }
    }
  }
  for (const nested of Object.values(record)) normalizeOpenApi31Nullable(nested);
}

export function createV2OpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle("PandaAtlas V2 API")
    .setDescription("Canonical NestJS V2 HTTP contract for PandaAtlas product and administration APIs.")
    .setVersion("2.0.0")
    .addBearerAuth({ type: "http", scheme: "bearer", bearerFormat: "JWT" }, "supabaseJwt")
    .build();

  const document = SwaggerModule.createDocument(app, config, {
    include: [
      IdentityModule,
      ContributionModule,
      ReviewModule,
      EngagementModule,
      DailyCheckinModule,
      AnalyticsModule,
      GameModule,
      PublicReadModule,
      PublicationModule,
      CatalogModule,
      PopularityModule,
      AskModule,
      UpdatesModule,
      NotificationModule,
      NewsModule,
      PrivacyModule,
      AuditModule,
    ],
    deepScanRoutes: false,
  });
  normalizeOpenApi31Nullable(document);

  return { ...document, openapi: "3.1.0" };
}
