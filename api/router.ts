import { authRouter } from "./auth-router";
import { createRouter, publicQuery } from "./middleware";
import {
  profileRouter,
  rideRouter,
  driverRouter,
  walletRouter,
  promoRouter,
  countryRouter,
  chatRouter,
  notificationRouter,
  adminRouter,
} from "./gosafiri-router";

export const appRouter = createRouter({
  ping: publicQuery.query(() => ({ ok: true, ts: Date.now() })),
  auth: authRouter,
  profile: profileRouter,
  ride: rideRouter,
  driver: driverRouter,
  wallet: walletRouter,
  promo: promoRouter,
  country: countryRouter,
  chat: chatRouter,
  notification: notificationRouter,
  admin: adminRouter,
});

export type AppRouter = typeof appRouter;
