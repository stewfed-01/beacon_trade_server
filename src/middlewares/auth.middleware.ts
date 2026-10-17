import { Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";

const JWT_SECRET = process.env.JWT_SECRET || "wheretradebeacons";

export interface AdminJwtPayload {
  id: string;
  role: string;
  username?: string;
  iat?: number;
  exp?: number;
}

// Extend Express Request type to include authenticated admin/user
declare global {
  namespace Express {
    interface Request {
      admin?: AdminJwtPayload;
      user?: AdminJwtPayload;
    }
  }
}

/**
 * Middleware: requireAdmin
 * Protects administrative routes by verifying Bearer JWT and ensuring 'admin' role.
 */
export function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      success: false,
      message: "Authentication required. Admin Bearer token is missing.",
    });
    return;
  }

  const token = authHeader.split(" ")[1]?.trim();

  if (!token) {
    res.status(401).json({
      success: false,
      message: "Authentication required. Bearer token is empty.",
    });
    return;
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AdminJwtPayload;

    if (!decoded || decoded.role !== "admin") {
      res.status(403).json({
        success: false,
        message: "Forbidden: Administrator privileges required.",
      });
      return;
    }

    req.admin = decoded;
    req.user = decoded;
    next();
  } catch (err: any) {
    if (err.name === "TokenExpiredError") {
      res.status(401).json({
        success: false,
        message: "Session expired. Please log in again to continue.",
        expired: true,
      });
      return;
    }

    res.status(401).json({
      success: false,
      message: "Invalid authentication token. Access denied.",
    });
  }
}

/**
 * Middleware: optionalAuth
 * Attaches decoded user/admin if a valid token is provided, without blocking unauthenticated requests.
 */
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return next();
  }

  const token = authHeader.split(" ")[1]?.trim();
  if (!token) return next();

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AdminJwtPayload;
    req.admin = decoded;
    req.user = decoded;
  } catch {
    // Ignore invalid token on optional auth
  }
  next();
}
