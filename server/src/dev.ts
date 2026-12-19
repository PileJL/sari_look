// Local development server. Vercel uses src/index.ts directly.
import { serve } from "@hono/node-server";
import app from "./index.js";

const port = 3000;

// 0.0.0.0 so a phone on the same Wi-Fi can reach it.
serve({ fetch: app.fetch, port, hostname: "0.0.0.0" }, () => {
  console.log(`SariLook API running on http://localhost:${port}`);
});
