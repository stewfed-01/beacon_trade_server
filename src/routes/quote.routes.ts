import { Router } from "express";
import {
  createQuote,
  getQuotes,
  getQuoteById,
  updateQuoteStatus,
  addQuoteNote,
  deleteQuote,
  updateQuote,
} from "../controllers/quote.controller";

import { requireAdmin } from "../middlewares/auth.middleware";

const router = Router();

// Public submission of RFQ from website quote builder (for customers)
router.post("/", createQuote);

// Admin management routes (Protected for admin dashboard)
router.get("/", requireAdmin, getQuotes);
router.get("/:id", requireAdmin, getQuoteById);
router.put("/:id", requireAdmin, updateQuote);
router.patch("/:id/status", requireAdmin, updateQuoteStatus);
router.post("/:id/notes", requireAdmin, addQuoteNote);
router.delete("/:id", requireAdmin, deleteQuote);

export default router;
