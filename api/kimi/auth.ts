import type { Context } from "hono";
import { deleteCookie, getCookie, setCookie } from "hono/cookie";
import * as jose from "jose";
import * as cookie from "cookie";
import { env } from "../lib/env";
import { getSessionCookieOptions } from "../lib/cookies";
import { Paths, Session } from "@contracts/constants";
import { Errors } from "@contracts/errors";
import { signSessionToken, verifySessionToken } from "./session";
import { users as kimiUsers } from "./platform";
import { findUserByUnionId, upsertUser } from "../queries/users";
import type { TokenResponse } from "./types";

async function exchangeAuthCode(
  code: string,
  redirectUri: string,
): Promise<TokenResponse> {
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    client_id: env.appId,
    redirect_uri: redirectUri,
    client_secret: env.appSecret,
  });

  const resp = await fetch(`${env.kimiAuthUrl}/api/oauth/token`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: body.toString(),
  });

  if (!resp.ok) {
    throw new Error(`Token exchange failed (${resp.status})`);
  }

  return resp.json() as Promise<TokenResponse>;
}

let jwks: ReturnType<typeof jose.createRemoteJWKSet> | undefined;

async function verifyAccessToken(
  accessToken: string,
): Promise<{ userId: string; clientId: string }> {
  jwks ??= jose.createRemoteJWKSet(new URL("/api/.well-known/jwks.json", env.kimiAuthUrl));
  const { payload } = await jose.jwtVerify(accessToken, jwks);
  const userId = payload.user_id as string;
  const clientId = payload.client_id as string;
  if (typeof userId !== "string" || !userId || clientId !== env.appId) {
    throw new Error("Invalid OAuth token claims");
  }
  return { userId, clientId };
}

export async function authenticateRequest(headers: Headers) {
  const cookies = cookie.parse(headers.get("cookie") || "");
  const token = cookies[Session.cookieName];
  if (!token) {
    throw Errors.forbidden("Invalid authentication token.");
  }
  const claim = await verifySessionToken(token);
  if (!claim || claim.clientId !== env.appId) {
    throw Errors.forbidden("Invalid authentication token.");
  }
  const user = await findUserByUnionId(claim.unionId);
  if (!user) {
    throw Errors.forbidden("User not found. Please re-login.");
  }
  return user;
}

const stateCookie = "gosafiri_oauth_state";

function oauthConfig() {
  if (!env.oauthAuthorizeUrl || !env.appOrigin || !env.kimiAuthUrl || !env.kimiOpenUrl
    || !env.appId || !env.appSecret || !env.databaseUrl) return null;

  const authorize = URL.parse(env.oauthAuthorizeUrl);
  const origin = URL.parse(env.appOrigin);
  const issuer = URL.parse(env.kimiAuthUrl);
  const platform = URL.parse(env.kimiOpenUrl);
  if (!authorize || !origin || authorize.protocol !== "https:" || authorize.origin !== issuer?.origin
    || platform?.protocol !== "https:" || (env.isProduction && origin.protocol !== "https:")) return null;

  return { authorize, redirectUri: new URL(Paths.oauthCallback, origin).toString() };
}

export function startOAuth(c: Context) {
  const config = oauthConfig();
  if (!config) return c.redirect("/login?erreur=configuration", 302);

  const state = crypto.randomUUID();
  setCookie(c, stateCookie, state, {
    ...getSessionCookieOptions(c.req.raw.headers),
    sameSite: "Lax",
    path: Paths.oauthCallback,
    maxAge: 600,
  });
  config.authorize.searchParams.set("response_type", "code");
  config.authorize.searchParams.set("client_id", env.appId);
  config.authorize.searchParams.set("redirect_uri", config.redirectUri);
  config.authorize.searchParams.set("state", state);
  return c.redirect(config.authorize.toString(), 302);
}

export function createOAuthCallbackHandler() {
  return async (c: Context) => {
    const config = oauthConfig();
    if (!config) return c.json({ error: "OAuth unavailable" }, 503);

    const code = c.req.query("code");
    const state = c.req.query("state");
    const expectedState = getCookie(c, stateCookie);
    deleteCookie(c, stateCookie, { path: Paths.oauthCallback });

    if (!code || !state || state !== expectedState || c.req.query("error")) {
      return c.redirect("/login?erreur=oauth", 302);
    }

    try {
      const tokenResp = await exchangeAuthCode(code, config.redirectUri);
      const { userId } = await verifyAccessToken(tokenResp.access_token);
      const userProfile = await kimiUsers.getProfile(tokenResp.access_token);
      if (!userProfile) {
        throw new Error("Failed to fetch user profile from Kimi Open");
      }

      await upsertUser({
        unionId: userId,
        name: userProfile.name,
        avatar: userProfile.avatar_url,
        lastSignInAt: new Date(),
      });

      const token = await signSessionToken({
        unionId: userId,
        clientId: env.appId,
      });

      const cookieOpts = getSessionCookieOptions(c.req.raw.headers);
      setCookie(c, Session.cookieName, token, {
        ...cookieOpts,
        maxAge: Session.maxAgeMs / 1000,
      });

      return c.redirect(Paths.login, 302);
    } catch {
      console.error("[OAuth] Callback failed");
      return c.redirect("/login?erreur=oauth", 302);
    }
  };
}

export { exchangeAuthCode, verifyAccessToken };
