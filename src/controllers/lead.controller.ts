import { Request, Response } from "express";
import { Types } from "mongoose";
import { Lead } from "../models/Lead";
import { Customer, upsertCustomerByPhone } from "../models/Customer";
import { LEAD_SOURCES, LEAD_STATUSES, LeadSource, LeadStatus } from "../models/_shared/enums";
import { normalizePhone, PHONE_REGEX, escapeRegex } from "../models/_shared/common";

/**
 * POST /api/leads
 * Public endpoint to submit leads from contact form, quote form, repair enquiry, or downloads
 */
export async function createLead(req: Request, res: Response): Promise<void> {
  try {
    const {
      name,
      phone,
      email,
      company,
      city,
      message,
      subject,
      source = "contact_form",
      attribution,
      downloadItem,
    } = req.body;

    if (!name || typeof name !== "string" || !name.trim()) {
      res.status(400).json({ success: false, message: "Please provide your name." });
      return;
    }

    if (!phone || typeof phone !== "string") {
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

    // Validate or sanitize source
    const leadSource: LeadSource = LEAD_SOURCES.includes(source as LeadSource)
      ? (source as LeadSource)
      : "contact_form";

    // Format message with optional subject
    let fullMessage = message ? message.trim() : "";
    if (subject && typeof subject === "string" && subject.trim()) {
      fullMessage = `[Division: ${subject.trim()}]\n${fullMessage}`.trim();
    }

    // Atomically find-or-create customer by normalized phone to prevent any duplicates
    let customerId: Types.ObjectId | undefined;
    try {
      const customer = await upsertCustomerByPhone({
        name: name.trim(),
        phone: cleanPhone,
        email: email && typeof email === "string" ? email.trim().toLowerCase() : undefined,
        company: company && typeof company === "string" ? company.trim() : undefined,
        city: city && typeof city === "string" ? city.trim() : undefined,
        firstSource: leadSource,
        interactionType: "lead",
      });
      if (customer) {
        customerId = customer._id;
      }
    } catch (customerErr) {
      console.error("Non-blocking error syncing customer record for lead:", customerErr);
    }

    const lead = new Lead({
      source: leadSource,
      status: "new",
      customer: customerId,
      name: name.trim(),
      phone: cleanPhone,
      email: email && typeof email === "string" ? email.trim().toLowerCase() : undefined,
      company: company && typeof company === "string" ? company.trim() : undefined,
      city: city && typeof city === "string" ? city.trim() : undefined,
      message: fullMessage,
      downloadItem,
      attribution: {
        page: attribution?.page || req.headers["referer"] || "/contact",
        referrer: attribution?.referrer || req.headers["referrer"]?.toString(),
        utmSource: attribution?.utmSource,
        utmMedium: attribution?.utmMedium,
        utmCampaign: attribution?.utmCampaign,
        device: attribution?.device || req.headers["user-agent"],
      },
      ipHash: req.ip,
      consentToContact: true,
    });

    await lead.save();

    res.status(201).json({
      success: true,
      message: "Your message has been received! A Beacon Trade representative will contact you shortly.",
      data: {
        id: lead._id.toString(),
        name: lead.name,
        source: lead.source,
        createdAt: lead.createdAt,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to process contact submission" });
  }
}

/**
 * GET /api/leads
 * List leads with filtering, search, and pagination (admin)
 */
export async function getLeads(req: Request, res: Response): Promise<void> {
  try {
    const { status, source, search, page = "1", limit = "20" } = req.query;

    const filter: Record<string, any> = {};

    if (status && LEAD_STATUSES.includes(status as LeadStatus)) {
      filter.status = status;
    }

    if (source && LEAD_SOURCES.includes(source as LeadSource)) {
      filter.source = source;
    }

    if (search && typeof search === "string" && search.trim()) {
      const term = search.trim();
      const regex = new RegExp(escapeRegex(term), "i");
      filter.$or = [
        { name: regex },
        { phone: regex },
        { email: regex },
        { company: regex },
        { city: regex },
        { message: regex },
      ];
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.max(1, parseInt(limit as string, 10) || 20);
    const skip = (pageNum - 1) * limitNum;

    const [total, leads] = await Promise.all([
      Lead.countDocuments(filter),
      Lead.find(filter)
        .populate("customer", "name phone company")
        .populate("owner", "name email")
        .populate("quote")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      count: leads.length,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum),
      data: leads,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch leads" });
  }
}

/**
 * GET /api/leads/:id
 * Get single lead details (admin)
 */
export async function getLeadById(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid lead ID." });
      return;
    }

    const lead = await Lead.findById(id)
      .populate("customer", "name phone company")
      .populate("quote")
      .populate("repairRequest")
      .populate("owner", "name email")
      .lean();

    if (!lead) {
      res.status(404).json({ success: false, message: "Lead not found." });
      return;
    }

    res.status(200).json({ success: true, data: lead });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch lead" });
  }
}

/**
 * PATCH /api/leads/:id/status
 * Update lead status (admin)
 */
export async function updateLeadStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    const { status, lostReason, note } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid lead ID." });
      return;
    }

    if (!status || !LEAD_STATUSES.includes(status as LeadStatus)) {
      res.status(400).json({
        success: false,
        message: `Invalid status. Must be one of: ${LEAD_STATUSES.join(", ")}`,
      });
      return;
    }

    const lead = await Lead.findById(id);
    if (!lead) {
      res.status(404).json({ success: false, message: "Lead not found." });
      return;
    }

    lead.status = status as LeadStatus;
    if (lostReason) lead.lostReason = lostReason;
    if (note) {
      lead.notes.push({
        text: note,
        at: new Date(),
      });
    }

    await lead.save();

    res.status(200).json({ success: true, message: "Lead status updated.", data: lead });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to update lead status" });
  }
}

/**
 * POST /api/leads/:id/notes
 * Add internal note to lead (admin)
 */
export async function addLeadNote(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    const { text, byName } = req.body;

    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid lead ID." });
      return;
    }

    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ success: false, message: "Note text is required." });
      return;
    }

    const lead = await Lead.findById(id);
    if (!lead) {
      res.status(404).json({ success: false, message: "Lead not found." });
      return;
    }

    lead.notes.push({
      text: text.trim(),
      byName: byName || "Staff",
      at: new Date(),
    });

    await lead.save();

    res.status(200).json({ success: true, message: "Note added.", data: lead.notes });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to add note" });
  }
}

/**
 * DELETE /api/leads/:id
 * Delete lead (admin)
 */
export async function deleteLead(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid lead ID." });
      return;
    }

    const deleted = await Lead.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Lead not found." });
      return;
    }

    res.status(200).json({ success: true, message: "Lead deleted successfully." });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete lead" });
  }
}

/**
 * PUT /api/leads/:id
 * Update lead details (admin)
 */
export async function updateLead(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid lead ID." });
      return;
    }

    const { name, phone, email, company, city, message, status } = req.body;

    const lead = await Lead.findById(id);
    if (!lead) {
      res.status(404).json({ success: false, message: "Lead not found." });
      return;
    }

    if (name !== undefined) lead.name = name.trim();
    if (phone !== undefined) {
      const cleanPhone = normalizePhone(phone);
      if (cleanPhone && PHONE_REGEX.test(cleanPhone)) {
        lead.phone = cleanPhone;
      } else {
        res.status(400).json({
          success: false,
          message: "Please enter a valid 10-digit Indian mobile number.",
        });
        return;
      }
    }
    if (email !== undefined) lead.email = email ? email.trim().toLowerCase() : undefined;
    if (company !== undefined) lead.company = company ? company.trim() : undefined;
    if (city !== undefined) lead.city = city ? city.trim() : undefined;
    if (message !== undefined) lead.message = message ? message.trim() : "";
    if (status && LEAD_STATUSES.includes(status as LeadStatus)) {
      lead.status = status as LeadStatus;
    }

    await lead.save();

    res.status(200).json({ success: true, message: "Lead updated successfully.", data: lead });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to update lead" });
  }
}
