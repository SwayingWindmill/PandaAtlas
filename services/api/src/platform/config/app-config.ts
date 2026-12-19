import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

export type AppEnvironment = "development" | "test" | "staging" | "production";
export type LogLevel = "trace" | "debug" | "info" | "warn" | "error" | "fatal";
export type OpsAlertWebhookFormat = "feishu" | "wecom" | "generic";
export type NewsSourceTier = "institution" | "official" | "media" | "fan";

export interface AppleRevocationConfig {
  clientId: string;
  teamId: string;
  keyId: string;
  privateKey: string;
  encryptionKey: Uint8Array<ArrayBuffer>;
  tokenEndpoint: string;
  revokeEndpoint: string;
}

export interface AliyunSmsConfig {
  accessKeyId: string;
  accessKeySecret: string;
  signName: string;
  templateCode: string;
}

export interface EnvironmentConfig {
  APP_ENV: AppEnvironment;
  HOST: string;
  PORT: number;
  CORS_ALLOW_ORIGINS: string[];
  DATABASE_URL: string | undefined;
  DATABASE_CONNECTION_MODE: "direct" | "hyperdrive";
  DATABASE_SSL_CA_CERT: string | undefined;
  DB_POOL_MAX: number;
  DB_CONNECTION_TIMEOUT_MS: number;
  DB_IDLE_TIMEOUT_MS: number;
  DB_MAX_LIFETIME_SECONDS: number;
  DB_STATEMENT_TIMEOUT_MS: number;
  DB_IDLE_TRANSACTION_TIMEOUT_MS: number;
  SUPABASE_URL: string | undefined;
  SUPABASE_SECRET_KEY: string | undefined;
  SUPABASE_JWT_AUDIENCE: string;
  AUTH_RECENT_WINDOW_SECONDS: number;
  AUTH_JWKS_TIMEOUT_MS: number;
  LOG_LEVEL: LogLevel;
  RESEND_API_KEY: string | undefined;
  RESEND_FROM_EMAIL: string | undefined;
  EXPO_ACCESS_TOKEN: string | undefined;
  EXPO_PUSH_ENDPOINT: string;
  APPLE_CLIENT_ID: string;
  APPLE_TEAM_ID: string | undefined;
  APPLE_KEY_ID: string | undefined;
  APPLE_PRIVATE_KEY: string | undefined;
  APPLE_TOKEN_ENCRYPTION_KEY: string | undefined;
  APPLE_TOKEN_ENDPOINT: string;
  APPLE_REVOKE_ENDPOINT: string;
  ASK_ENABLED: boolean;
  ASK_GLOBAL_DAILY_CAP: number;
  CATALOG_CACHE_TTL_SECONDS: number;
  NEWS_INGEST_TOKEN: string | undefined;
  NEWS_AUTO_PUBLISH_TIERS: NewsSourceTier[];
  OPS_ALERT_WEBHOOK_URL: string | undefined;
  OPS_ALERT_WEBHOOK_FORMAT: OpsAlertWebhookFormat;
  SEND_SMS_HOOK_SECRET: string | undefined;
  ALIYUN_SMS: AliyunSmsConfig | undefined;
}

const APP_ENVIRONMENTS = new Set<AppEnvironment>([
  "development",
  "test",
  "staging",
  "production",
]);
const LOG_LEVELS = new Set<LogLevel>(["trace", "debug", "info", "warn", "error", "fatal"]);
const OPS_ALERT_WEBHOOK_FORMATS = new Set<OpsAlertWebhookFormat>(["feishu", "wecom", "generic"]);
const NEWS_SOURCE_TIERS = new Set<NewsSourceTier>(["institution", "official", "media", "fan"]);

function parseInteger(
  value: unknown,
  fallback: number,
  name: string,
  minimum: number,
  maximum: number,
): number {
  const parsed = value === undefined || value === "" ? fallback : Number(value);
  if (!Number.isInteger(parsed) || parsed < minimum || parsed > maximum) {
    throw new Error(`${name} must be an integer between ${minimum} and ${maximum}`);
  }
  return parsed;
}

function parseOrigins(value: unknown, appEnv: AppEnvironment): string[] {
  if (typeof value !== "string" || value.trim() === "") {
    if (appEnv === "production" || appEnv === "staging") {
      throw new Error("CORS_ALLOW_ORIGINS is required in staging and production");
    }
    return ["http://localhost:3000"];
  }

  return value
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean);
}

function parseBoolean(value: unknown, fallback: boolean, name: string): boolean {
  if (value === undefined || value === "") return fallback;
  if (value === true || value === "true") return true;
  if (value === false || value === "false") return false;
  throw new Error(`${name} must be true or false`);
}

function optionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : undefined;
}

function parseSupabaseUrl(value: unknown): string | undefined {
  const raw = optionalString(value);
  return raw?.replace(/\/+$/, "");
}

export const DEFAULT_EXPO_PUSH_ENDPOINT = "https://exp.host/--/api/v2/push/send";

function parseHttpsUrlWithLocalHttp(raw: string, envName: string, appEnv: AppEnvironment): string {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new Error(`${envName} must be a valid URL`);
  }
  const isLocalHttp =
    parsed.protocol === "http:" &&
    (appEnv === "development" || appEnv === "test") &&
    (parsed.hostname === "127.0.0.1" || parsed.hostname === "localhost");
  if (parsed.protocol !== "https:" && !isLocalHttp) {
    throw new Error(`${envName} must use https`);
  }
  return parsed.toString();
}

export function parseOpsAlertWebhookUrl(value: unknown, appEnv: AppEnvironment): string | undefined {
  const raw = optionalString(value);
  if (raw === undefined) return undefined;
  return parseHttpsUrlWithLocalHttp(raw, "OPS_ALERT_WEBHOOK_URL", appEnv);
}

export function parseExpoPushEndpoint(value: unknown, appEnv: AppEnvironment): string {
  const raw = optionalString(value) ?? DEFAULT_EXPO_PUSH_ENDPOINT;
  return parseHttpsUrlWithLocalHttp(raw, "EXPO_PUSH_ENDPOINT", appEnv);
}

export function parseOpsAlertWebhookFormat(value: unknown): OpsAlertWebhookFormat {
  const raw = optionalString(value)?.toLowerCase() ?? "feishu";
  if (!OPS_ALERT_WEBHOOK_FORMATS.has(raw as OpsAlertWebhookFormat)) {
    throw new Error("OPS_ALERT_WEBHOOK_FORMAT must be feishu, wecom, or generic");
  }
  return raw as OpsAlertWebhookFormat;
}

function parseBase64Key32(raw: string): string {
  const cleaned = raw.replace(/\s+/g, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(cleaned) || Buffer.from(cleaned, "base64").length !== 32) {
    throw new Error("APPLE_TOKEN_ENCRYPTION_KEY must be base64 for a 32-byte key");
  }
  return cleaned;
}

function parseApplePrivateKey(value: unknown): string | undefined {
  const raw = optionalString(value);
  return raw?.replace(/\\n/g, "\n");
}

function parseAppleEndpoint(value: unknown, fallback: string, name: string, appEnv: AppEnvironment): string {
  const raw = optionalString(value) ?? fallback;
  return parseHttpsUrlWithLocalHttp(raw, name, appEnv);
}

function parseNewsIngestToken(value: unknown): string | undefined {
  const raw = optionalString(value);
  if (raw !== undefined && raw.length < 16) {
    throw new Error("NEWS_INGEST_TOKEN must be at least 16 characters");
  }
  return raw;
}

function parseNewsAutoPublishTiers(value: unknown): NewsSourceTier[] {
  if (value === undefined) return ["institution", "official"];
  if (typeof value !== "string") {
    throw new Error("NEWS_AUTO_PUBLISH_TIERS entries must be institution, official, media, or fan");
  }
  const items = value
    .split(",")
    .map((entry) => entry.trim().toLowerCase())
    .filter(Boolean);
  for (const tier of items) {
    if (!NEWS_SOURCE_TIERS.has(tier as NewsSourceTier)) {
      throw new Error("NEWS_AUTO_PUBLISH_TIERS entries must be institution, official, media, or fan");
    }
  }
  return [...new Set(items)] as NewsSourceTier[];
}

function parseSendSmsHookSecret(value: unknown): string | undefined {
  const raw = optionalString(value);
  if (raw === undefined) return undefined;
  const base64 = raw.replace(/^v1,/, "").replace(/^whsec_/, "");
  if (!/^[A-Za-z0-9+/]+={0,2}$/.test(base64) || Buffer.from(base64, "base64").length < 24) {
    throw new Error("SEND_SMS_HOOK_SECRET must be the Supabase hook secret (v1,whsec_<base64>)");
  }
  return base64;
}

function parseAliyunSms(input: Record<string, unknown>): AliyunSmsConfig | undefined {
  const accessKeyId = optionalString(input.ALIYUN_SMS_ACCESS_KEY_ID);
  const accessKeySecret = optionalString(input.ALIYUN_SMS_ACCESS_KEY_SECRET);
  const signName = optionalString(input.ALIYUN_SMS_SIGN_NAME);
  const templateCode = optionalString(input.ALIYUN_SMS_TEMPLATE_CODE);
  if (!accessKeyId && !accessKeySecret && !signName && !templateCode) return undefined;
  if (!accessKeyId || !accessKeySecret || !signName || !templateCode) {
    throw new Error(
      "ALIYUN_SMS_ACCESS_KEY_ID, ALIYUN_SMS_ACCESS_KEY_SECRET, ALIYUN_SMS_SIGN_NAME, and ALIYUN_SMS_TEMPLATE_CODE must all be set together",
    );
  }
  return { accessKeyId, accessKeySecret, signName, templateCode };
}

export function validateEnvironment(
  input: Record<string, unknown>,
): EnvironmentConfig & Record<string, unknown> {
  const rawAppEnv = input.APP_ENV ?? "development";
  if (typeof rawAppEnv !== "string" || !APP_ENVIRONMENTS.has(rawAppEnv as AppEnvironment)) {
    throw new Error("APP_ENV must be development, test, staging, or production");
  }

  const appEnv = rawAppEnv as AppEnvironment;
  const corsAllowOrigins = parseOrigins(input.CORS_ALLOW_ORIGINS, appEnv);
  const databaseUrl = optionalString(input.DATABASE_URL);
  const databaseConnectionMode = input.DATABASE_CONNECTION_MODE ?? "direct";
  if (databaseConnectionMode !== "direct" && databaseConnectionMode !== "hyperdrive") {
    throw new Error("DATABASE_CONNECTION_MODE must be direct or hyperdrive");
  }
  if (databaseConnectionMode === "hyperdrive" && databaseUrl !== undefined) {
    throw new Error("Hyperdrive connections must be created inside each Worker request; do not set DATABASE_URL.");
  }
  const supabaseUrl = parseSupabaseUrl(input.SUPABASE_URL);
  if ((appEnv === "production" || appEnv === "staging") && databaseConnectionMode === "direct" && databaseUrl === undefined) {
    throw new Error("DATABASE_URL is required in staging and production");
  }
  if ((appEnv === "production" || appEnv === "staging") && supabaseUrl === undefined) {
    throw new Error("SUPABASE_URL is required in staging and production");
  }

  const rawLogLevel = input.LOG_LEVEL ?? "info";
  if (typeof rawLogLevel !== "string" || !LOG_LEVELS.has(rawLogLevel as LogLevel)) {
    throw new Error("LOG_LEVEL must be trace, debug, info, warn, error, or fatal");
  }

  const appleTeamId = optionalString(input.APPLE_TEAM_ID);
  const appleKeyId = optionalString(input.APPLE_KEY_ID);
  const applePrivateKey = parseApplePrivateKey(input.APPLE_PRIVATE_KEY);
  const rawAppleEncryptionKey = optionalString(input.APPLE_TOKEN_ENCRYPTION_KEY);
  const appleSecretFlags = [appleTeamId, appleKeyId, applePrivateKey, rawAppleEncryptionKey];
  if (appleSecretFlags.some((entry) => entry !== undefined) && appleSecretFlags.some((entry) => entry === undefined)) {
    throw new Error("APPLE_TEAM_ID, APPLE_KEY_ID, APPLE_PRIVATE_KEY, and APPLE_TOKEN_ENCRYPTION_KEY must all be set together");
  }
  const appleEncryptionKey = rawAppleEncryptionKey === undefined ? undefined : parseBase64Key32(rawAppleEncryptionKey);

  return {
    ...input,
    APP_ENV: appEnv,
    HOST: typeof input.HOST === "string" && input.HOST.trim() !== "" ? input.HOST : "0.0.0.0",
    PORT: parseInteger(input.PORT, 3001, "PORT", 1, 65_535),
    CORS_ALLOW_ORIGINS: corsAllowOrigins,
    DATABASE_URL: databaseUrl,
    DATABASE_CONNECTION_MODE: databaseConnectionMode,
    DATABASE_SSL_CA_CERT: optionalString(input.DATABASE_SSL_CA_CERT),
    DB_POOL_MAX: parseInteger(input.DB_POOL_MAX, 1, "DB_POOL_MAX", 1, 10),
    DB_CONNECTION_TIMEOUT_MS: parseInteger(
      input.DB_CONNECTION_TIMEOUT_MS,
      5_000,
      "DB_CONNECTION_TIMEOUT_MS",
      100,
      60_000,
    ),
    DB_IDLE_TIMEOUT_MS: parseInteger(
      input.DB_IDLE_TIMEOUT_MS,
      10_000,
      "DB_IDLE_TIMEOUT_MS",
      1_000,
      300_000,
    ),
    DB_MAX_LIFETIME_SECONDS: parseInteger(
      input.DB_MAX_LIFETIME_SECONDS,
      300,
      "DB_MAX_LIFETIME_SECONDS",
      30,
      3_600,
    ),
    DB_STATEMENT_TIMEOUT_MS: parseInteger(
      input.DB_STATEMENT_TIMEOUT_MS,
      10_000,
      "DB_STATEMENT_TIMEOUT_MS",
      100,
      120_000,
    ),
    DB_IDLE_TRANSACTION_TIMEOUT_MS: parseInteger(
      input.DB_IDLE_TRANSACTION_TIMEOUT_MS,
      5_000,
      "DB_IDLE_TRANSACTION_TIMEOUT_MS",
      100,
      120_000,
    ),
    SUPABASE_URL: supabaseUrl,
    SUPABASE_SECRET_KEY: optionalString(input.SUPABASE_SECRET_KEY),
    SUPABASE_JWT_AUDIENCE:
      optionalString(input.SUPABASE_JWT_AUDIENCE) ?? "authenticated",
    AUTH_RECENT_WINDOW_SECONDS: parseInteger(
      input.AUTH_RECENT_WINDOW_SECONDS,
      900,
      "AUTH_RECENT_WINDOW_SECONDS",
      60,
      86_400,
    ),
    AUTH_JWKS_TIMEOUT_MS: parseInteger(
      input.AUTH_JWKS_TIMEOUT_MS,
      5_000,
      "AUTH_JWKS_TIMEOUT_MS",
      100,
      30_000,
    ),
    LOG_LEVEL: rawLogLevel as LogLevel,
    RESEND_API_KEY: optionalString(input.RESEND_API_KEY),
    RESEND_FROM_EMAIL: optionalString(input.RESEND_FROM_EMAIL),
    EXPO_ACCESS_TOKEN: optionalString(input.EXPO_ACCESS_TOKEN),
    EXPO_PUSH_ENDPOINT: parseExpoPushEndpoint(input.EXPO_PUSH_ENDPOINT, appEnv),
    APPLE_CLIENT_ID: optionalString(input.APPLE_CLIENT_ID) ?? "com.zhipanda.app",
    APPLE_TEAM_ID: appleTeamId,
    APPLE_KEY_ID: appleKeyId,
    APPLE_PRIVATE_KEY: applePrivateKey,
    APPLE_TOKEN_ENCRYPTION_KEY: appleEncryptionKey,
    APPLE_TOKEN_ENDPOINT: parseAppleEndpoint(
      input.APPLE_TOKEN_ENDPOINT,
      "https://appleid.apple.com/auth/token",
      "APPLE_TOKEN_ENDPOINT",
      appEnv,
    ),
    APPLE_REVOKE_ENDPOINT: parseAppleEndpoint(
      input.APPLE_REVOKE_ENDPOINT,
      "https://appleid.apple.com/auth/revoke",
      "APPLE_REVOKE_ENDPOINT",
      appEnv,
    ),
    // 问问熊猫 stays off unless a deploy turns it on; the cap bounds paid model and search use.
    ASK_ENABLED: parseBoolean(input.ASK_ENABLED, false, "ASK_ENABLED"),
    ASK_GLOBAL_DAILY_CAP: parseInteger(input.ASK_GLOBAL_DAILY_CAP, 30, "ASK_GLOBAL_DAILY_CAP", 0, 10_000),
    CATALOG_CACHE_TTL_SECONDS: parseInteger(
      input.CATALOG_CACHE_TTL_SECONDS,
      60,
      "CATALOG_CACHE_TTL_SECONDS",
      0,
      3_600,
    ),
    NEWS_INGEST_TOKEN: parseNewsIngestToken(input.NEWS_INGEST_TOKEN),
    NEWS_AUTO_PUBLISH_TIERS: parseNewsAutoPublishTiers(input.NEWS_AUTO_PUBLISH_TIERS),
    OPS_ALERT_WEBHOOK_URL: parseOpsAlertWebhookUrl(input.OPS_ALERT_WEBHOOK_URL, appEnv),
    OPS_ALERT_WEBHOOK_FORMAT: parseOpsAlertWebhookFormat(input.OPS_ALERT_WEBHOOK_FORMAT),
    SEND_SMS_HOOK_SECRET: parseSendSmsHookSecret(input.SEND_SMS_HOOK_SECRET),
    ALIYUN_SMS: parseAliyunSms(input),
  };
}

@Injectable()
export class AppConfig {
  public constructor(private readonly config: ConfigService<EnvironmentConfig, true>) {}

  public get environment(): AppEnvironment {
    return this.config.get("APP_ENV", { infer: true });
  }

  public get host(): string {
    return this.config.get("HOST", { infer: true });
  }

  public get port(): number {
    return this.config.get("PORT", { infer: true });
  }

  public get corsAllowOrigins(): string[] {
    return this.config.get("CORS_ALLOW_ORIGINS", { infer: true });
  }

  public get databaseUrl(): string | undefined {
    return this.config.get("DATABASE_URL", { infer: true });
  }

  public get databaseSslCaCert(): string | undefined {
    return this.config.get("DATABASE_SSL_CA_CERT", { infer: true });
  }

  public get databasePoolMax(): number {
    return this.config.get("DB_POOL_MAX", { infer: true });
  }

  public get databaseConnectionTimeoutMs(): number {
    return this.config.get("DB_CONNECTION_TIMEOUT_MS", { infer: true });
  }

  public get databaseIdleTimeoutMs(): number {
    return this.config.get("DB_IDLE_TIMEOUT_MS", { infer: true });
  }

  public get databaseMaxLifetimeSeconds(): number {
    return this.config.get("DB_MAX_LIFETIME_SECONDS", { infer: true });
  }

  public get databaseStatementTimeoutMs(): number {
    return this.config.get("DB_STATEMENT_TIMEOUT_MS", { infer: true });
  }

  public get databaseIdleTransactionTimeoutMs(): number {
    return this.config.get("DB_IDLE_TRANSACTION_TIMEOUT_MS", { infer: true });
  }

  public get supabaseUrl(): string | undefined {
    return this.config.get("SUPABASE_URL", { infer: true });
  }

  public get supabaseSecretKey(): string | undefined {
    return this.config.get("SUPABASE_SECRET_KEY", { infer: true });
  }

  public get supabaseJwtIssuer(): string | undefined {
    return this.supabaseUrl === undefined ? undefined : `${this.supabaseUrl}/auth/v1`;
  }

  public get supabaseJwksUrl(): URL | undefined {
    return this.supabaseUrl === undefined
      ? undefined
      : new URL(`${this.supabaseUrl}/auth/v1/.well-known/jwks.json`);
  }

  public get supabaseJwtAudience(): string {
    return this.config.get("SUPABASE_JWT_AUDIENCE", { infer: true });
  }

  public get recentAuthWindowSeconds(): number {
    return this.config.get("AUTH_RECENT_WINDOW_SECONDS", { infer: true });
  }

  public get authJwksTimeoutMs(): number {
    return this.config.get("AUTH_JWKS_TIMEOUT_MS", { infer: true });
  }

  public get logLevel(): LogLevel {
    return this.config.get("LOG_LEVEL", { infer: true });
  }

  public get resendApiKey(): string | undefined {
    return this.config.get("RESEND_API_KEY", { infer: true });
  }

  public get resendFromEmail(): string | undefined {
    return this.config.get("RESEND_FROM_EMAIL", { infer: true });
  }

  public get expoAccessToken(): string | undefined {
    return this.config.get("EXPO_ACCESS_TOKEN", { infer: true });
  }

  public get expoPushEndpoint(): string {
    return this.config.get("EXPO_PUSH_ENDPOINT", { infer: true });
  }

  public get askEnabled(): boolean {
    return this.config.get("ASK_ENABLED", { infer: true });
  }

  public get askGlobalDailyCap(): number {
    return this.config.get("ASK_GLOBAL_DAILY_CAP", { infer: true });
  }

  public get catalogCacheTtlSeconds(): number {
    return this.config.get("CATALOG_CACHE_TTL_SECONDS", { infer: true });
  }

  public get newsIngestToken(): string | undefined {
    return this.config.get("NEWS_INGEST_TOKEN", { infer: true });
  }

  public get newsAutoPublishTiers(): readonly NewsSourceTier[] {
    return this.config.get("NEWS_AUTO_PUBLISH_TIERS", { infer: true });
  }

  public get opsAlertWebhookUrl(): string | undefined {
    return this.config.get("OPS_ALERT_WEBHOOK_URL", { infer: true });
  }

  public get opsAlertWebhookFormat(): OpsAlertWebhookFormat {
    return this.config.get("OPS_ALERT_WEBHOOK_FORMAT", { infer: true });
  }

  /** The base64 key Supabase Auth signs Send SMS hook calls with; undefined leaves the hook closed. */
  public get sendSmsHookSecret(): string | undefined {
    return this.config.get("SEND_SMS_HOOK_SECRET", { infer: true });
  }

  public get aliyunSms(): AliyunSmsConfig | undefined {
    return this.config.get("ALIYUN_SMS", { infer: true });
  }

  public get appleRevocation(): AppleRevocationConfig | undefined {
    const teamId = this.config.get("APPLE_TEAM_ID", { infer: true });
    const keyId = this.config.get("APPLE_KEY_ID", { infer: true });
    const privateKey = this.config.get("APPLE_PRIVATE_KEY", { infer: true });
    const rawEncryptionKey = this.config.get("APPLE_TOKEN_ENCRYPTION_KEY", { infer: true });
    if (
      teamId === undefined ||
      keyId === undefined ||
      privateKey === undefined ||
      rawEncryptionKey === undefined
    ) {
      return undefined;
    }
    return {
      clientId: this.config.get("APPLE_CLIENT_ID", { infer: true }),
      teamId,
      keyId,
      privateKey,
      encryptionKey: new Uint8Array(Buffer.from(rawEncryptionKey, "base64")),
      tokenEndpoint: this.config.get("APPLE_TOKEN_ENDPOINT", { infer: true }),
      revokeEndpoint: this.config.get("APPLE_REVOKE_ENDPOINT", { infer: true }),
    };
  }
}
