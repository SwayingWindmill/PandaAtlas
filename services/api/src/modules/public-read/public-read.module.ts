import { Module } from "@nestjs/common";
import { AppConfig } from "../../platform/config/app-config.js";
import { ConfigModule } from "../../platform/config/config.module.js";
import { DatabaseModule } from "../../platform/database/database.module.js";
import { DatabaseService } from "../../platform/database/database.service.js";
import { IntegrationModule } from "../../platform/integration/integration.module.js";
import { PgmqService } from "../../platform/integration/pgmq.service.js";
import { PUBLIC_READ_PORT } from "./application/public-read.application.js";
import { PublicReadController } from "./http/public-read.controller.js";
import { CachingPublicReadRepository } from "./infrastructure/caching-public-read.repository.js";
import { PostgresPublicReadRepository } from "./infrastructure/postgres-public-read.repository.js";
import { PublicCacheConsumerService } from "./infrastructure/public-cache-consumer.service.js";
import { loadPublicDeliveryState } from "./infrastructure/public-delivery-state.js";
import { DEFAULT_GENERATION_TTL_MS, PublicReadCache } from "./infrastructure/public-read-cache.js";

@Module({
  imports: [ConfigModule, DatabaseModule, IntegrationModule],
  controllers: [PublicReadController],
  providers: [
    {
      provide: PublicReadCache,
      useFactory: (database: DatabaseService) =>
        new PublicReadCache({
          loadGeneration: () => loadPublicDeliveryState(database).then((state) => state.token),
        }),
      inject: [DatabaseService],
    },
    {
      provide: PUBLIC_READ_PORT,
      useFactory: (database: DatabaseService, cache: PublicReadCache) =>
        new CachingPublicReadRepository(new PostgresPublicReadRepository(database, cache), cache),
      inject: [DatabaseService, PublicReadCache],
    },
    {
      provide: PublicCacheConsumerService,
      useFactory: (database: DatabaseService, pgmq: PgmqService, cache: PublicReadCache, config: AppConfig) =>
        new PublicCacheConsumerService(database, pgmq, cache, {
          loadChangedAtMs: () => loadPublicDeliveryState(database).then((state) => state.changedAtMs),
          settleWindowMs:
            config.environment === "production" || config.environment === "staging"
              ? DEFAULT_GENERATION_TTL_MS + 1_000
              : 0,
        }),
      inject: [DatabaseService, PgmqService, PublicReadCache, AppConfig],
    },
  ],
  exports: [PUBLIC_READ_PORT, PublicReadCache, PublicCacheConsumerService],
})
export class PublicReadModule {}
