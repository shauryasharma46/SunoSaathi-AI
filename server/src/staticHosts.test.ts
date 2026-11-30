import { describe, it, expect } from "vitest";
import request from "supertest";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

/* The static copies (Vercel, Netlify) must send the same security headers as the Express server,
   build the same frontend, and need no environment variables. */

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../..");
const HEADERS = ["X-Content-Type-Options", "Referrer-Policy", "X-Frame-Options", "Permissions-Policy"];

async function expressHeaders() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ss-hosts-"));
  fs.writeFileSync(path.join(dir, "index.html"), "<title>SunoSaathi</title>");
  const res = await request(createApp({ staticDir: dir })).get("/");
  fs.rmSync(dir, { recursive: true, force: true });
  return Object.fromEntries(HEADERS.map((h) => [h, res.headers[h.toLowerCase()]]));
}

describe("vercel.json", () => {
  const cfg = JSON.parse(fs.readFileSync(path.join(root, "vercel.json"), "utf8"));
  it("builds the web workspace into web/dist with no env", () => {
    expect(cfg.buildCommand).toBe("npm run build --workspace web");
    expect(cfg.outputDirectory).toBe("web/dist");
    expect(cfg.env).toBeUndefined();
    expect(cfg.build?.env).toBeUndefined();
  });
  it("rewrites unknown paths to index.html", () => {
    expect(cfg.rewrites).toContainEqual({ source: "/(.*)", destination: "/index.html" });
  });
  it("sends the same security headers as Express", async () => {
    const all = cfg.headers.find((h: { source: string }) => h.source === "/(.*)");
    const got = Object.fromEntries(all.headers.map((h: { key: string; value: string }) => [h.key, h.value]));
    expect(got).toEqual(await expressHeaders());
    expect(got["Permissions-Policy"]).toContain("microphone=(self)");
  });
});

describe("netlify.toml", () => {
  const toml = fs.readFileSync(path.join(root, "netlify.toml"), "utf8");
  it("builds the web workspace into web/dist", () => {
    expect(toml).toContain('command = "npm run build --workspace web"');
    expect(toml).toContain('publish = "web/dist"');
  });
  it("sends the same security headers as Express", async () => {
    const want = await expressHeaders();
    for (const [k, v] of Object.entries(want)) expect(toml).toContain(`${k} = "${v}"`);
  });
});

describe("vite base path", () => {
  it("is the default '/' (no base override)", () => {
    const vite = fs.readFileSync(path.join(root, "web/vite.config.ts"), "utf8");
    expect(vite).not.toMatch(/\bbase\s*:/);
  });
});
