import { Router } from "express";
import {
  getBrands,
  getBrandBySlugOrId,
  createBrand,
  updateBrand,
  deleteBrand,
} from "../controllers/brand.controller";

import { requireAdmin } from "../middlewares/auth.middleware";
import { uploadBrandAssets } from "../middlewares/upload.middleware";

const router = Router();

// Public read endpoints (for brand directory & brand detail pages)
router.get("/", getBrands);
router.get("/:slugOrId", getBrandBySlugOrId);

// Write/management endpoints (Protected for admin dashboard)
router.post("/", requireAdmin, uploadBrandAssets, createBrand);
router.put("/:id", requireAdmin, uploadBrandAssets, updateBrand);
router.delete("/:id", requireAdmin, deleteBrand);

export default router;
