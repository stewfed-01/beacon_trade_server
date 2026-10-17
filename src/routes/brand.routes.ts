import { Router } from "express";
import {
  getBrands,
  getBrandBySlugOrId,
  createBrand,
  updateBrand,
  deleteBrand,
} from "../controllers/brand.controller";

import { requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// Public read endpoints (for brand directory & brand detail pages)
router.get("/", getBrands);
router.get("/:slugOrId", getBrandBySlugOrId);

// Write/management endpoints (Protected for admin dashboard)
router.post("/", requireAdmin, createBrand);
router.put("/:id", requireAdmin, updateBrand);
router.delete("/:id", requireAdmin, deleteBrand);

export default router;
