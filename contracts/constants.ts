export const Session = {
  cookieName: "kimi_sid",
  maxAgeMs: 365 * 24 * 60 * 60 * 1000,
} as const;

export const ErrorMessages = {
  unauthenticated: "Authentication required",
  insufficientRole: "Insufficient permissions",
} as const;

export const Paths = {
  login: "/login",
  oauthStart: "/api/oauth/start",
  oauthCallback: "/api/oauth/callback",
} as const;

export const Fare = {
  base: 150,
  perKm: 75,
  perMin: 10,
  min: 200,
  currency: "HTG",
  commissionPct: 15,
} as const;

export function computeFare(distanceKm: number, durationMin: number) {
  const raw = Fare.base + distanceKm * Fare.perKm + durationMin * Fare.perMin;
  return Math.max(Fare.min, Math.round(raw / 5) * 5);
}

export type FareConfig = {
  baseFare: number;
  perKm: number;
  perMin: number;
  minFare: number;
  decimals: number;
};

/** Calcule le prix selon le barème d'un pays (montant en unités mineures si decimals > 0). */
export function computeFareFrom(cfg: FareConfig, distanceKm: number, durationMin: number) {
  const raw = cfg.baseFare + distanceKm * cfg.perKm + durationMin * cfg.perMin;
  const step = cfg.decimals > 0 ? 10 : 5;
  return Math.max(cfg.minFare, Math.round(raw / step) * step);
}
