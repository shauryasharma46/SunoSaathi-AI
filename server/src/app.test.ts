import { describe, it, expect, beforeAll, afterAll } from "vitest";
import request from "supertest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { createApp } from "./app.js";

let dir: string;

beforeAll(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), "ss-static-"));
  fs.writeFileSync(path.join(dir, "index.html"), "<title>SunoSaathi</title>");
});

afterAll(() => fs.rmSync(dir, { recursive: true, force: true }));

describe("server", () => {
  it("serves health", async () => {
    const res = await request(createApp({ staticDir: dir })).get("/healthz");
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ ok: true });
  });

  it("reports llm not set without a key", async () => {
    const res = await request(createApp({ staticDir: dir })).get("/api/health");
    expect(res.body.llm).toBe("not set");
  });

  it("reports llm set when a key exists, without leaking it", async () => {
    const res = await request(createApp({ staticDir: dir, llmKey: "secret-123" })).get("/api/health");
    expect(res.body.llm).toBe("set");
    expect(JSON.stringify(res.body)).not.toContain("secret-123");
  });

  it("intent stub returns key_not_set", async () => {
    const res = await request(createApp({ staticDir: dir }))
      .post("/api/intent")
      .send({ text: "Rahul ko call lagao", language: "hinglish" });
    expect(res.status).toBe(503);
    expect(res.body.error).toBe("key_not_set");
  });

  it("intent rejects empty or oversized text", async () => {
    const app = createApp({ staticDir: dir });
    expect((await request(app).post("/api/intent").send({})).status).toBe(400);
    expect((await request(app).post("/api/intent").send({ text: "a".repeat(301) })).status).toBe(400);
  });

  it("serves the SunoSaathi app for unknown routes", async () => {
    const res = await request(createApp({ staticDir: dir })).get("/some/route");
    expect(res.status).toBe(200);
    expect(res.text).toContain("SunoSaathi");
  });

  it("unknown api routes are 404 json", async () => {
    const res = await request(createApp({ staticDir: dir })).get("/api/nope");
    expect(res.status).toBe(404);
  });
});
