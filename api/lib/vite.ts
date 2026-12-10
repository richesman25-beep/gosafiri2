import type { Hono } from "hono";
import type { HttpBindings } from "@hono/node-server";
import { serveStatic } from "@hono/node-server/serve-static";
import fs from "fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

type App = Hono<{ Bindings: HttpBindings }>;

export function serveStaticFiles(app: App) {
  const distPath = fileURLToPath(new URL("./public/", import.meta.url));

  app.use("*", serveStatic({ root: path.relative(process.cwd(), distPath) }));

  app.notFound((c) => {
    const accept = c.req.header("accept") ?? "";
    if ((c.req.method !== "GET" && c.req.method !== "HEAD")
      || c.req.path.startsWith("/assets/") || !accept.includes("text/html")) {
      return c.json({ error: "Not Found" }, 404);
    }
    const indexPath = path.resolve(distPath, "index.html");
    const content = fs.readFileSync(indexPath, "utf-8");
    return c.html(content);
  });
}
