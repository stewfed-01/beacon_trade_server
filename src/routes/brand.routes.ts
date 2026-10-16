import { Router } from "express";
import {
  getBrands,
  getBrandBySlugOrId,
  createBrand,
  updateBrand,
  deleteBrand,
} from "../controllers/brand.controller";

const router = Router();

// Public read endpoints
router.get("/", getBrands);
router.get("/:slugOrId", getBrandBySlugOrId);

// Write/management endpoints
router.post("/", createBrand);
router.put("/:id", updateBrand);
router.delete("/:id", deleteBrand);

export default router;
