import { Router } from "express";
import {
  uploadSingleAsset,
  uploadMultipleAssets,
  uploadBrandAssetsHandler,
  deleteAsset,
  getUploadStatus,
} from "../controllers/upload.controller";
import { requireAdmin } from "../middlewares/auth.middleware";
import {
  uploadSingleAny,
  uploadMultipleAny,
  uploadBrandAssets,
} from "../middlewares/upload.middleware";

const router = Router();

// GET /api/upload/status - Health check and configuration status
router.get("/status", requireAdmin, getUploadStatus);

// POST /api/upload - Single asset upload (images, certificates, datasheets, documents)
router.post("/", requireAdmin, uploadSingleAny, uploadSingleAsset);

// POST /api/upload/multiple - Batch assets upload (product images, project photos, etc.)
router.post("/multiple", requireAdmin, uploadMultipleAny, uploadMultipleAssets);

// POST /api/upload/brand-assets - Combined logo and brand certificate document upload
router.post("/brand-assets", requireAdmin, uploadBrandAssets, uploadBrandAssetsHandler);

// DELETE /api/upload - Delete an asset from Cloudinary by key/public_id
router.delete("/", requireAdmin, deleteAsset);

export default router;
