import { relations } from "drizzle-orm";
import {
  users,
  profiles,
  driverProfiles,
  rides,
  wallets,
  walletTransactions,
  notifications,
} from "./schema";

export const usersRelations = relations(users, ({ one, many }) => ({
  profile: one(profiles, { fields: [users.id], references: [profiles.userId] }),
  driverProfile: one(driverProfiles, {
    fields: [users.id],
    references: [driverProfiles.userId],
  }),
  wallet: one(wallets, { fields: [users.id], references: [wallets.userId] }),
  passengerRides: many(rides, { relationName: "passenger" }),
  driverRides: many(rides, { relationName: "driver" }),
  transactions: many(walletTransactions),
  notifications: many(notifications),
}));

export const ridesRelations = relations(rides, ({ one }) => ({
  passenger: one(users, {
    fields: [rides.passengerId],
    references: [users.id],
    relationName: "passenger",
  }),
  driver: one(users, {
    fields: [rides.driverId],
    references: [users.id],
    relationName: "driver",
  }),
}));
