import { PrismaClient } from "@prisma/client";

export const db = new PrismaClient();

export async function checkDatabase() {
  await db.$queryRaw`SELECT 1`;
}
