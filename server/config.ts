import { existsSync } from "node:fs";
import { randomInt } from "node:crypto";
import path from "node:path";

export interface Config {
  port: number;
  dataDir: string;
  allowedEmailDomains: string[];
  cookieSecure: boolean;
  facilitatorPin: string;
  /** True when the PIN was generated at start-up rather than configured. */
  facilitatorPinGenerated: boolean;
  simulatorEnabled: boolean;
  simulatorReplySeconds: number;
  seedDemoAccounts: boolean;
  seedDemoPassword: string;
  /** scrypt CPU/memory cost. OWASP's minimum for scrypt is 2^17. */
  scryptN: number;
  /** Tests switch rate limiting off so they can sign in many users quickly. */
  rateLimit: boolean;
  /** Absolute path to the built web client, served when it exists. */
  clientDir: string;
}

function bool(value: string | undefined, fallback: boolean): boolean {
  if (value === undefined || value === "") return fallback;
  return ["1", "true", "yes", "on"].includes(value.toLowerCase());
}

function int(value: string | undefined, fallback: number): number {
  const n = Number.parseInt(value ?? "", 10);
  return Number.isFinite(n) ? n : fallback;
}

export function loadConfig(overrides: Partial<Config> = {}): Config {
  if (existsSync(".env")) process.loadEnvFile(".env");
  const env = process.env;

  const configuredPin = (env.FACILITATOR_PIN ?? "").trim();
  const pin = configuredPin || String(randomInt(100000, 1000000));

  return {
    port: int(env.PORT, 3000),
    dataDir: path.resolve(env.DATA_DIR ?? "./data"),
    allowedEmailDomains: (env.ALLOWED_EMAIL_DOMAINS ?? "algomau.ca")
      .split(",")
      .map((d) => d.trim().toLowerCase())
      .filter(Boolean),
    cookieSecure: bool(env.COOKIE_SECURE, false),
    facilitatorPin: pin,
    facilitatorPinGenerated: !configuredPin,
    simulatorEnabled: bool(env.SIMULATOR_ENABLED, true),
    simulatorReplySeconds: Math.max(1, int(env.SIMULATOR_REPLY_SECONDS, 6)),
    seedDemoAccounts: bool(env.SEED_DEMO_ACCOUNTS, true),
    seedDemoPassword: env.SEED_DEMO_PASSWORD ?? "borrow-demo-2026",
    scryptN: int(env.SCRYPT_N, 2 ** 17),
    rateLimit: bool(env.RATE_LIMIT, true),
    clientDir: path.resolve("dist"),
    ...overrides,
  };
}
