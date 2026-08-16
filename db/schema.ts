import {
  mysqlTable,
  mysqlEnum,
  serial,
  varchar,
  text,
  timestamp,
  bigint,
  int,
  double,
  boolean,
} from "drizzle-orm/mysql-core";

export const users = mysqlTable("users", {
  id: serial("id").primaryKey(),
  unionId: varchar("unionId", { length: 255 }).notNull().unique(),
  name: varchar("name", { length: 255 }),
  email: varchar("email", { length: 320 }),
  avatar: text("avatar"),
  role: mysqlEnum("role", ["user", "admin"]).default("user").notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  lastSignInAt: timestamp("lastSignInAt").defaultNow().notNull(),
});

export type User = typeof users.$inferSelect;
export type InsertUser = typeof users.$inferInsert;

// ─── GOSAFIRI ────────────────────────────────────────────────────────────────

export const countries = mysqlTable("countries", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 3 }).notNull().unique(),
  name: varchar("name", { length: 100 }).notNull(),
  currency: varchar("currency", { length: 8 }).notNull(),
  currencySymbol: varchar("currencySymbol", { length: 8 }).notNull(),
  flag: varchar("flag", { length: 8 }).notNull(),
  baseFare: int("baseFare").notNull(),
  perKm: int("perKm").notNull(),
  perMin: int("perMin").notNull(),
  minFare: int("minFare").notNull(),
  commissionPct: int("commissionPct").default(15).notNull(),
  decimals: int("decimals").default(0).notNull(),
  active: boolean("active").default(true).notNull(),
});

export type Country = typeof countries.$inferSelect;

export const profiles = mysqlTable("profiles", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true })
    .notNull()
    .unique(),
  accountType: mysqlEnum("accountType", ["passenger", "driver"])
    .default("passenger")
    .notNull(),
  phone: varchar("phone", { length: 32 }),
  countryCode: varchar("countryCode", { length: 3 }),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Profile = typeof profiles.$inferSelect;

export const driverProfiles = mysqlTable("driver_profiles", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true })
    .notNull()
    .unique(),
  vehicleMake: varchar("vehicleMake", { length: 100 }),
  vehicleModel: varchar("vehicleModel", { length: 100 }),
  vehiclePlate: varchar("vehiclePlate", { length: 32 }),
  vehicleColor: varchar("vehicleColor", { length: 50 }),
  status: mysqlEnum("status", ["offline", "online", "busy"])
    .default("offline")
    .notNull(),
  approved: boolean("approved").default(false).notNull(),
  city: varchar("city", { length: 120 }),
  lat: double("lat"),
  lng: double("lng"),
  rating: double("rating").default(5).notNull(),
  totalRides: int("totalRides").default(0).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type DriverProfile = typeof driverProfiles.$inferSelect;

export const rides = mysqlTable("rides", {
  id: serial("id").primaryKey(),
  passengerId: bigint("passengerId", { mode: "number", unsigned: true })
    .notNull(),
  driverId: bigint("driverId", { mode: "number", unsigned: true }),
  pickupAddress: varchar("pickupAddress", { length: 500 }).notNull(),
  pickupLat: double("pickupLat").notNull(),
  pickupLng: double("pickupLng").notNull(),
  dropoffAddress: varchar("dropoffAddress", { length: 500 }).notNull(),
  dropoffLat: double("dropoffLat").notNull(),
  dropoffLng: double("dropoffLng").notNull(),
  distanceKm: double("distanceKm").notNull(),
  durationMin: int("durationMin").notNull(),
  fare: int("fare").notNull(),
  status: mysqlEnum("status", [
    "requested",
    "accepted",
    "arriving",
    "in_progress",
    "completed",
    "cancelled",
  ])
    .default("requested")
    .notNull(),
  paymentMethod: mysqlEnum("paymentMethod", ["cash", "wallet"])
    .default("cash")
    .notNull(),
  currency: varchar("currency", { length: 8 }).default("HTG").notNull(),
  currencySymbol: varchar("currencySymbol", { length: 8 }).default("HTG").notNull(),
  decimals: int("decimals").default(0).notNull(),
  commissionPct: int("commissionPct").default(15).notNull(),
  promoCode: varchar("promoCode", { length: 50 }),
  rating: int("rating"),
  review: text("review"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
  updatedAt: timestamp("updatedAt")
    .defaultNow()
    .notNull()
    .$onUpdate(() => new Date()),
  completedAt: timestamp("completedAt"),
});

export type Ride = typeof rides.$inferSelect;

export const wallets = mysqlTable("wallets", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true })
    .notNull()
    .unique(),
  balance: int("balance").default(0).notNull(),
});

export type Wallet = typeof wallets.$inferSelect;

export const walletTransactions = mysqlTable("wallet_transactions", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  amount: int("amount").notNull(),
  kind: mysqlEnum("kind", ["credit", "debit"]).notNull(),
  label: varchar("label", { length: 255 }).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type WalletTransaction = typeof walletTransactions.$inferSelect;

export const promoCodes = mysqlTable("promo_codes", {
  id: serial("id").primaryKey(),
  code: varchar("code", { length: 50 }).notNull().unique(),
  discountPct: int("discountPct").notNull(),
  active: boolean("active").default(true).notNull(),
  expiresAt: timestamp("expiresAt"),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type PromoCode = typeof promoCodes.$inferSelect;

export const notifications = mysqlTable("notifications", {
  id: serial("id").primaryKey(),
  userId: bigint("userId", { mode: "number", unsigned: true }).notNull(),
  title: varchar("title", { length: 255 }).notNull(),
  body: text("body"),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Notification = typeof notifications.$inferSelect;

export const messages = mysqlTable("messages", {
  id: serial("id").primaryKey(),
  senderId: bigint("senderId", { mode: "number", unsigned: true }).notNull(),
  recipientId: bigint("recipientId", { mode: "number", unsigned: true }).notNull(),
  body: text("body").notNull(),
  read: boolean("read").default(false).notNull(),
  createdAt: timestamp("createdAt").defaultNow().notNull(),
});

export type Message = typeof messages.$inferSelect;
