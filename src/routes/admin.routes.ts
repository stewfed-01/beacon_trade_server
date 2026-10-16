import { Router } from "express";
import {
  loginAdmin,
  verifyAdmin,
  getAdminStats,
  requireAdmin,
} from "../controllers/admin.controller";

const router = Router();

// Public auth endpoints
router.post("/login", loginAdmin);
router.get("/verify", verifyAdmin);

// Protected admin endpoints
router.get("/stats", requireAdmin, getAdminStats);

export default router;
