import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import { Product } from "../models/Product";
import { Brand } from "../models/Brand";
import { Project } from "../models/Project";
import { Lead } from "../models/Lead";
import { Customer } from "../models/Customer";
import { Application } from "../models/Application";
import { Counter, getSequence, setSequence } from "../models/Counter";

import crypto from "crypto";

const JWT_SECRET = process.env.JWT_SECRET || "wheretradebeacons";

function safeCompare(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) {
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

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

    if (!safeCompare(inputId, envId) || !safeCompare(inputPass, envPass)) {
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

export { requireAdmin } from "../middlewares/auth.middleware";

/**
 * GET /api/admin/stats
 * Overview dashboard summary metrics
 */
export async function getAdminStats(req: Request, res: Response): Promise<void> {
  try {
    const [totalProducts, totalBrands, totalProjects, totalApplications, totalLeads, newLeads, recentLeads, totalCustomers] =
      await Promise.all([
        Product.countDocuments(),
        Brand.countDocuments(),
        Project.countDocuments(),
        Application.countDocuments(),
        Lead.countDocuments(),
        Lead.countDocuments({ status: "new" }),
        Lead.find().sort({ createdAt: -1 }).limit(5).lean(),
        Customer.countDocuments(),
      ]);

    res.status(200).json({
      success: true,
      data: {
        totalProducts,
        totalBrands,
        totalProjects,
        totalApplications,
        totalLeads,
        newLeads,
        recentLeads,
        totalCustomers,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch stats." });
  }
}

/**
 * GET /api/admin/counter
 * Get sequence counter and live preview for quote numbers
 */
export async function getCounterStatus(req: Request, res: Response): Promise<void> {
  try {
    const rawYear = req.query.year ? Number(req.query.year) : new Date().getFullYear();
    const year = !isNaN(rawYear) && rawYear >= 2000 && rawYear <= 2100 ? rawYear : new Date().getFullYear();
    const counterName = `quote-${year}`;

    const currentSeq = await getSequence(counterName);
    const nextSeq = currentSeq + 1;
    const nextQuoteNumber = `BT-${year}-${String(nextSeq).padStart(4, "0")}`;

    res.status(200).json({
      success: true,
      data: {
        year,
        counterName,
        currentSeq,
        nextSeq,
        nextQuoteNumber,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch counter status." });
  }
}

/**
 * POST /api/admin/counter
 * Set sequence counter and year to any number
 */
export async function updateCounterStatus(req: Request, res: Response): Promise<void> {
  try {
    const { year: reqYear, seq } = req.body || {};

    const rawYear = reqYear != null ? Number(reqYear) : new Date().getFullYear();
    const year = !isNaN(rawYear) && rawYear >= 2000 && rawYear <= 2100 ? rawYear : new Date().getFullYear();

    if (seq == null || isNaN(Number(seq)) || Number(seq) < 0) {
      res.status(400).json({ success: false, message: "Sequence must be a non-negative integer (0 or greater)." });
      return;
    }

    const targetSeq = Math.floor(Number(seq));
    const counterName = `quote-${year}`;

    const updatedSeq = await setSequence(counterName, targetSeq);
    const nextSeq = updatedSeq + 1;
    const nextQuoteNumber = `BT-${year}-${String(nextSeq).padStart(4, "0")}`;

    res.status(200).json({
      success: true,
      message: `Quote counter for ${year} updated to ${updatedSeq}. Next quote will be ${nextQuoteNumber}.`,
      data: {
        year,
        counterName,
        currentSeq: updatedSeq,
        nextSeq,
        nextQuoteNumber,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to update counter." });
  }
}

