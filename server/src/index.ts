import path from "node:path";
import { fileURLToPath } from "node:url";
import { createApp } from "./app.js";

const here = path.dirname(fileURLToPath(import.meta.url));
const staticDir = process.env.STATIC_DIR ?? path.resolve(here, "../../web/dist");
const port = Number(process.env.PORT ?? 3000);

const app = createApp({ staticDir, llmKey: process.env.LLM_API_KEY });

app.listen(port, "0.0.0.0", () => {
  console.log(`SunoSaathi listening on http://localhost:${port}`);
});
