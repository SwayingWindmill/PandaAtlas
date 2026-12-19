import { Module } from "@nestjs/common";
import { AnalyticsModule } from "../modules/analytics/analytics.module.js";
import { ANALYTICS_PORT, type AnalyticsApplication } from "../modules/analytics/application/analytics.application.js";
import { AuditModule } from "../modules/audit/audit.module.js";
import { AuditEventConsumerService } from "../modules/audit/infrastructure/audit-event-consumer.service.js";
import { BirthdayReminderScannerService } from "../modules/notification/infrastructure/birthday-reminder-scanner.service.js";
import { NotificationEventConsumerService } from "../modules/notification/infrastructure/notification-event-consumer.service.js";
import { NotificationProviderWorkerService } from "../modules/notification/infrastructure/notification-provider-worker.service.js";
import { NotificationModule } from "../modules/notification/notification.module.js";
import { PrivacyRequestProcessorService } from "../modules/privacy/infrastructure/privacy-request-processor.service.js";
import { PrivacyModule } from "../modules/privacy/privacy.module.js";
import { PublicCacheConsumerService } from "../modules/public-read/infrastructure/public-cache-consumer.service.js";
import { PublicReadModule } from "../modules/public-read/public-read.module.js";
import { UpdatesEventConsumerService } from "../modules/updates/infrastructure/updates-event-consumer.service.js";
import { UpdatesModule } from "../modules/updates/updates.module.js";
import { ConfigModule } from "../platform/config/config.module.js";
import { AsyncDownstreamHeartbeat } from "../platform/integration/async-downstream-heartbeat.js";
import { IntegrationModule } from "../platform/integration/integration.module.js";
import { OutboxDispatcherService } from "../platform/integration/outbox-dispatcher.service.js";
import { ObservabilityModule } from "../platform/observability/observability.module.js";
import { StructuredLoggerService } from "../platform/observability/structured-logger.service.js";
import { AsyncDownstreamRunnerService } from "./async-downstream-runner.service.js";

@Module({
  imports: [ConfigModule, IntegrationModule, ObservabilityModule, UpdatesModule, NotificationModule, PrivacyModule, AuditModule, PublicReadModule, AnalyticsModule],
  providers: [
    {
      provide: AsyncDownstreamRunnerService,
      useFactory: (
        dispatcher: OutboxDispatcherService,
        updates: UpdatesEventConsumerService,
        notification: NotificationEventConsumerService,
        privacy: PrivacyRequestProcessorService,
        provider: NotificationProviderWorkerService,
        audit: AuditEventConsumerService,
        publicCache: PublicCacheConsumerService,
        heartbeat: AsyncDownstreamHeartbeat,
        logger: StructuredLoggerService,
        birthdayScanner: BirthdayReminderScannerService,
        analytics: AnalyticsApplication,
      ) =>
        new AsyncDownstreamRunnerService(
          dispatcher,
          updates,
          notification,
          privacy,
          provider,
          audit,
          publicCache,
          heartbeat,
          logger,
          birthdayScanner,
          analytics,
        ),
      inject: [
        OutboxDispatcherService,
        UpdatesEventConsumerService,
        NotificationEventConsumerService,
        PrivacyRequestProcessorService,
        NotificationProviderWorkerService,
        AuditEventConsumerService,
        PublicCacheConsumerService,
        AsyncDownstreamHeartbeat,
        StructuredLoggerService,
        BirthdayReminderScannerService,
        ANALYTICS_PORT,
      ],
    },
  ],
  exports: [AsyncDownstreamRunnerService],
})
export class AsyncJobsModule {}
