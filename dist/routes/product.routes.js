"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const product_controller_1 = require("../controllers/product.controller");
const router = (0, express_1.Router)();
// Public read endpoints
router.get("/page-data", product_controller_1.getProductsPageData);
router.get("/category/:categorySlug", product_controller_1.getProductsByCategory);
router.get("/", product_controller_1.getProducts);
router.get("/:identifier", product_controller_1.getProductByIdentifier);
// Write/management endpoints
router.post("/", product_controller_1.createProduct);
router.put("/:id", product_controller_1.updateProduct);
router.delete("/:id", product_controller_1.deleteProduct);
router.patch("/:id/stock", product_controller_1.updateStockStatus);
exports.default = router;
