"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = __importDefault(require("express"));
const cors_1 = __importDefault(require("cors"));
const dotenv_1 = __importDefault(require("dotenv"));
const mongoose_1 = __importDefault(require("mongoose"));
const cloudinary_1 = require("cloudinary");
// Load environment variables
dotenv_1.default.config();
const app = (0, express_1.default)();
// Environment configurations
const PORT = Number(process.env.PORT) || 8000;
const NODE_ENV = process.env.NODE_ENV || "development";
const MONGODB_URI = process.env.MONGODB_URI || "";
// Configure Cloudinary
if (process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET) {
    cloudinary_1.v2.config({
        cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
        api_key: process.env.CLOUDINARY_API_KEY,
        api_secret: process.env.CLOUDINARY_API_SECRET,
        secure: true,
    });
    console.log("☁️  Cloudinary initialized successfully");
}
else {
    console.warn("⚠️  Cloudinary credentials missing in .env");
}
// Global Middlewares
app.use((0, cors_1.default)({
    origin: process.env.CLIENT_URL || [
        "http://localhost:3000",
        "http://localhost:5173",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:5173",
    ],
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
}));
app.use(express_1.default.json({ limit: "15mb" }));
app.use(express_1.default.urlencoded({ extended: true, limit: "15mb" }));
// Request Logger (Development)
if (NODE_ENV === "development") {
    app.use((req, _res, next) => {
        console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
        next();
    });
}
// Root Route
app.get("/", (_req, res) => {
    res.status(200).json({
        success: true,
        message: "Beacon Trade API Server is running",
        environment: NODE_ENV,
        timestamp: new Date().toISOString(),
    });
});
// Health Check Route
app.get("/health", (_req, res) => {
    const dbStatus = ["Disconnected", "Connected", "Connecting", "Disconnecting"][mongoose_1.default.connection.readyState] || "Unknown";
    res.status(200).json({
        status: "ok",
        environment: NODE_ENV,
        uptimeSeconds: Math.floor(process.uptime()),
        database: {
            status: dbStatus,
            readyState: mongoose_1.default.connection.readyState,
            databaseName: mongoose_1.default.connection.name || "N/A",
        },
        timestamp: new Date().toISOString(),
    });
});
// API V1 Health Check alias
app.get("/api/health", (_req, res) => {
    res.redirect("/health");
});
// ==========================================
// API Routes
// ==========================================
const product_routes_1 = __importDefault(require("./routes/product.routes"));
app.use("/api/products", product_routes_1.default);
// app.use("/api/categories", categoryRouter);
// app.use("/api/brands", brandRouter);
// app.use("/api/quotes", quoteRouter);
// app.use("/api/leads", leadRouter);
// app.use("/api/repairs", repairRouter);
// app.use("/api/settings", settingsRouter);
// 404 Catch-All Handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: `Resource not found: ${req.method} ${req.originalUrl}`,
    });
});
// Centralized Error Handler
app.use((err, _req, res, _next) => {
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
    try {
        if (!MONGODB_URI) {
            throw new Error("MONGODB_URI is not defined in the environment variables.");
        }
        console.log("⏳ Connecting to MongoDB Atlas...");
        const conn = await mongoose_1.default.connect(MONGODB_URI, {
            serverSelectionTimeoutMS: 10000,
        });
        console.log(`✅ MongoDB Connected: ${conn.connection.host} (DB: ${conn.connection.name})`);
        const server = app.listen(PORT, () => {
            console.log(`🚀 Beacon Trade server running on http://localhost:${PORT} in ${NODE_ENV} mode`);
        });
        // Graceful Shutdown Handlers
        const shutdown = async (signal) => {
            console.log(`\n🛑 Received ${signal}. Gracefully shutting down...`);
            server.close(async () => {
                console.log("🔒 HTTP server closed.");
                try {
                    await mongoose_1.default.connection.close(false);
                    console.log("🔒 MongoDB connection closed.");
                }
                catch (e) {
                    console.error("Error closing MongoDB connection:", e);
                }
                process.exit(0);
            });
        };
        process.on("SIGINT", () => shutdown("SIGINT"));
        process.on("SIGTERM", () => shutdown("SIGTERM"));
    }
    catch (error) {
        console.error("❌ Failed to start server:", error);
        process.exit(1);
    }
}
startServer();
exports.default = app;
