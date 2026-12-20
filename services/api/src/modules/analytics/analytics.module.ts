import { Module } from "@nestjs/common";
import { DatabaseModule } from "../../platform/database/database.module.js";
import { DatabaseService } from "../../platform/database/database.service.js";
import { ANALYTICS_PRIVACY_PORT } from "./application/analytics-privacy.port.js";
import { ANALYTICS_PORT, AnalyticsApplication } from "./application/analytics.application.js";
import { AnalyticsController } from "./http/analytics.controller.js";
import {
  PostgresAnalyticsPrivacyQuery,
  PostgresAnalyticsRepository,
} from "./infrastructure/postgres-analytics.repository.js";

@Module({
  imports: [DatabaseModule],
  controllers: [AnalyticsController],
  providers: [
    {
      provide: ANALYTICS_PORT,
      useFactory: (database: DatabaseService) => new AnalyticsApplication(new PostgresAnalyticsRepository(database)),
      inject: [DatabaseService],
    },
    { provide: ANALYTICS_PRIVACY_PORT, useFactory: () => new PostgresAnalyticsPrivacyQuery() },
  ],
  exports: [ANALYTICS_PORT, ANALYTICS_PRIVACY_PORT],
})
export class AnalyticsModule {}
