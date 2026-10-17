import { Router } from "express";
import {
  getProjects,
  getProjectBySlugOrId,
  createProject,
  updateProject,
  deleteProject,
} from "../controllers/project.controller";

import { requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// Public routes (for project portfolio & case study pages)
router.get("/", getProjects);
router.get("/:slugOrId", getProjectBySlugOrId);

// Management routes (Protected for admin dashboard)
router.post("/", requireAdmin, createProject);
router.put("/:id", requireAdmin, updateProject);
router.delete("/:id", requireAdmin, deleteProject);

export default router;
