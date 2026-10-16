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

const router = Router();

// Public lead submission (contact form, quote request, downloads)
router.post("/", createLead);

// Admin management routes
router.get("/", getLeads);
router.get("/:id", getLeadById);
router.put("/:id", updateLead);
router.patch("/:id/status", updateLeadStatus);
router.post("/:id/notes", addLeadNote);
router.delete("/:id", deleteLead);

export default router;
