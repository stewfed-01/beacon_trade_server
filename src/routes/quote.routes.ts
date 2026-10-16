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

const router = Router();

// Public submission of RFQ from website quote builder
router.post("/", createQuote);

// Admin management routes
router.get("/", getQuotes);
router.get("/:id", getQuoteById);
router.put("/:id", updateQuote);
router.patch("/:id/status", updateQuoteStatus);
router.post("/:id/notes", addQuoteNote);
router.delete("/:id", deleteQuote);

export default router;
