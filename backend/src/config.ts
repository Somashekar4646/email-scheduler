import "dotenv/config";

function required(name: string, fallback?: string): string {
  const v = process.env[name] ?? fallback;
  if (v === undefined) throw new Error(`Missing required env var: ${name}`);
  return v;
}

export const config = {
  port: Number(process.env.PORT ?? 4000),
  frontendUrl: process.env.FRONTEND_URL ?? "http://localhost:5173",
  jwtSecret: required("JWT_SECRET", "dev-secret-change-me"),

  databaseUrl: required("DATABASE_URL"),

  redis: {
    host: process.env.REDIS_HOST ?? "localhost",
    port: Number(process.env.REDIS_PORT ?? 6379),
    password: process.env.REDIS_PASSWORD || undefined,
  },

  google: {
    clientId: process.env.GOOGLE_CLIENT_ID ?? "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET ?? "",
    redirectUri:
      process.env.GOOGLE_REDIRECT_URI ??
      "http://localhost:4000/api/auth/google/callback",
  },

  ethereal: {
    user: process.env.ETHEREAL_USER ?? "",
    pass: process.env.ETHEREAL_PASS ?? "",
  },

  worker: {
    concurrency: Number(process.env.WORKER_CONCURRENCY ?? 5),
    defaultMinDelayMs: Number(process.env.DEFAULT_MIN_DELAY_MS ?? 2000),
    defaultMaxEmailsPerHour: Number(
      process.env.DEFAULT_MAX_EMAILS_PER_HOUR ?? 200
    ),
  },
};
