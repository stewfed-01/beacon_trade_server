import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Product } from "../models/Product";
import { Brand } from "../models/Brand";
import { Project } from "../models/Project";
import { Lead } from "../models/Lead";

const JWT_SECRET = process.env.JWT_SECRET || "wheretradebeacons";

/**
 * POST /api/admin/login
 * Validates admin ID and Password against server environment variables
 */
export async function loginAdmin(req: Request, res: Response): Promise<void> {
  try {
    const { id, username, password } = req.body;
    const inputId = String(id || username || "").trim();
    const inputPass = String(password || "").trim();

    const envId = String(process.env.ADMIN_ID || process.env.ADMIN_USERNAME || "admin").trim();
    const envPass = String(process.env.ADMIN_PASS || process.env.ADMIN_PASSWORD || "admin").trim();

    if (!inputId || !inputPass) {
      res.status(400).json({ success: false, message: "Admin ID and Password are required." });
      return;
    }

    if (inputId !== envId || inputPass !== envPass) {
      res.status(401).json({ success: false, message: "Invalid Admin ID or Password." });
      return;
    }

    const token = jwt.sign(
      { role: "admin", id: envId },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.status(200).json({
      success: true,
      message: "Admin authentication successful.",
      token,
      user: {
        id: envId,
        role: "admin",
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Authentication failed." });
  }
}

/**
 * GET /api/admin/verify
 * Verifies if the current Bearer token is valid
 */
export async function verifyAdmin(req: Request, res: Response): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      res.status(401).json({ success: false, message: "No token provided." });
      return;
    }

    const token = authHeader.split(" ")[1];
    const decoded = jwt.verify(token, JWT_SECRET) as any;

    if (!decoded || decoded.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden: Not an admin." });
      return;
    }

    res.status(200).json({
      success: true,
      valid: true,
      user: { id: decoded.id, role: decoded.role },
    });
  } catch (error) {
    res.status(401).json({ success: false, message: "Invalid or expired token." });
  }
}

/**
 * Middleware: requireAdmin
 * Checks authorization header for valid admin token
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ success: false, message: "Unauthorized. Admin token required." });
    return;
  }

  const token = authHeader.split(" ")[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    if (!decoded || decoded.role !== "admin") {
      res.status(403).json({ success: false, message: "Forbidden." });
      return;
    }
    (req as any).admin = decoded;
    next();
  } catch (err) {
    res.status(401).json({ success: false, message: "Invalid or expired session." });
  }
}

/**
 * GET /api/admin/stats
 * Overview dashboard summary metrics
 */
export async function getAdminStats(req: Request, res: Response): Promise<void> {
  try {
    const [totalProducts, totalBrands, totalProjects, totalLeads, newLeads, recentLeads] =
      await Promise.all([
        Product.countDocuments(),
        Brand.countDocuments(),
        Project.countDocuments(),
        Lead.countDocuments(),
        Lead.countDocuments({ status: "new" }),
        Lead.find().sort({ createdAt: -1 }).limit(5).lean(),
      ]);

    res.status(200).json({
      success: true,
      data: {
        totalProducts,
        totalBrands,
        totalProjects,
        totalLeads,
        newLeads,
        recentLeads,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch stats." });
  }
}
