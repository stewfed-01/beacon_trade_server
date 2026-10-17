import { Router } from "express";
import {
  getProducts,
  getProductsPageData,
  getProductsByCategory,
  getProductByIdentifier,
  createProduct,
  updateProduct,
  deleteProduct,
  updateStockStatus,
} from "../controllers/product.controller";

import { requireAdmin } from "../middlewares/auth.middleware";
import { uploadProductAssets } from "../middlewares/upload.middleware";

const router = Router();

// Public read endpoints (for website visitors & catalog browsing)
router.get("/page-data", getProductsPageData);
router.get("/category/:categorySlug", getProductsByCategory);
router.get("/", getProducts);
router.get("/:identifier", getProductByIdentifier);

// Write/management endpoints (Protected for admin dashboard)
router.post("/", requireAdmin, uploadProductAssets, createProduct);
router.put("/:id", requireAdmin, uploadProductAssets, updateProduct);
router.delete("/:id", requireAdmin, deleteProduct);
router.patch("/:id/stock", requireAdmin, updateStockStatus);

export default router;
