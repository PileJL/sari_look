import { createMiddleware } from "hono/factory";
import { auth, type Session } from "../auth.js";

export type AuthEnv = {
  Variables: {
    user: Session["user"];
  };
};

// Rejects requests without a valid session. Routes behind this read the store
// from c.var.user, never from the request body or URL.
export const requireSession = createMiddleware<AuthEnv>(async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    return c.json({ error: "Not logged in" }, 401);
  }
  c.set("user", session.user);
  await next();
});
