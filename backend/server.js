import dotenv from "dotenv";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import { connectDB } from "./config/db.js";
import { closeDevelopmentMemoryDB, isDevelopmentMemoryDB } from "./config/db.js";
import { notFound, errorHandler } from "./middleware/errorMiddleware.js";
import authRoutes from "./routes/authRoutes.js";
import menuRoutes from "./routes/menuRoutes.js";
import reservationRoutes from "./routes/reservationRoutes.js";
import orderRoutes from "./routes/orderRoutes.js";
import paymentRoutes from "./routes/paymentRoutes.js";
import stripeRoutes, { stripeWebhookRouter } from "./routes/stripeRoutes.js";
import contactRoutes from "./routes/contactRoutes.js";
import newsletterRoutes from "./routes/newsletterRoutes.js";
import reviewRoutes from "./routes/reviewRoutes.js";
import adminRoutes from "./routes/adminRoutes.js";
import categoryRoutes from "./routes/categoryRoutes.js";
import offerRoutes from "./routes/offerRoutes.js";
import settingsRoutes from "./routes/settingsRoutes.js";
import siteContentRoutes from "./routes/siteContentRoutes.js";
import tableRoutes from "./routes/tableRoutes.js";
import { logger } from "./utils/logger.js";

dotenv.config();

const currentFile = fileURLToPath(import.meta.url);
const projectRoot = path.resolve(path.dirname(currentFile), "..");
const app = express();
const isProduction = process.env.NODE_ENV === "production";
const isTest = process.env.NODE_ENV === "test";

if (isProduction) app.set("trust proxy", 1);
app.disable("x-powered-by");

const allowedOrigins = [
  process.env.CLIENT_URL || "http://localhost:5173",
  process.env.FRONTEND_URL || "",
  process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "",
  process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "",
]
  .flatMap((value) => value.split(","))
  .map((origin) => origin.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        imgSrc: ["'self'", "data:", "https:"],
        scriptSrc: ["'self'"],
        frameSrc: ["'self'", "https://checkout.stripe.com", "https://js.stripe.com"],
        connectSrc: ["'self'", "https://api.stripe.com"],
      },
    },
  })
);
app.use(
  cors({
    origin(origin, callback) {
      const localDevelopmentOrigin = !isProduction && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
      if (!origin || allowedOrigins.includes(origin) || localDevelopmentOrigin) {
        callback(null, true);
        return;
      }
      callback(new Error("Origin not allowed"));
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "Idempotency-Key", "Stripe-Signature"],
  })
);

app.use("/api/payment/webhook", express.raw({ type: "application/json", limit: "1mb" }), stripeWebhookRouter);

app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: false, limit: "100kb" }));
app.use(cookieParser());

app.use((req, res, next) => {
  if (hasOperator(req.body) || hasOperator(req.query)) {
    return res.status(400).json({ success: false, message: "Invalid request fields" });
  }
  return next();
});

function hasOperator(value) {
  if (!value || typeof value !== "object") return false;
  if (Buffer.isBuffer(value)) return false;
  if (Array.isArray(value)) return value.some(hasOperator);
  return Object.keys(value).some((key) => key.startsWith("$") || key.includes(".") || hasOperator(value[key]));
}

function limiter(max, windowMs = 15 * 60 * 1000) {
  return rateLimit({
    windowMs,
    max: isTest ? 10000 : isProduction ? max : max * 10,
    standardHeaders: true,
    legacyHeaders: false,
    message: { success: false, message: "Too many requests. Please try again later." },
  });
}

app.use("/api", limiter(300));

app.get("/api/health", (_req, res) => {
  const connected = mongoose.connection.readyState === 1;
  return res.status(connected ? 200 : 503).json({
    success: connected,
    data: {
      status: connected ? "ok" : "degraded",
      database: connected ? "connected" : "disconnected",
      environment: process.env.NODE_ENV || "development",
      timestamp: new Date().toISOString(),
    },
  });
});

app.use("/api", (req, res, next) => {
  if (mongoose.connection.readyState === 1) return next();
  return res.status(503).json({
    success: false,
    message: "Database is connecting. Please try again in a moment.",
  });
});

app.use("/api/auth", limiter(20), authRoutes);
app.use("/api/site-content", siteContentRoutes);
app.use("/api/categories", categoryRoutes);
app.use("/api/tables", tableRoutes);
app.use("/api/offers", offerRoutes);
app.use("/api/settings", settingsRoutes);
app.use("/api/menu", menuRoutes);
app.use("/api/reservations", reservationRoutes);
app.use("/api/orders", orderRoutes);
app.use("/api/payment", stripeRoutes);
app.use("/api/payments", limiter(40), paymentRoutes);
app.use("/api/contact", limiter(10, 60 * 60 * 1000), contactRoutes);
app.use("/api/newsletter", limiter(10, 60 * 60 * 1000), newsletterRoutes);
app.use("/api/reviews", reviewRoutes);
app.use("/api/admin", adminRoutes);

if (isProduction && fs.existsSync(path.join(projectRoot, "dist", "index.html"))) {
  const frontendDirectory = path.join(projectRoot, "dist");
  app.use(express.static(frontendDirectory));
  app.get("*", (req, res, next) => {
    if (req.path === "/api" || req.path.startsWith("/api/") || !req.accepts("html")) return next();
    return res.sendFile(path.join(frontendDirectory, "index.html"));
  });
} else {
  app.get("/", (_req, res) => {
    res.json({
      success: true,
      message: "LUMIÈRE API is running",
      health: "/api/health",
    });
  });
}

app.use(notFound);
app.use(errorHandler);

let serverReadyPromise = null;
let serverInitialized = false;

async function ensureServerReady() {
  if (isTest) {
    throw new Error("Refusing to initialize production server with NODE_ENV=test");
  }
  if ((process.env.JWT_SECRET || "").length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }

  if (serverInitialized && mongoose.connection.readyState === 1) {
    return;
  }

  if (serverReadyPromise) {
    return serverReadyPromise;
  }

  serverReadyPromise = (async () => {
    await connectDB();
    if (!serverInitialized) {
      const { Payment } = await import("./models/Payment.js");
      await Promise.all([
        Payment.updateMany({ stripePaymentIntentId: "" }, { $unset: { stripePaymentIntentId: 1 } }),
        Payment.updateMany({ stripeCheckoutSessionId: "" }, { $unset: { stripeCheckoutSessionId: 1 } }),
        Payment.updateMany({ razorpayOrderId: "" }, { $unset: { razorpayOrderId: 1 } }),
        Payment.updateMany({ razorpayPaymentId: "" }, { $unset: { razorpayPaymentId: 1 } }),
      ]);
      const { seedSiteContent } = await import("./services/siteContentSeed.js");
      await seedSiteContent();

      const { Admin } = await import("./models/Admin.js");
      const adminCount = await Admin.countDocuments();
      if (isDevelopmentMemoryDB() || adminCount === 0) {
        const { hashPassword } = await import("./utils/password.js");
        const name = process.env.ADMIN_NAME?.trim();
        const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
        const password = process.env.ADMIN_PASSWORD || "";
        if (name && email && password.length >= 8 && password !== "change_this_secure_password") {
          const existingAdmin = await Admin.findOne({ email });
          if (!existingAdmin) {
            await Admin.create({
              name,
              email,
              passwordHash: await hashPassword(password),
              role: "admin",
            });
          }
        }
      }
      serverInitialized = true;
    }
  })();

  try {
    await serverReadyPromise;
  } catch (error) {
    serverInitialized = false;
    throw error;
  } finally {
    serverReadyPromise = null;
  }
}

async function start() {
  if (isTest) {
    logger.error("Refusing to start the HTTP server with NODE_ENV=test");
    process.exit(1);
  }
  if (isProduction && !process.env.CLIENT_URL) {
    logger.error("CLIENT_URL is required in production");
    process.exit(1);
  }
  if ((process.env.JWT_SECRET || "").length < 32) {
    logger.error("JWT_SECRET must be at least 32 characters");
    process.exit(1);
  }

  const port = Number(process.env.PORT) || 5000;
  const server = app.listen(port, () => {
    logger.info("LUMIÈRE API listening", { port, environment: process.env.NODE_ENV || "development" });
  });

  try {
    await ensureServerReady();
  } catch (error) {
    logger.error("Database connection failed", { message: error.message });
    server.close(() => process.exit(1));
    setTimeout(() => process.exit(1), 2000).unref();
    return;
  }

  async function shutdown(signal) {
    logger.info("Shutting down", { signal });
    server.close(async () => {
      await mongoose.connection.close();
      await closeDevelopmentMemoryDB();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10000).unref();
  }

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

if (process.argv[1] && path.resolve(process.argv[1]) === currentFile) {
  start();
}

export { app, ensureServerReady, start };
