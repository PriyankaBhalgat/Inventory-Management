import "dotenv/config";
import "express-async-errors";
import express, { NextFunction, Request, Response } from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";

import authRoutes from "./routes/auth.routes.js";
import inventoryRoutes from "./routes/inventory.routes.js";
import requestRoutes from "./routes/request.routes.js";
import transferRoutes from "./routes/transfer.routes.js";
import assetRoutes from "./routes/asset.routes.js";
import { categoryRoutes, locationRoutes, supplierRoutes } from "./routes/reference.routes.js";
import adminRoutes from "./routes/admin.routes.js";
import metaRoutes from "./routes/meta.routes.js";
import { sendError } from "./utils/response.js";
import { NotFoundError } from "./utils/errors.js";

const app = express();

app.set("trust proxy", 1);

app.use(helmet());
app.use(
  cors({
    origin: (process.env.CORS_ORIGIN ?? "http://localhost:3000")
      .split(",")
      .map((o) => o.trim()),
    credentials: true,
  })
);
app.use(express.json({ limit: "1mb" }));

app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  res.on("finish", () => {
    console.log(`[REQ] ${req.method} ${req.originalUrl} -> ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 50,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: "RATE_LIMITED", message: "Too many attempts, please try again later" },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, code: "RATE_LIMITED", message: "Too many requests" },
});

app.get("/health", (_req, res) => res.json({ success: true, service: "ims-api", time: new Date().toISOString() }));

app.use("/api/auth", authLimiter, authRoutes);
app.use("/api", apiLimiter, (req, res, next) => {
  if (req.path.startsWith("/auth")) return next();
  next();
});

app.use("/api/inventory", inventoryRoutes);
app.use("/api/requests", requestRoutes);
app.use("/api/transfers", transferRoutes);
app.use("/api/assets", assetRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/locations", locationRoutes);
app.use("/api/suppliers", supplierRoutes);
app.use("/api", adminRoutes);
app.use("/api", metaRoutes);

app.use((_req: Request, _res: Response, next: NextFunction) => {
  next(new NotFoundError("Route"));
});

app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
  sendError(res, err);
});

process.on("unhandledRejection", (reason) => {
  console.error("[API] Unhandled promise rejection:", reason);
});
process.on("uncaughtException", (err) => {
  console.error("[API] Uncaught exception:", err);
});

const PORT = Number(process.env.PORT ?? 4000);

if (process.env.NODE_ENV !== "test") {
  app.listen(PORT, () => {
    console.log(`IMS API listening on http://localhost:${PORT}`);
  });
}

export default app;