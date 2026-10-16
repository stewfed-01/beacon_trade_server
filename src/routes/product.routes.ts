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

const router = Router();

// Public read endpoints
router.get("/page-data", getProductsPageData);
router.get("/category/:categorySlug", getProductsByCategory);
router.get("/", getProducts);
router.get("/:identifier", getProductByIdentifier);

// Write/management endpoints
router.post("/", createProduct);
router.put("/:id", updateProduct);
router.delete("/:id", deleteProduct);
router.patch("/:id/stock", updateStockStatus);

export default router;
