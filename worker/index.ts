import { Hono } from "hono";
import { secureHeaders } from "hono/secure-headers";

const app = new Hono().basePath("/api");

app.use(secureHeaders());
app.use(async (c, next) => {
  await next();
  c.header("Cache-Control", "no-store");
});

// Public: reports only that the server is running.
app.get("/health", (c) => c.json({ status: "ok" }));

app.notFound((c) => c.json({ error: "not_found" }, 404));
app.onError((error, c) => {
  console.error(error);
  return c.json({ error: "internal_error" }, 500);
});

export default app;
