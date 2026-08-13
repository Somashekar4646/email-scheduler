import { PrismaClient } from "@prisma/client";

// Reuse a single PrismaClient instance across hot reloads (tsx watch) so we
// don't exhaust Postgres connections.
declare global {
  // eslint-disable-next-line no-var
  var __prisma: PrismaClient | undefined;
}

export const prisma = global.__prisma ?? new PrismaClient();

if (process.env.NODE_ENV !== "production") {
  global.__prisma = prisma;
}
