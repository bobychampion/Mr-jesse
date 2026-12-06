import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { twoFactor } from "better-auth/plugins";
import { db } from "../db/client";
import * as schema from "../db/schema";
import { activity } from "../db/schema";

/**
 * Accounts are created by an administrator (or the seed script), never by
 * public sign-up. `allowSignUp` exists only for the seed script.
 */
export function makeAuth(opts: { allowSignUp?: boolean } = {}) {
  return betterAuth({
    appName: "Xanthos Group Hub",
    baseURL: process.env.BETTER_AUTH_URL,
    secret: process.env.BETTER_AUTH_SECRET,
    database: drizzleAdapter(db, { provider: "pg", schema }),
    emailAndPassword: {
      enabled: true,
      disableSignUp: !opts.allowSignUp,
      minPasswordLength: 10,
    },
    session: {
      expiresIn: 60 * 60 * 24 * 14, // 14 days
      updateAge: 60 * 60 * 24, // refresh daily
    },
    databaseHooks: {
      session: {
        create: {
          // Record every sign-in in the activity log.
          after: async (s) => {
            await db.insert(activity).values({
              userId: s.userId,
              action: "auth.sign_in",
              meta: { ip: s.ipAddress ?? null, device: s.userAgent ?? null },
            });
          },
        },
      },
    },
    plugins: [twoFactor({ issuer: "Xanthos Group Hub" }), nextCookies()],
  });
}

export const auth = makeAuth();
