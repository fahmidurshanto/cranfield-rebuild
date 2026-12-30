import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth.js";
import { userRouter } from "./routes/users.js";
import { storageRouter } from "./routes/storage.js";
import { businessRouter } from "./routes/business.js";
import { portalMessageRouter } from "./routes/portalMessages.js";

export function createApp() {
  const app = express();
  // FRONTEND_ORIGIN may list several origins (comma-separated). The two
  // local spellings are always allowed so localhost and 127.0.0.1 both work.
  const allowedOrigins = new Set([
    "http://localhost:3100",
    "http://127.0.0.1:3100",
    ...(process.env.FRONTEND_ORIGIN || "")
      .split(",")
      .map((o) => o.trim())
      .filter(Boolean),
  ]);
  app.use(
    cors({
      origin: (origin, callback) => {
        if (!origin || allowedOrigins.has(origin)) callback(null, true);
        else callback(new Error("Origin not allowed by CORS"));
      },
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true, service: "cranfield-rebuild-backend" }));
  app.get("/", (_req, res) => res.json({ ok: true, service: "cranfield-rebuild-backend" }));
  app.use("/auth", authRouter);
  app.use("/user", userRouter);
  app.use("/storage", storageRouter);
  app.use("/business", businessRouter);
  app.use("/portal-message", portalMessageRouter);

  app.use((_req, res) => res.status(404).json({ message: "Not found" }));
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  });
  return app;
}
