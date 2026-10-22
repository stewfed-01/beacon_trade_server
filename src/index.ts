import express, { Request, Response, NextFunction } from "express";
import cors from "cors";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { v2 as cloudinary } from "cloudinary";

// Load environment variables
dotenv.config();

// Register all Mongoose models
import "./models";

const app = express();

// Environment configurations
const PORT = Number(process.env.PORT) || 8000;
const NODE_ENV = process.env.NODE_ENV || "development";
const MONGODB_URI = process.env.MONGODB_URI || "";

// Configure Cloudinary
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  console.log("☁️  Cloudinary initialized successfully");
} else {
  console.warn("⚠️  Cloudinary credentials missing in .env");
}

// Security Hardening: Disable Express fingerprinting and set defensive headers
app.disable("x-powered-by");
app.use((_req: Request, res: Response, next: NextFunction) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  next();
});

// Global Middlewares
const allowedOrigins = [
  "http://localhost:3000",
  "http://localhost:5173",
  "http://127.0.0.1:3000",
  "http://127.0.0.1:5173",
  "https://beacon-trade-server.vercel.app",
  ...(process.env.CLIENT_URL ? process.env.CLIENT_URL.split(",").map((s) => s.trim()) : []),
];

app.use(
  cors({
    origin: (origin, callback) => {
      // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
      if (!origin) return callback(null, true);
      if (
        allowedOrigins.includes(origin) ||
        origin.endsWith(".vercel.app") ||
        origin.includes("localhost") ||
        origin.includes("127.0.0.1")
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
  })
);

app.use(express.json({ limit: "15mb" }));
app.use(express.urlencoded({ extended: true, limit: "15mb" }));

// Auto-reconnect middleware: If Mongoose connection was dropped (readyState 0), attempt reconnect
app.use(async (_req: Request, _res: Response, next: NextFunction) => {
  if (mongoose.connection.readyState === 0 && MONGODB_URI) {
    try {
      console.log("🔄 Database connection dropped. Attempting automatic reconnection to Atlas...");
      await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      console.log("✅ Database reconnected successfully!");
    } catch (err: any) {
      console.warn("⚠️ Atlas reconnection attempt failed:", err.message);
    }
  }
  next();
});

// Request Logger (Development)
if (NODE_ENV === "development") {
  app.use((req: Request, _res: Response, next: NextFunction) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
  });
}

// Root Route
app.get("/", (_req: Request, res: Response) => {
  res.status(200).json({
    success: true,
    message: "Beacon Trade API Server is running",
    environment: NODE_ENV,
    timestamp: new Date().toISOString(),
  });
});

// Health Check Route
app.get("/health", (_req: Request, res: Response) => {
  const dbStatus = ["Disconnected", "Connected", "Connecting", "Disconnecting"][
    mongoose.connection.readyState
  ] || "Unknown";

  res.status(200).json({
    status: "ok",
    environment: NODE_ENV,
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: dbStatus,
      readyState: mongoose.connection.readyState,
      databaseName: mongoose.connection.name || "N/A",
    },
    timestamp: new Date().toISOString(),
  });
});

// API V1 Health Check alias
app.get("/api/health", (_req: Request, res: Response) => {
  res.redirect("/health");
});

// ==========================================
// API Routes
// ==========================================
import productRouter from "./routes/product.routes";
import brandRouter from "./routes/brand.routes";
import projectRouter from "./routes/project.routes";
import leadRouter from "./routes/lead.routes";
import adminRouter from "./routes/admin.routes";
import applicationRouter from "./routes/application.routes";
import quoteRouter from "./routes/quote.routes";
import customerRouter from "./routes/customer.routes";
import uploadRouter from "./routes/upload.routes";

app.use("/api/products", productRouter);
app.use("/api/brands", brandRouter);
app.use("/api/projects", projectRouter);
app.use("/api/leads", leadRouter);
app.use("/api/admin", adminRouter);
app.use("/api/applications", applicationRouter);
app.use("/api/quotes", quoteRouter);
app.use("/api/customers", customerRouter);
app.use("/api/upload", uploadRouter);

// 404 Catch-All Handler
app.use((req: Request, res: Response) => {
  res.status(404).json({
    success: false,
    message: `Resource not found: ${req.method} ${req.originalUrl}`,
  });
});

// Centralized Error Handler
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error("❌ Global Error Handler Caught:", err);
  const status = Number(err.status || err.statusCode) || 500;
  res.status(status).json({
    success: false,
    message: err.message || "Internal server error occurred",
    ...(NODE_ENV === "development" ? { error: err.name, stack: err.stack } : {}),
  });
});

// MongoDB Connection & Server Launch
async function startServer() {
  if (!MONGODB_URI) {
    console.error("❌ MONGODB_URI is not defined in the environment variables.");
    process.exit(1);
  }

  if (NODE_ENV === "production") {
    if (!process.env.JWT_SECRET || process.env.JWT_SECRET === "wheretradebeacons") {
      console.warn("⚠️  SECURITY WARNING: Using default or weak JWT_SECRET in production. Set a strong random secret in .env!");
    }
    if (!process.env.ADMIN_PASS || process.env.ADMIN_PASS === "admin") {
      console.warn("⚠️  SECURITY WARNING: Using default ADMIN_PASS ('admin') in production. Change ADMIN_PASS immediately!");
    }
  }

  // 1. Start HTTP Server immediately so API & health checks respond
  const server = app.listen(PORT, () => {
    console.log(`🚀 Beacon Trade server running on http://localhost:${PORT} in ${NODE_ENV} mode`);
  });

  // Graceful Shutdown Handlers
  const shutdown = async (signal: string) => {
    console.log(`\n🛑 Received ${signal}. Gracefully shutting down...`);
    server.close(async () => {
      console.log("🔒 HTTP server closed.");
      try {
        await mongoose.connection.close(false);
        console.log("🔒 MongoDB connection closed.");
      } catch (e) {
        console.error("Error closing MongoDB connection:", e);
      }
      process.exit(0);
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));

  // 2. Connect to MongoDB Atlas with background retry
  async function connectWithRetry() {
    try {
      console.log("⏳ Connecting to MongoDB Atlas...");
      const conn = await mongoose.connect(MONGODB_URI, {
        serverSelectionTimeoutMS: 5000,
      });
      console.log(`✅ MongoDB Connected: ${conn.connection.host} (DB: ${conn.connection.name})`);
    } catch (err: any) {
      console.error(
        "⚠️ Initial MongoDB Atlas connection failed. Server will keep running and retry in background.\n" +
        "   Reason: " + err.message
      );

      const retryTimer = setInterval(async () => {
        if (mongoose.connection.readyState === 1) {
          clearInterval(retryTimer);
          return;
        }
        try {
          console.log("🔄 Background retry connecting to MongoDB Atlas...");
          await mongoose.connect(MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
          console.log("✅ MongoDB Connected successfully on background retry!");
          clearInterval(retryTimer);
        } catch (retryErr: any) {
          console.warn("⚠️ Background retry connection failed:", retryErr.message);
        }
      }, 5000);
    }
  }

  await connectWithRetry();
}

startServer();

export default app;

