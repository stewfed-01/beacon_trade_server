import { Router } from "express";
import {
  createLead,
  getLeads,
  getLeadById,
  updateLeadStatus,
  addLeadNote,
  deleteLead,
  updateLead,
} from "../controllers/lead.controller";

import { requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// Public lead submission (contact form, catalog downloads, website inquiries)
router.post("/", createLead);

// Admin management routes (Protected for admin dashboard)
router.get("/", requireAdmin, getLeads);
router.get("/:id", requireAdmin, getLeadById);
router.put("/:id", requireAdmin, updateLead);
router.patch("/:id/status", requireAdmin, updateLeadStatus);
router.post("/:id/notes", requireAdmin, addLeadNote);
router.delete("/:id", requireAdmin, deleteLead);

export default router;
