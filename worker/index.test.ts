import { expect, test } from "vitest";
import app from "./index";

test("health endpoint responds and is never cached", async () => {
  const res = await app.request("/api/health");
  expect(res.status).toBe(200);
  expect(await res.json()).toEqual({ status: "ok" });
  expect(res.headers.get("Cache-Control")).toBe("no-store");
});

test("unknown API paths return JSON 404, not the app page", async () => {
  const res = await app.request("/api/unknown");
  expect(res.status).toBe(404);
  expect(await res.json()).toEqual({ error: "not_found" });
  expect(res.headers.get("Cache-Control")).toBe("no-store");
});
