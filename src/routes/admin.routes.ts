import { Router } from "express";
import {
  loginAdmin,
  verifyAdmin,
  getAdminStats,
  getCounterStatus,
  updateCounterStatus,
} from "../controllers/admin.controller";
import { requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// Public auth endpoints
router.post("/login", loginAdmin);
router.get("/verify", verifyAdmin);

// Protected admin endpoints
router.get("/stats", requireAdmin, getAdminStats);
router.get("/counter", requireAdmin, getCounterStatus);
router.post("/counter", requireAdmin, updateCounterStatus);

export default router;
