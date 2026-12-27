import { Module } from "@nestjs/common";
import { AppConfig } from "../../platform/config/app-config.js";
import { ConfigModule } from "../../platform/config/config.module.js";
import { DatabaseModule } from "../../platform/database/database.module.js";
import { DatabaseService } from "../../platform/database/database.service.js";
import { NewsModule } from "../news/news.module.js";
import { PublicCacheConsumerService } from "../public-read/infrastructure/public-cache-consumer.service.js";
import { PublicReadModule } from "../public-read/public-read.module.js";
import {
  ComparisonsController,
  LearningController,
  OverseasStatusController,
  PandaNewsController,
  VenueNewsController,
} from "./http/catalog.controllers.js";
import { CachedCatalogReader } from "./infrastructure/cached-catalog-reader.js";
import { PostgresJsonCatalogStore } from "./infrastructure/postgres-json-catalog.store.js";

@Module({
  imports: [ConfigModule, DatabaseModule, NewsModule, PublicReadModule],
  controllers: [LearningController, OverseasStatusController, VenueNewsController, PandaNewsController, ComparisonsController],
  providers: [
    {
      provide: PostgresJsonCatalogStore,
      useFactory: (database: DatabaseService) => new PostgresJsonCatalogStore(database),
      inject: [DatabaseService],
    },
    {
      provide: CachedCatalogReader,
      useFactory: (
        store: PostgresJsonCatalogStore,
        config: AppConfig,
        publicCacheConsumer?: PublicCacheConsumerService,
      ) => {
        const reader = new CachedCatalogReader(store, { ttlMs: config.catalogCacheTtlSeconds * 1_000 });
        publicCacheConsumer?.registerInvalidator(() => reader.invalidate());
        return reader;
      },
      inject: [
        PostgresJsonCatalogStore,
        AppConfig,
        { token: PublicCacheConsumerService, optional: true },
      ],
    },
  ],
  exports: [PostgresJsonCatalogStore, CachedCatalogReader],
})
export class CatalogModule {}
