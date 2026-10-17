import { Request, Response } from "express";
import { Types } from "mongoose";
import { Quote, IQuoteItem } from "../models/Quote";
import { Customer, upsertCustomerByPhone } from "../models/Customer";
import { QUOTE_STATUSES, QuoteStatus, UNITS, Unit } from "../models/_shared/enums";
import { normalizePhone, PHONE_REGEX, escapeRegex } from "../models/_shared/common";

/**
 * POST /api/quotes
 * Public submission of RFQ / Quote requests from website quote builder
 */
export async function createQuote(req: Request, res: Response): Promise<void> {
  try {
    const body = req.body || {};
    const contactData = body.contact || {};

    const name = String(contactData.name || body.name || "").trim();
    const phone = String(contactData.phone || body.phone || "").trim();
    const email = String(contactData.email || body.email || "").trim().toLowerCase();
    const company = String(contactData.company || body.company || "").trim();
    const city = String(contactData.city || contactData.area || body.city || body.area || "Navi Mumbai").trim();
    const notes = String(body.notes || body.message || "").trim();
    const division = String(body.division || body.subject || "").trim();
    const channel = body.channel || "website_form";

    if (!name) {
      res.status(400).json({ success: false, message: "Please provide your name or company contact." });
      return;
    }

    if (!phone) {
      res.status(400).json({ success: false, message: "Please provide a contact phone number." });
      return;
    }

    const cleanPhone = normalizePhone(phone);
    if (!cleanPhone || !PHONE_REGEX.test(cleanPhone)) {
      res.status(400).json({
        success: false,
        message: "Please enter a valid 10-digit Indian mobile number starting with 6, 7, 8, or 9.",
      });
      return;
    }

    // Normalize raw items array
    const rawItems = Array.isArray(body.items) ? body.items : [];
    const validUnits = new Set<string>(UNITS as unknown as string[]);

    let formattedItems: IQuoteItem[] = [];

    if (rawItems.length > 0) {
      formattedItems = rawItems.map((item: any) => {
        const itemName = String(item.name || item.title || "Custom Item").trim();
        const quantity = Math.max(1, Number(item.quantity) || 1);
        const rawUnit = String(item.unit || "pcs").trim().toLowerCase();
        const unit = (validUnits.has(rawUnit) ? rawUnit : "pcs") as Unit;

        const quoteItem: IQuoteItem = {
          name: itemName,
          quantity,
          unit,
        };

        if (item.brandName) quoteItem.brandName = String(item.brandName).trim();
        if (item.code) quoteItem.code = String(item.code).trim();
        if (item.size) quoteItem.size = String(item.size).trim();
        if (item.colour) quoteItem.colour = String(item.colour).trim();
        if (item.note) quoteItem.note = String(item.note).trim();

        if (item.product && Types.ObjectId.isValid(item.product)) {
          quoteItem.product = new Types.ObjectId(item.product);
        } else if (item.productId && Types.ObjectId.isValid(item.productId)) {
          quoteItem.product = new Types.ObjectId(item.productId);
        }

        return quoteItem;
      });
    } else {
      // Fallback item if no items array was passed
      formattedItems = [
        {
          name: notes ? "Project / Material Requirement" : "Commercial Hardware / Sealant Quote Request",
          quantity: 1,
          unit: "pcs",
          note: notes || undefined,
        },
      ];
    }

    // Combine notes with division tag if present
    let finalNotes = notes;
    if (division) {
      finalNotes = `[Division: ${division}]\n${finalNotes}`.trim();
    }

    // Atomically find-or-create customer by normalized phone to prevent any duplicates
    let customerId: Types.ObjectId | undefined;
    try {
      const customer = await upsertCustomerByPhone({
        name,
        phone: cleanPhone,
        company: company || undefined,
        email: email || undefined,
        city: city || undefined,
        firstSource: "quote_form",
        interactionType: "quote",
      });
      if (customer) {
        customerId = customer._id;
      }
    } catch (customerErr) {
      console.error("Non-blocking error syncing customer record:", customerErr);
    }

    const quote = new Quote({
      channel: channel === "whatsapp" || channel === "manual" ? channel : "website_form",
      status: "received",
      customer: customerId,
      contact: {
        name,
        company: company || undefined,
        phone: cleanPhone,
        email: email || undefined,
        city: city || "Navi Mumbai",
      },
      items: formattedItems,
      notes: finalNotes || undefined,
      internalNotes: [],
      statusHistory: [
        {
          status: "received",
          at: new Date(),
          byName: "System",
          note: "Quote request submitted via online portal",
        },
      ],
    });

    await quote.save();

    res.status(201).json({
      success: true,
      message: `Quote request ${quote.quoteNumber} received successfully! A Beacon Trade specialist will contact you with pricing shortly.`,
      data: {
        id: quote._id.toString(),
        quoteNumber: quote.quoteNumber,
        status: quote.status,
        contact: quote.contact,
        itemsCount: quote.items.length,
        createdAt: quote.createdAt,
      },
    });
  } catch (error: any) {
    console.error("❌ Error creating quote:", error);
    res.status(500).json({
      success: false,
      message: error.message || "Failed to submit quote request. Please try again.",
    });
  }
}

/**
 * GET /api/quotes
 * List quotes with filtering, search, and pagination (admin)
 */
export async function getQuotes(req: Request, res: Response): Promise<void> {
  try {
    const { status, search, page = "1", limit = "50" } = req.query;

    const query: Record<string, any> = {};

    if (status && status !== "all" && typeof status === "string") {
      query.status = status;
    }

    if (search && typeof search === "string" && search.trim()) {
      const term = search.trim();
      const regex = new RegExp(escapeRegex(term), "i");
      query.$or = [
        { quoteNumber: regex },
        { "contact.name": regex },
        { "contact.phone": regex },
        { "contact.company": regex },
        { "contact.city": regex },
        { "items.name": regex },
        { "items.brandName": regex },
        { notes: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [total, quotes] = await Promise.all([
      Quote.countDocuments(query),
      Quote.find(query).sort({ createdAt: -1 }).skip(skip).limit(limitNum).lean(),
    ]);

    res.status(200).json({
      success: true,
      count: quotes.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      data: quotes,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch quotes" });
  }
}

/**
 * GET /api/quotes/:id
 * Retrieve a single quote with complete details
 */
export async function getQuoteById(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid quote ID format" });
      return;
    }

    const quote = await Quote.findById(id).lean();
    if (!quote) {
      res.status(404).json({ success: false, message: "Quote not found" });
      return;
    }

    res.status(200).json({ success: true, data: quote });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch quote details" });
  }
}

/**
 * PATCH /api/quotes/:id/status
 * Update quote status (received -> quoted -> confirmed -> delivered -> cancelled)
 */
export async function updateQuoteStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    const { status, note, byName } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid quote ID format" });
      return;
    }

    if (!QUOTE_STATUSES.includes(status as QuoteStatus)) {
      res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${QUOTE_STATUSES.join(", ")}`,
      });
      return;
    }

    const quote = await Quote.findById(id);
    if (!quote) {
      res.status(404).json({ success: false, message: "Quote not found" });
      return;
    }

    quote.changeStatus(status as QuoteStatus, undefined, byName || "Admin", note);
    await quote.save();

    res.status(200).json({
      success: true,
      message: `Quote status updated to "${status}"`,
      data: quote,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to update quote status" });
  }
}

/**
 * POST /api/quotes/:id/notes
 * Add internal staff note to a quote
 */
export async function addQuoteNote(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    const { text, byName = "Staff" } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid quote ID format" });
      return;
    }

    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ success: false, message: "Note text cannot be empty" });
      return;
    }

    const quote = await Quote.findById(id);
    if (!quote) {
      res.status(404).json({ success: false, message: "Quote not found" });
      return;
    }

    const noteObj = {
      text: text.trim(),
      byName: byName.trim(),
      at: new Date(),
    };

    quote.internalNotes.push(noteObj);
    await quote.save();

    res.status(200).json({
      success: true,
      message: "Note added successfully",
      data: quote.internalNotes,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to add note" });
  }
}

/**
 * DELETE /api/quotes/:id
 * Delete quote
 */
export async function deleteQuote(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid quote ID format" });
      return;
    }

    const deleted = await Quote.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Quote not found" });
      return;
    }

    res.status(200).json({ success: true, message: `Quote ${deleted.quoteNumber} deleted successfully` });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete quote" });
  }
}

/**
 * PUT /api/quotes/:id
 * Update quote details (pricing, items, contact, etc.)
 */
export async function updateQuote(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid quote ID format" });
      return;
    }

    const quote = await Quote.findById(id);
    if (!quote) {
      res.status(404).json({ success: false, message: "Quote not found" });
      return;
    }

    const { contact, items, pricing, notes, delivery, payment } = req.body;

    if (contact) {
      if (contact.name) quote.contact.name = contact.name.trim();
      if (contact.company !== undefined) quote.contact.company = contact.company.trim();
      if (contact.phone) {
        const clean = normalizePhone(contact.phone);
        if (clean) quote.contact.phone = clean;
      }
      if (contact.email !== undefined) quote.contact.email = contact.email.trim().toLowerCase();
      if (contact.city) quote.contact.city = contact.city.trim();
    }

    if (Array.isArray(items) && items.length > 0) {
      quote.items = items;
    }

    if (pricing) {
      quote.pricing = { ...quote.pricing, ...pricing };
      quote.recalculateTotals();
    }

    if (notes !== undefined) quote.notes = notes;
    if (delivery) quote.delivery = { ...quote.delivery, ...delivery };
    if (payment) quote.payment = { ...quote.payment, ...payment };

    await quote.save();

    res.status(200).json({ success: true, message: "Quote updated successfully", data: quote });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to update quote" });
  }
}
