import { describe, expect, it } from "vitest";
import app from "./boot";
import { appRouter } from "./router";
import type { TrpcContext } from "./context";

describe("GoSafiri HTTP", () => {
  it("serves the public health procedure through Hono and tRPC", async () => {
    const response = await app.request("/api/trpc/ping");
    expect(response.status).toBe(200);
    expect(await response.json()).toMatchObject({
      result: { data: { json: { ok: true, ts: expect.any(Number) } } },
    });
  });

  it("rejects an anonymous session check", async () => {
    const response = await app.request("/api/trpc/auth.me");
    expect(response.status).toBe(401);
    expect(await response.json()).toMatchObject({
      error: { json: { data: { code: "UNAUTHORIZED" } } },
    });
  });

  it("returns JSON for unknown API paths even on browser navigation", async () => {
    const response = await app.request("/api/absent", { headers: { accept: "text/html" } });
    expect(response.status).toBe(404);
    expect(await response.json()).toEqual({ error: "Not Found" });
  });

  it("rejects anonymous access to administrative statistics", async () => {
    const response = await app.request("/api/trpc/admin.stats");
    expect(response.status).toBe(401);
  });

  it("rejects driver approval by a signed-in non-admin before making database calls", async () => {
    const context: TrpcContext = {
      req: new Request("http://localhost/api/trpc/admin.approveDriver"),
      resHeaders: new Headers(),
      user: {
        id: 1,
        unionId: "test-user",
        name: null,
        avatar: null,
        email: null,
        role: "user",
        createdAt: new Date(),
        updatedAt: new Date(),
        lastSignInAt: new Date(),
      },
    };
    const caller = appRouter.createCaller(context);
    await expect(caller.admin.approveDriver({ userId: 2, approved: true })).rejects.toMatchObject({
      code: "FORBIDDEN",
    });
  });
});
