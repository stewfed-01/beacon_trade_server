import { Router } from "express";
import {
  getProjects,
  getProjectBySlugOrId,
  createProject,
  updateProject,
  deleteProject,
} from "../controllers/project.controller";

const router = Router();

// Public routes
router.get("/", getProjects);
router.get("/:slugOrId", getProjectBySlugOrId);

// Management routes
router.post("/", createProject);
router.put("/:id", updateProject);
router.delete("/:id", deleteProject);

export default router;
