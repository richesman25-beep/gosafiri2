import { z } from "zod";
import { and, desc, eq, inArray, sql } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { createRouter, authedQuery, adminQuery, publicQuery } from "./middleware";
import { getDb } from "./queries/connection";
import {
  users,
  profiles,
  driverProfiles,
  rides,
  wallets,
  walletTransactions,
  promoCodes,
  notifications,
  countries,
  messages,
  type Country,
} from "@db/schema";
import { computeFareFrom } from "@contracts/constants";

const ACTIVE_STATUSES = ["requested", "accepted", "arriving", "in_progress"] as const;

async function notify(userId: number, title: string, body?: string) {
  await getDb().insert(notifications).values({ userId, title, body });
}

/** Pays de l'utilisateur (défaut : Haïti). */
async function getUserCountry(countryCode: string | null | undefined): Promise<Country> {
  const db = getDb();
  if (countryCode) {
    const c = await db.query.countries.findFirst({
      where: and(eq(countries.code, countryCode), eq(countries.active, true)),
    });
    if (c) return c;
  }
  const fallback = await db.query.countries.findFirst({ where: eq(countries.code, "HT") });
  if (!fallback) throw new TRPCError({ code: "INTERNAL_SERVER_ERROR", message: "Aucun pays configuré." });
  return fallback;
}

function net(fare: number, commissionPct: number) {
  return Math.round((fare * (100 - commissionPct)) / 100);
}

async function ensureAccount(userId: number) {
  const db = getDb();
  let profile = await db.query.profiles.findFirst({
    where: eq(profiles.userId, userId),
  });
  if (!profile) {
    await db.insert(profiles).values({ userId }).onDuplicateKeyUpdate({ set: { userId } });
    profile = await db.query.profiles.findFirst({ where: eq(profiles.userId, userId) });
  }
  const wallet = await db.query.wallets.findFirst({ where: eq(wallets.userId, userId) });
  if (!wallet) {
    await db.insert(wallets).values({ userId, balance: 0 }).onDuplicateKeyUpdate({ set: { userId } });
  }
  return profile!;
}

async function getApprovedDriver(userId: number) {
  const dp = await getDb().query.driverProfiles.findFirst({
    where: eq(driverProfiles.userId, userId),
  });
  if (!dp) throw new TRPCError({ code: "FORBIDDEN", message: "Aucun profil chauffeur." });
  if (!dp.approved)
    throw new TRPCError({ code: "FORBIDDEN", message: "Compte chauffeur en attente de validation." });
  return dp;
}

// ─── Profil / compte ─────────────────────────────────────────────────────────

export const profileRouter = createRouter({
  me: authedQuery.query(async ({ ctx }) => {
    const profile = await ensureAccount(ctx.user.id);
    const driverProfile = await getDb().query.driverProfiles.findFirst({
      where: eq(driverProfiles.userId, ctx.user.id),
    });
    const country = await getUserCountry(profile.countryCode);
    return { user: ctx.user, profile, driverProfile: driverProfile ?? null, country };
  }),

  setCountry: authedQuery
    .input(z.object({ code: z.string().length(2) }))
    .mutation(async ({ ctx, input }) => {
      await ensureAccount(ctx.user.id);
      const c = await getDb().query.countries.findFirst({
        where: and(eq(countries.code, input.code.toUpperCase()), eq(countries.active, true)),
      });
      if (!c) throw new TRPCError({ code: "BAD_REQUEST", message: "Pays non disponible." });
      await getDb().update(profiles).set({ countryCode: c.code }).where(eq(profiles.userId, ctx.user.id));
    }),

  updatePhone: authedQuery
    .input(z.object({ phone: z.string().min(6).max(32) }))
    .mutation(async ({ ctx, input }) => {
      await ensureAccount(ctx.user.id);
      await getDb().update(profiles).set({ phone: input.phone }).where(eq(profiles.userId, ctx.user.id));
    }),

  becomeDriver: authedQuery
    .input(
      z.object({
        vehicleMake: z.string().min(2).max(100),
        vehicleModel: z.string().min(1).max(100),
        vehiclePlate: z.string().min(3).max(32),
        vehicleColor: z.string().min(2).max(50),
        phone: z.string().min(6).max(32),
        city: z.string().min(2).max(120),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const { phone, city, ...vehicle } = input;
      await ensureAccount(ctx.user.id);
      const db = getDb();
      await db.update(profiles).set({ accountType: "driver", phone }).where(eq(profiles.userId, ctx.user.id));
      const existing = await db.query.driverProfiles.findFirst({
        where: eq(driverProfiles.userId, ctx.user.id),
      });
      if (existing) {
        await db.update(driverProfiles).set({ ...vehicle, city }).where(eq(driverProfiles.userId, ctx.user.id));
      } else {
        await db.insert(driverProfiles).values({ userId: ctx.user.id, ...vehicle, city });
      }
    }),
});

// ─── Courses ─────────────────────────────────────────────────────────────────

export const rideRouter = createRouter({
  request: authedQuery
    .input(
      z.object({
        pickupAddress: z.string().min(3),
        pickupLat: z.number(),
        pickupLng: z.number(),
        dropoffAddress: z.string().min(3),
        dropoffLat: z.number(),
        dropoffLng: z.number(),
        distanceKm: z.number().positive(),
        durationMin: z.number().int().positive(),
        paymentMethod: z.enum(["cash", "wallet"]),
        promoCode: z.string().max(50).optional(),
      }),
    )
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const active = await db.query.rides.findFirst({
        where: and(eq(rides.passengerId, ctx.user.id), inArray(rides.status, [...ACTIVE_STATUSES])),
      });
      if (active) throw new TRPCError({ code: "CONFLICT", message: "Vous avez déjà une course en cours." });

      const profile = await ensureAccount(ctx.user.id);
      const country = await getUserCountry(profile.countryCode);
      const money = (n: number) =>
        `${(country.decimals > 0 ? n / 10 ** country.decimals : n).toLocaleString("fr-FR", { maximumFractionDigits: country.decimals })} ${country.currencySymbol}`;

      let fare = computeFareFrom(country, input.distanceKm, input.durationMin);
      let promo: string | undefined;
      if (input.promoCode) {
        const p = await db.query.promoCodes.findFirst({
          where: and(eq(promoCodes.code, input.promoCode.toUpperCase()), eq(promoCodes.active, true)),
        });
        if (p && (!p.expiresAt || p.expiresAt > new Date())) {
          fare = Math.max(0, Math.round((fare * (100 - p.discountPct)) / 100));
          promo = p.code;
        }
      }

      if (input.paymentMethod === "wallet") {
        const w = await db.query.wallets.findFirst({ where: eq(wallets.userId, ctx.user.id) });
        if (!w || w.balance < fare)
          throw new TRPCError({ code: "BAD_REQUEST", message: "Solde du portefeuille insuffisant." });
      }

      const [{ id }] = await db
        .insert(rides)
        .values({
          passengerId: ctx.user.id,
          pickupAddress: input.pickupAddress,
          pickupLat: input.pickupLat,
          pickupLng: input.pickupLng,
          dropoffAddress: input.dropoffAddress,
          dropoffLat: input.dropoffLat,
          dropoffLng: input.dropoffLng,
          distanceKm: input.distanceKm,
          durationMin: input.durationMin,
          fare,
          paymentMethod: input.paymentMethod,
          currency: country.currency,
          currencySymbol: country.currencySymbol,
          decimals: country.decimals,
          commissionPct: country.commissionPct,
          promoCode: promo,
        })
        .$returningId();

      const onlineDrivers = await db
        .select({ userId: driverProfiles.userId })
        .from(driverProfiles)
        .where(and(eq(driverProfiles.status, "online"), eq(driverProfiles.approved, true)));
      await Promise.all(
        onlineDrivers.map((d) =>
          notify(d.userId, "Nouvelle course disponible", `${input.pickupAddress} → ${input.dropoffAddress} · ${money(fare)}`),
        ),
      );
      return { id, fare, currency: country.currency, currencySymbol: country.currencySymbol, decimals: country.decimals };
    }),

  myRides: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const list = await db
      .select()
      .from(rides)
      .where(eq(rides.passengerId, ctx.user.id))
      .orderBy(desc(rides.createdAt))
      .limit(50);
    return list;
  }),

  activeRide: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const ride = await db.query.rides.findFirst({
      where: and(eq(rides.passengerId, ctx.user.id), inArray(rides.status, [...ACTIVE_STATUSES])),
      orderBy: desc(rides.createdAt),
    });
    if (!ride) return null;
    let driver: { name: string | null; vehicle: string; plate: string | null; rating: number } | null = null;
    if (ride.driverId) {
      const du = await db.query.users.findFirst({ where: eq(users.id, ride.driverId) });
      const dp = await db.query.driverProfiles.findFirst({ where: eq(driverProfiles.userId, ride.driverId) });
      driver = {
        name: du?.name ?? "Chauffeur",
        vehicle: [dp?.vehicleColor, dp?.vehicleMake, dp?.vehicleModel].filter(Boolean).join(" "),
        plate: dp?.vehiclePlate ?? null,
        rating: dp?.rating ?? 5,
      };
    }
    return { ...ride, driver };
  }),

  cancel: authedQuery
    .input(z.object({ rideId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const ride = await db.query.rides.findFirst({ where: eq(rides.id, input.rideId) });
      if (!ride || ride.passengerId !== ctx.user.id)
        throw new TRPCError({ code: "NOT_FOUND", message: "Course introuvable." });
      if (!["requested", "accepted"].includes(ride.status))
        throw new TRPCError({ code: "BAD_REQUEST", message: "Cette course ne peut plus être annulée." });
      await db.update(rides).set({ status: "cancelled" }).where(eq(rides.id, ride.id));
      if (ride.driverId) {
        await db.update(driverProfiles).set({ status: "online" }).where(eq(driverProfiles.userId, ride.driverId));
        await notify(ride.driverId, "Course annulée", `La course #${ride.id} a été annulée par le passager.`);
      }
    }),

  rate: authedQuery
    .input(z.object({ rideId: z.number(), rating: z.number().int().min(1).max(5), review: z.string().max(1000).optional() }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const ride = await db.query.rides.findFirst({ where: eq(rides.id, input.rideId) });
      if (!ride || ride.passengerId !== ctx.user.id || ride.status !== "completed")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Course non évaluable." });
      if (ride.rating) throw new TRPCError({ code: "CONFLICT", message: "Course déjà évaluée." });
      await db.update(rides).set({ rating: input.rating, review: input.review }).where(eq(rides.id, ride.id));
      if (ride.driverId) {
        const stats = await db
          .select({ avg: sql<number>`avg(${rides.rating})`, cnt: sql<number>`count(${rides.rating})` })
          .from(rides)
          .where(and(eq(rides.driverId, ride.driverId), sql`${rides.rating} is not null`));
        const avg = stats[0]?.avg ? Math.round(Number(stats[0].avg) * 10) / 10 : input.rating;
        await db.update(driverProfiles).set({ rating: avg }).where(eq(driverProfiles.userId, ride.driverId));
      }
    }),
});

// ─── Chauffeur ───────────────────────────────────────────────────────────────

export const driverRouter = createRouter({
  myProfile: authedQuery.query(async ({ ctx }) => {
    const dp = await getDb().query.driverProfiles.findFirst({
      where: eq(driverProfiles.userId, ctx.user.id),
    });
    return dp ?? null;
  }),

  setStatus: authedQuery
    .input(z.object({ status: z.enum(["online", "offline"]) }))
    .mutation(async ({ ctx, input }) => {
      const dp = await getApprovedDriver(ctx.user.id);
      if (dp.status === "busy" && input.status === "offline")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Terminez votre course avant de vous déconnecter." });
      await getDb().update(driverProfiles).set({ status: input.status }).where(eq(driverProfiles.userId, ctx.user.id));
    }),

  /** Ville d'activité du chauffeur (visible côté client). */
  setCity: authedQuery
    .input(z.object({ city: z.string().min(2).max(120) }))
    .mutation(async ({ ctx, input }) => {
      await getDb()
        .update(driverProfiles)
        .set({ city: input.city.trim() })
        .where(eq(driverProfiles.userId, ctx.user.id));
    }),

  /** Villes où des chauffeurs validés sont en ligne ou en course. */
  cities: authedQuery.query(async () => {
    const rows = await getDb()
      .selectDistinct({ city: driverProfiles.city })
      .from(driverProfiles)
      .where(
        and(
          eq(driverProfiles.approved, true),
          inArray(driverProfiles.status, ["online", "busy"]),
          sql`${driverProfiles.city} is not null`,
        ),
      );
    return rows.map((r) => r.city!).filter(Boolean).sort();
  }),

  /** Chauffeurs en ligne dans une ville — visibles par le client. */
  onlineByCity: authedQuery
    .input(z.object({ city: z.string().min(1).max(120) }))
    .query(async ({ input }) => {
      const db = getDb();
      const list = await db
        .select({
          dp: driverProfiles,
          name: users.name,
          avatar: users.avatar,
          phone: profiles.phone,
        })
        .from(driverProfiles)
        .innerJoin(users, eq(driverProfiles.userId, users.id))
        .leftJoin(profiles, eq(driverProfiles.userId, profiles.userId))
        .where(
          and(
            eq(driverProfiles.city, input.city),
            eq(driverProfiles.approved, true),
            inArray(driverProfiles.status, ["online", "busy"]),
          ),
        );
      return list.map((r) => ({
        userId: r.dp.userId,
        name: r.name ?? "Chauffeur",
        avatar: r.avatar,
        phone: r.phone ?? null,
        vehicle: [r.dp.vehicleColor, r.dp.vehicleMake, r.dp.vehicleModel].filter(Boolean).join(" "),
        plate: r.dp.vehiclePlate,
        rating: r.dp.rating,
        totalRides: r.dp.totalRides,
        status: r.dp.status,
        lat: r.dp.lat,
        lng: r.dp.lng,
      }));
    }),

  updateLocation: authedQuery
    .input(z.object({ lat: z.number(), lng: z.number() }))
    .mutation(async ({ ctx, input }) => {
      await getDb()
        .update(driverProfiles)
        .set({ lat: input.lat, lng: input.lng })
        .where(eq(driverProfiles.userId, ctx.user.id));
    }),

  availableRides: authedQuery.query(async ({ ctx }) => {
    await getApprovedDriver(ctx.user.id);
    const db = getDb();
    const list = await db
      .select({ ride: rides, passengerName: users.name })
      .from(rides)
      .leftJoin(users, eq(rides.passengerId, users.id))
      .where(eq(rides.status, "requested"))
      .orderBy(desc(rides.createdAt))
      .limit(20);
    return list.map((r) => ({ ...r.ride, passengerName: r.passengerName ?? "Passager" }));
  }),

  myActiveRide: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const ride = await db.query.rides.findFirst({
      where: and(eq(rides.driverId, ctx.user.id), inArray(rides.status, ["accepted", "arriving", "in_progress"])),
      orderBy: desc(rides.createdAt),
    });
    if (!ride) return null;
    const p = await db.query.users.findFirst({ where: eq(users.id, ride.passengerId) });
    return { ...ride, passengerName: p?.name ?? "Passager" };
  }),

  acceptRide: authedQuery
    .input(z.object({ rideId: z.number() }))
    .mutation(async ({ ctx, input }) => {
      const dp = await getApprovedDriver(ctx.user.id);
      if (dp.status !== "online")
        throw new TRPCError({ code: "BAD_REQUEST", message: "Passez en ligne pour accepter une course." });
      const db = getDb();
      const ride = await db.query.rides.findFirst({ where: eq(rides.id, input.rideId) });
      if (!ride || ride.status !== "requested")
        throw new TRPCError({ code: "CONFLICT", message: "Cette course n'est plus disponible." });
      await db.transaction(async (tx) => {
        await tx.update(rides).set({ driverId: ctx.user.id, status: "accepted" }).where(eq(rides.id, ride.id));
        await tx.update(driverProfiles).set({ status: "busy" }).where(eq(driverProfiles.userId, ctx.user.id));
      });
      await notify(ride.passengerId, "Chauffeur trouvé", `Votre chauffeur arrive · course #${ride.id}.`);
    }),

  updateRideStatus: authedQuery
    .input(z.object({ rideId: z.number(), status: z.enum(["arriving", "in_progress", "completed"]) }))
    .mutation(async ({ ctx, input }) => {
      const db = getDb();
      const ride = await db.query.rides.findFirst({ where: eq(rides.id, input.rideId) });
      if (!ride || ride.driverId !== ctx.user.id)
        throw new TRPCError({ code: "NOT_FOUND", message: "Course introuvable." });
      const order = ["accepted", "arriving", "in_progress", "completed"];
      if (order.indexOf(input.status) <= order.indexOf(ride.status))
        throw new TRPCError({ code: "BAD_REQUEST", message: "Transition de statut invalide." });

      if (input.status !== "completed") {
        await db.update(rides).set({ status: input.status }).where(eq(rides.id, ride.id));
        await notify(
          ride.passengerId,
          input.status === "arriving" ? "Votre chauffeur est sur place" : "Course démarrée",
          `Course #${ride.id}`,
        );
        return;
      }

      const driverEarning = net(ride.fare, ride.commissionPct);
      await db.transaction(async (tx) => {
        await tx
          .update(rides)
          .set({ status: "completed", completedAt: new Date() })
          .where(eq(rides.id, ride.id));
        await tx
          .update(driverProfiles)
          .set({ status: "online", totalRides: sql`${driverProfiles.totalRides} + 1` })
          .where(eq(driverProfiles.userId, ctx.user.id));

        if (ride.paymentMethod === "wallet") {
          const w = await tx.query.wallets.findFirst({ where: eq(wallets.userId, ride.passengerId) });
          if (!w || w.balance < ride.fare)
            throw new TRPCError({ code: "BAD_REQUEST", message: "Solde passager insuffisant — encaissez en espèces." });
          await tx.update(wallets).set({ balance: w.balance - ride.fare }).where(eq(wallets.userId, ride.passengerId));
          await tx.insert(walletTransactions).values({
            userId: ride.passengerId,
            amount: ride.fare,
            kind: "debit",
            label: `Course #${ride.id}`,
          });
          const dw = await tx.query.wallets.findFirst({ where: eq(wallets.userId, ctx.user.id) });
          if (!dw) await tx.insert(wallets).values({ userId: ctx.user.id, balance: 0 });
          await tx
            .update(wallets)
            .set({ balance: sql`${wallets.balance} + ${driverEarning}` })
            .where(eq(wallets.userId, ctx.user.id));
          await tx.insert(walletTransactions).values({
            userId: ctx.user.id,
            amount: driverEarning,
            kind: "credit",
            label: `Course #${ride.id} (net)`,
          });
        }
      });
      await notify(ride.passengerId, "Course terminée", `Merci d'avoir voyagé avec GOSAFIRI · ${ride.fare} ${ride.currencySymbol}. Notez votre chauffeur !`);
    }),

  myRides: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    return db
      .select({ ride: rides, passengerName: users.name })
      .from(rides)
      .leftJoin(users, eq(rides.passengerId, users.id))
      .where(eq(rides.driverId, ctx.user.id))
      .orderBy(desc(rides.createdAt))
      .limit(50)
      .then((list) => list.map((r) => ({ ...r.ride, passengerName: r.passengerName ?? "Passager" })));
  }),

  earnings: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const done = await db
      .select({ fare: rides.fare, completedAt: rides.completedAt, commissionPct: rides.commissionPct, currencySymbol: rides.currencySymbol, decimals: rides.decimals })
      .from(rides)
      .where(and(eq(rides.driverId, ctx.user.id), eq(rides.status, "completed")));
    const now = new Date();
    const startDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startWeek = new Date(startDay);
    startWeek.setDate(startWeek.getDate() - 6);
    const byDay: { date: string; amount: number; count: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date(startDay);
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayRides = done.filter((r) => r.completedAt && r.completedAt.toISOString().slice(0, 10) === key);
      byDay.push({ date: key, amount: dayRides.reduce((s, r) => s + net(r.fare, r.commissionPct), 0), count: dayRides.length });
    }
    return {
      today: done.filter((r) => r.completedAt && r.completedAt >= startDay).reduce((s, r) => s + net(r.fare, r.commissionPct), 0),
      week: done.filter((r) => r.completedAt && r.completedAt >= startWeek).reduce((s, r) => s + net(r.fare, r.commissionPct), 0),
      total: done.reduce((s, r) => s + net(r.fare, r.commissionPct), 0),
      totalRides: done.length,
      byDay,
      currencySymbol: done[0]?.currencySymbol ?? "HTG",
      decimals: done[0]?.decimals ?? 0,
    };
  }),
});

// ─── Portefeuille ────────────────────────────────────────────────────────────

export const walletRouter = createRouter({
  get: authedQuery.query(async ({ ctx }) => {
    await ensureAccount(ctx.user.id);
    const db = getDb();
    const wallet = await db.query.wallets.findFirst({ where: eq(wallets.userId, ctx.user.id) });
    const txs = await db
      .select()
      .from(walletTransactions)
      .where(eq(walletTransactions.userId, ctx.user.id))
      .orderBy(desc(walletTransactions.createdAt))
      .limit(30);
    return { balance: wallet?.balance ?? 0, transactions: txs };
  }),

  topUp: authedQuery
    .input(z.object({ amount: z.number().int().min(100).max(100000) }))
    .mutation(async ({ ctx, input }) => {
      await ensureAccount(ctx.user.id);
      const db = getDb();
      await db.transaction(async (tx) => {
        await tx
          .update(wallets)
          .set({ balance: sql`${wallets.balance} + ${input.amount}` })
          .where(eq(wallets.userId, ctx.user.id));
        await tx.insert(walletTransactions).values({
          userId: ctx.user.id,
          amount: input.amount,
          kind: "credit",
          label: "Recharge du portefeuille",
        });
      });
    }),
});

// ─── Codes promo ─────────────────────────────────────────────────────────────

export const promoRouter = createRouter({
  validate: authedQuery
    .input(z.object({ code: z.string().min(2).max(50) }))
    .query(async ({ input }) => {
      const p = await getDb().query.promoCodes.findFirst({
        where: and(eq(promoCodes.code, input.code.toUpperCase()), eq(promoCodes.active, true)),
      });
      if (!p || (p.expiresAt && p.expiresAt < new Date())) return { valid: false as const };
      return { valid: true as const, discountPct: p.discountPct, code: p.code };
    }),

  list: adminQuery.query(async () => {
    return getDb().select().from(promoCodes).orderBy(desc(promoCodes.createdAt));
  }),

  create: adminQuery
    .input(z.object({ code: z.string().min(3).max(50), discountPct: z.number().int().min(1).max(100) }))
    .mutation(async ({ input }) => {
      await getDb()
        .insert(promoCodes)
        .values({ code: input.code.toUpperCase(), discountPct: input.discountPct })
        .onDuplicateKeyUpdate({ set: { discountPct: input.discountPct, active: true } });
    }),

  toggle: adminQuery
    .input(z.object({ id: z.number(), active: z.boolean() }))
    .mutation(async ({ input }) => {
      await getDb().update(promoCodes).set({ active: input.active }).where(eq(promoCodes.id, input.id));
    }),
});

// ─── Pays & barèmes tarifaires ───────────────────────────────────────────────

export const countryRouter = createRouter({
  /** Pays actifs — utilisé pour le choix à l'inscription. */
  list: publicQuery.query(async () => {
    return getDb()
      .select()
      .from(countries)
      .where(eq(countries.active, true))
      .orderBy(countries.name);
  }),

  listAll: adminQuery.query(async () => {
    return getDb().select().from(countries).orderBy(countries.name);
  }),

  /** Barème par pays : prix de base, au km, à la minute, minimum, commission. */
  updateFare: adminQuery
    .input(
      z.object({
        code: z.string().length(2),
        baseFare: z.number().int().min(0),
        perKm: z.number().int().min(0),
        perMin: z.number().int().min(0),
        minFare: z.number().int().min(0),
        commissionPct: z.number().int().min(0).max(100),
      }),
    )
    .mutation(async ({ input }) => {
      const { code, ...fare } = input;
      const res = await getDb()
        .update(countries)
        .set(fare)
        .where(eq(countries.code, code.toUpperCase()));
      if ((res[0] as any)?.affectedRows === 0)
        throw new TRPCError({ code: "NOT_FOUND", message: "Pays introuvable." });
    }),

  toggleActive: adminQuery
    .input(z.object({ code: z.string().length(2), active: z.boolean() }))
    .mutation(async ({ input }) => {
      await getDb()
        .update(countries)
        .set({ active: input.active })
        .where(eq(countries.code, input.code.toUpperCase()));
    }),
});

// ─── Chat temps réel (client ↔ chauffeur) ────────────────────────────────────

export const chatRouter = createRouter({
  send: authedQuery
    .input(z.object({ recipientId: z.number(), body: z.string().min(1).max(1000) }))
    .mutation(async ({ ctx, input }) => {
      if (input.recipientId === ctx.user.id)
        throw new TRPCError({ code: "BAD_REQUEST", message: "Destinataire invalide." });
      await getDb().insert(messages).values({
        senderId: ctx.user.id,
        recipientId: input.recipientId,
        body: input.body.trim(),
      });
      await notify(input.recipientId, "Nouveau message", `${ctx.user.name ?? "Un utilisateur"} : ${input.body.slice(0, 80)}`);
    }),

  /** Fil de discussion avec un utilisateur (et marque comme lus ses messages). */
  conversation: authedQuery
    .input(z.object({ withUserId: z.number() }))
    .query(async ({ ctx, input }) => {
      const db = getDb();
      const list = await db
        .select()
        .from(messages)
        .where(
          sql`(${messages.senderId} = ${ctx.user.id} AND ${messages.recipientId} = ${input.withUserId})
              OR (${messages.senderId} = ${input.withUserId} AND ${messages.recipientId} = ${ctx.user.id})`,
        )
        .orderBy(messages.createdAt)
        .limit(200);
      await db
        .update(messages)
        .set({ read: true })
        .where(and(eq(messages.recipientId, ctx.user.id), eq(messages.senderId, input.withUserId)));
      const other = await db.query.users.findFirst({ where: eq(users.id, input.withUserId) });
      return { messages: list, withName: other?.name ?? "Utilisateur", withAvatar: other?.avatar ?? null };
    }),

  /** Dernières conversations (contact, dernier message, non lus). */
  conversations: authedQuery.query(async ({ ctx }) => {
    const db = getDb();
    const all = await db
      .select()
      .from(messages)
      .where(sql`${messages.senderId} = ${ctx.user.id} OR ${messages.recipientId} = ${ctx.user.id}`)
      .orderBy(desc(messages.createdAt))
      .limit(300);
    const byContact = new Map<number, { last: (typeof all)[number]; unread: number }>();
    for (const m of all) {
      const contact = m.senderId === ctx.user.id ? m.recipientId : m.senderId;
      const entry = byContact.get(contact);
      if (!entry) {
        byContact.set(contact, {
          last: m,
          unread: m.recipientId === ctx.user.id && !m.read ? 1 : 0,
        });
      } else if (m.recipientId === ctx.user.id && !m.read) {
        entry.unread += 1;
      }
    }
    const result = [];
    for (const [contactId, v] of byContact) {
      const u = await db.query.users.findFirst({ where: eq(users.id, contactId) });
      result.push({
        userId: contactId,
        name: u?.name ?? "Utilisateur",
        avatar: u?.avatar ?? null,
        lastBody: v.last.body,
        lastAt: v.last.createdAt,
        fromMe: v.last.senderId === ctx.user.id,
        unread: v.unread,
      });
    }
    return result.sort((a, b) => b.lastAt.getTime() - a.lastAt.getTime());
  }),

  unreadCount: authedQuery.query(async ({ ctx }) => {
    const rows = await getDb()
      .select({ c: sql<number>`count(*)` })
      .from(messages)
      .where(and(eq(messages.recipientId, ctx.user.id), eq(messages.read, false)));
    return Number(rows[0]?.c ?? 0);
  }),
});

// ─── Notifications ───────────────────────────────────────────────────────────

export const notificationRouter = createRouter({
  list: authedQuery.query(async ({ ctx }) => {
    return getDb()
      .select()
      .from(notifications)
      .where(eq(notifications.userId, ctx.user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(30);
  }),

  unreadCount: authedQuery.query(async ({ ctx }) => {
    const rows = await getDb()
      .select({ cnt: sql<number>`count(*)` })
      .from(notifications)
      .where(and(eq(notifications.userId, ctx.user.id), eq(notifications.read, false)));
    return Number(rows[0]?.cnt ?? 0);
  }),

  markAllRead: authedQuery.mutation(async ({ ctx }) => {
    await getDb().update(notifications).set({ read: true }).where(eq(notifications.userId, ctx.user.id));
  }),
});

// ─── Administration ──────────────────────────────────────────────────────────

export const adminRouter = createRouter({
  stats: adminQuery.query(async () => {
    const db = getDb();
    const [u] = await db.select({ c: sql<number>`count(*)` }).from(users);
    const [d] = await db.select({ c: sql<number>`count(*)` }).from(driverProfiles);
    const [pending] = await db
      .select({ c: sql<number>`count(*)` })
      .from(driverProfiles)
      .where(eq(driverProfiles.approved, false));
    const [r] = await db.select({ c: sql<number>`count(*)` }).from(rides);
    const [rev] = await db
      .select({ total: sql<number>`coalesce(sum(${rides.fare}),0)` })
      .from(rides)
      .where(eq(rides.status, "completed"));
    const [active] = await db
      .select({ c: sql<number>`count(*)` })
      .from(rides)
      .where(inArray(rides.status, [...ACTIVE_STATUSES]));
    const completed = await db
      .select({ fare: rides.fare, commissionPct: rides.commissionPct })
      .from(rides)
      .where(eq(rides.status, "completed"));
    const revenue = Number(rev?.total ?? 0);
    return {
      users: Number(u?.c ?? 0),
      drivers: Number(d?.c ?? 0),
      pendingDrivers: Number(pending?.c ?? 0),
      rides: Number(r?.c ?? 0),
      activeRides: Number(active?.c ?? 0),
      revenue,
      commission: completed.reduce((s, r2) => s + Math.round((r2.fare * r2.commissionPct) / 100), 0),
    };
  }),

  analytics: adminQuery.query(async () => {
    const db = getDb();
    const all = await db.select({ status: rides.status, fare: rides.fare, createdAt: rides.createdAt }).from(rides);
    const days: { date: string; rides: number; revenue: number }[] = [];
    const now = new Date();
    for (let i = 13; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayRides = all.filter((r) => r.createdAt.toISOString().slice(0, 10) === key);
      days.push({
        date: key.slice(5),
        rides: dayRides.length,
        revenue: dayRides.filter((r) => r.status === "completed").reduce((s, r) => s + r.fare, 0),
      });
    }
    const byStatus = ["requested", "accepted", "arriving", "in_progress", "completed", "cancelled"].map((s) => ({
      status: s,
      count: all.filter((r) => r.status === s).length,
    }));
    return { days, byStatus };
  }),

  users: adminQuery.query(async () => {
    const db = getDb();
    const list = await db
      .select({ user: users, accountType: profiles.accountType, phone: profiles.phone })
      .from(users)
      .leftJoin(profiles, eq(users.id, profiles.userId))
      .orderBy(desc(users.createdAt))
      .limit(200);
    return list.map((r) => ({ ...r.user, accountType: r.accountType ?? "passenger", phone: r.phone }));
  }),

  drivers: adminQuery.query(async () => {
    const db = getDb();
    const list = await db
      .select({ dp: driverProfiles, name: users.name, email: users.email })
      .from(driverProfiles)
      .leftJoin(users, eq(driverProfiles.userId, users.id))
      .orderBy(desc(driverProfiles.createdAt));
    return list.map((r) => ({ ...r.dp, name: r.name ?? "—", email: r.email }));
  }),

  approveDriver: adminQuery
    .input(z.object({ userId: z.number(), approved: z.boolean() }))
    .mutation(async ({ input }) => {
      await getDb()
        .update(driverProfiles)
        .set({ approved: input.approved })
        .where(eq(driverProfiles.userId, input.userId));
      await notify(
        input.userId,
        input.approved ? "Compte chauffeur validé" : "Compte chauffeur suspendu",
        input.approved ? "Vous pouvez maintenant accepter des courses." : "Contactez le support GOSAFIRI.",
      );
    }),

  rides: adminQuery.query(async () => {
    const db = getDb();
    const list = await db.select().from(rides).orderBy(desc(rides.createdAt)).limit(100);
    const names = new Map<number, string>();
    for (const r of list) {
      for (const id of [r.passengerId, r.driverId]) {
        if (id && !names.has(id)) {
          const u = await db.query.users.findFirst({ where: eq(users.id, id) });
          names.set(id, u?.name ?? "—");
        }
      }
    }
    return list.map((r) => ({
      ...r,
      passengerName: names.get(r.passengerId) ?? "—",
      driverName: r.driverId ? (names.get(r.driverId) ?? "—") : null,
    }));
  }),
});
