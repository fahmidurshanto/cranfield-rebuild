import express from "express";
import cors from "cors";
import { authRouter } from "./routes/auth.js";

export function createApp() {
  const app = express();
  app.use(
    cors({
      origin: process.env.FRONTEND_ORIGIN || "http://localhost:3100",
      credentials: true,
    }),
  );
  app.use(express.json({ limit: "2mb" }));

  app.get("/health", (_req, res) => res.json({ ok: true, service: "cranfield-rebuild-backend" }));
  app.get("/", (_req, res) => res.json({ ok: true, service: "cranfield-rebuild-backend" }));
  app.use("/auth", authRouter);

  app.use((_req, res) => res.status(404).json({ message: "Not found" }));
  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err);
    res.status(500).json({ message: "Internal server error" });
  });
  return app;
}
