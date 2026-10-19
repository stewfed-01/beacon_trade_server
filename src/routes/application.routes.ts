import { Router } from "express";
import {
  getSolutionsPageData,
  getApplications,
  getApplicationBySlugOrId,
  createApplication,
  updateApplication,
  deleteApplication,
} from "../controllers/application.controller";
import { requireAdmin } from "../middlewares/auth.middleware";
import { uploadSingleAny } from "../middlewares/upload.middleware";

const router = Router();

// Public read endpoints
router.get("/solutions-page-data", getSolutionsPageData);
router.get("/", getApplications);
router.get("/:slugOrId", getApplicationBySlugOrId);

// Admin management endpoints
router.post("/", requireAdmin, uploadSingleAny, createApplication);
router.put("/:id", requireAdmin, uploadSingleAny, updateApplication);
router.delete("/:id", requireAdmin, deleteApplication);

export default router;
