import { eq } from "drizzle-orm";

import { db } from "../client";
import { userPreferences } from "../schema";

export type UserPreferencesRow = typeof userPreferences.$inferSelect;
export type UserPreferencesUpdate = Partial<
  Omit<typeof userPreferences.$inferInsert, "userId" | "updatedAt">
>;

export function getUserPreferencesRow(userId: string): UserPreferencesRow | undefined {
  return db.select().from(userPreferences).where(eq(userPreferences.userId, userId)).get();
}

export function upsertUserPreferences(userId: string, values: UserPreferencesUpdate): void {
  const updatedAt = new Date();
  db.insert(userPreferences)
    .values({ userId, ...values, updatedAt })
    .onConflictDoUpdate({ target: userPreferences.userId, set: { ...values, updatedAt } })
    .run();
}
