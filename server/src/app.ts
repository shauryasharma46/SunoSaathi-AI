import express, { type Request, type Response, type NextFunction } from "express";
import path from "node:path";
import fs from "node:fs";

export interface AppOptions {
  /** Absolute path to the built frontend (web/dist). */
  staticDir: string;
  /** Server-side only. Never sent to the client. */
  llmKey?: string;
}

const MAX_TEXT_LENGTH = 300;

export function createApp({ staticDir, llmKey }: AppOptions) {
  const app = express();
  const llmConfigured = Boolean(llmKey && llmKey.trim().length > 0);

  app.disable("x-powered-by");
  app.use(express.json({ limit: "4kb" }));

  // Baseline security headers. Microphone stays allowed for this origin only.
  app.use((_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "no-referrer");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Permissions-Policy", "microphone=(self), camera=(), geolocation=()");
    next();
  });

  app.get("/healthz", (_req, res) => {
    res.json({ ok: true });
  });

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, llm: llmConfigured ? "set" : "not set" });
  });

  // Optional LLM upgrade. Deliberately a stub: the rule-based engine in the
  // browser is the primary path. The client treats any non-200 as "use rules".
  app.post("/api/intent", (req, res) => {
    const text = typeof req.body?.text === "string" ? req.body.text : "";
    if (text.length === 0 || text.length > MAX_TEXT_LENGTH) {
      res.status(400).json({ error: "invalid_text" });
      return;
    }
    res.status(503).json({ error: "key_not_set" });
  });

  app.use("/api", (_req, res) => {
    res.status(404).json({ error: "not_found" });
  });

  const indexFile = path.join(staticDir, "index.html");
  const hasFrontend = fs.existsSync(indexFile);

  if (hasFrontend) {
    app.use(express.static(staticDir, { index: false, maxAge: "1h" }));
  }

  // SPA fallback: every non-API GET returns the real SunoSaathi screen.
  app.get("*", (_req, res) => {
    if (!hasFrontend) {
      res
        .status(500)
        .type("text/plain")
        .send("SunoSaathi frontend is not built. Run `npm run build` first.");
      return;
    }
    res.setHeader("Cache-Control", "no-cache");
    res.sendFile(indexFile);
  });

  return app;
}
