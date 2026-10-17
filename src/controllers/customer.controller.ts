import { Request, Response } from "express";
import { Types } from "mongoose";
import { Customer, ICustomer } from "../models/Customer";
import { Quote } from "../models/Quote";
import { Lead } from "../models/Lead";
import { CUSTOMER_TYPES, CustomerType } from "../models/_shared/enums";
import { escapeRegex, normalizePhone, PHONE_REGEX } from "../models/_shared/common";

/**
 * GET /api/customers
 * List customers with search, type filters, and "same name" grouping/filtering (admin)
 */
export async function getCustomers(req: Request, res: Response): Promise<void> {
  try {
    const {
      search,
      type,
      sameNameOnly,
      sort = "recent",
      page = "1",
      limit = "50",
    } = req.query;

    // 1. Detect all names that appear more than once across the entire customer base
    const duplicateNamesAgg = await Customer.aggregate([
      {
        $group: {
          _id: { $toLower: { $trim: { input: "$name" } } },
          count: { $sum: 1 },
          names: { $addToSet: "$name" },
        },
      },
      {
        $match: {
          count: { $gt: 1 },
          _id: { $ne: "" },
        },
      },
    ]);

    const duplicateNamesMap = new Map<string, number>();
    for (const item of duplicateNamesAgg) {
      if (item._id) {
        duplicateNamesMap.set(item._id, item.count);
      }
    }

    // 2. Build MongoDB query filter
    const filter: Record<string, any> = {};

    if (type && CUSTOMER_TYPES.includes(type as CustomerType)) {
      filter.type = type;
    }

    if (search && typeof search === "string" && search.trim()) {
      const q = search.trim();
      const safeQ = escapeRegex(q);
      const searchRegex = new RegExp(safeQ, "i");

      // Check if search query matches phone digits
      const digitsOnly = q.replace(/\D/g, "");
      const phoneQuery = digitsOnly.length >= 4 ? { phone: new RegExp(escapeRegex(digitsOnly), "i") } : null;

      filter.$or = [
        { name: searchRegex },
        { company: searchRegex },
        { email: searchRegex },
        { city: searchRegex },
        { gstin: searchRegex },
        ...(phoneQuery ? [phoneQuery] : []),
      ];
    }

    // If user specifically requested to view only customers sharing the same name
    if (sameNameOnly === "true") {
      const duplicateNormalizedNames = Array.from(duplicateNamesMap.keys());
      if (duplicateNormalizedNames.length === 0) {
        // No duplicate names in DB
        res.status(200).json({
          success: true,
          total: 0,
          duplicateNamesCount: 0,
          data: [],
        });
        return;
      }

      // Match names (case-insensitive) using regex alternation
      filter.$expr = {
        $in: [{ $toLower: { $trim: { input: "$name" } } }, duplicateNormalizedNames],
      };
    }

    // 3. Determine sorting
    let sortOptions: Record<string, 1 | -1> = { updatedAt: -1 };
    if (sort === "name") {
      sortOptions = { name: 1, phone: 1 };
    } else if (sort === "quotes") {
      sortOptions = { "stats.quotes": -1, updatedAt: -1 };
    } else if (sort === "leads") {
      sortOptions = { "stats.leads": -1, updatedAt: -1 };
    } else if (sort === "oldest") {
      sortOptions = { createdAt: 1 };
    } else {
      // Default: recent inquiries first
      sortOptions = { "stats.lastEnquiryAt": -1, createdAt: -1 };
    }

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 50));
    const skip = (pageNum - 1) * limitNum;

    const [total, rawCustomers] = await Promise.all([
      Customer.countDocuments(filter),
      Customer.find(filter)
        .sort(sortOptions)
        .skip(skip)
        .limit(limitNum)
        .lean(),
    ]);

    // 4. Enrich customer records with same-name count and same-name flag
    const enrichedCustomers = rawCustomers.map((c: any) => {
      const normName = String(c.name || "").trim().toLowerCase();
      const sameNameCount = duplicateNamesMap.get(normName) || 1;
      return {
        ...c,
        sameNameCount,
        hasSameName: sameNameCount > 1,
      };
    });

    res.status(200).json({
      success: true,
      total,
      page: pageNum,
      totalPages: Math.ceil(total / limitNum) || 1,
      duplicateNamesCount: duplicateNamesMap.size,
      data: enrichedCustomers,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch customers" });
  }
}

/**
 * GET /api/customers/:id
 * Get single customer profile with linked quotes, leads, and other accounts sharing the same name
 */
export async function getCustomerById(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || "");
    if (!id || !Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid customer ID" });
      return;
    }

    const customer = await Customer.findById(id).lean();
    if (!customer) {
      res.status(404).json({ success: false, message: "Customer not found" });
      return;
    }

    const customerObjId = new Types.ObjectId(id);
    const customerPhone = customer.phone;

    // Fetch linked quotes, leads, and same-name customers concurrently
    const [quotes, leads, sameNameCustomers] = await Promise.all([
      Quote.find({
        $or: [{ customer: customerObjId }, { "contact.phone": customerPhone }],
      })
        .select("quoteNumber status pricing items contact createdAt")
        .sort({ createdAt: -1 })
        .lean(),

      Lead.find({
        $or: [{ customer: customerObjId }, { phone: customerPhone }],
      })
        .select("source status name company city message createdAt")
        .sort({ createdAt: -1 })
        .lean(),

      Customer.find({
        _id: { $ne: customerObjId },
        name: new RegExp(`^${escapeRegex(customer.name.trim())}$`, "i"),
      })
        .select("_id name company phone city email stats createdAt")
        .lean(),
    ]);

    res.status(200).json({
      success: true,
      data: {
        ...customer,
        sameNameCount: sameNameCustomers.length + 1,
        hasSameName: sameNameCustomers.length > 0,
        sameNameCustomers,
        quotes,
        leads,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch customer profile" });
  }
}

/**
 * PUT /api/customers/:id
 * Update customer details (admin)
 */
export async function updateCustomer(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || "");
    if (!id || !Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid customer ID" });
      return;
    }

    const { name, company, type, email, city, address, gstin, altPhones, isActive } = req.body;

    const updateFields: Partial<ICustomer> = {};

    if (name !== undefined) {
      if (typeof name !== "string" || !name.trim()) {
        res.status(400).json({ success: false, message: "Customer name cannot be empty." });
        return;
      }
      updateFields.name = name.trim();
    }

    if (company !== undefined) {
      updateFields.company = typeof company === "string" ? company.trim() : undefined;
    }

    if (type !== undefined) {
      if (CUSTOMER_TYPES.includes(type as CustomerType)) {
        updateFields.type = type as CustomerType;
      }
    }

    if (email !== undefined) {
      updateFields.email = typeof email === "string" && email.trim() ? email.trim().toLowerCase() : undefined;
    }

    if (city !== undefined) {
      updateFields.city = typeof city === "string" ? city.trim() : undefined;
    }

    if (address !== undefined) {
      updateFields.address = typeof address === "string" ? address.trim() : undefined;
    }

    if (gstin !== undefined) {
      updateFields.gstin = typeof gstin === "string" && gstin.trim() ? gstin.trim().toUpperCase() : undefined;
    }

    if (isActive !== undefined) {
      updateFields.isActive = Boolean(isActive);
    }

    if (Array.isArray(altPhones)) {
      updateFields.altPhones = altPhones
        .map((p) => normalizePhone(String(p)))
        .filter((p): p is string => Boolean(p && PHONE_REGEX.test(p)));
    }

    const updatedCustomer = await Customer.findByIdAndUpdate(
      id,
      { $set: updateFields },
      { new: true, runValidators: true }
    );

    if (!updatedCustomer) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }

    res.status(200).json({
      success: true,
      message: "Customer details updated successfully.",
      data: updatedCustomer,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to update customer" });
  }
}

/**
 * POST /api/customers/:id/notes
 * Add internal admin note to customer profile
 */
export async function addCustomerNote(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || "");
    if (!id || !Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid customer ID" });
      return;
    }

    const { text, byName } = req.body;

    if (!text || typeof text !== "string" || !text.trim()) {
      res.status(400).json({ success: false, message: "Note text is required." });
      return;
    }

    const customer = await Customer.findById(id);
    if (!customer) {
      res.status(404).json({ success: false, message: "Customer not found." });
      return;
    }

    const newNote = {
      text: text.trim(),
      byName: byName || "Admin",
      at: new Date(),
    };

    customer.notes.push(newNote as any);
    await customer.save();

    res.status(200).json({
      success: true,
      message: "Note added successfully.",
      data: customer.notes,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to add note" });
  }
}

/**
 * DELETE /api/customers/:id
 * Delete customer record (admin)
 */
export async function deleteCustomer(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id || "");
    if (!id || !Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid customer ID" });
      return;
    }

    const deleted = await Customer.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Customer record not found." });
      return;
    }

    res.status(200).json({
      success: true,
      message: `Customer ${deleted.name} (${deleted.phone}) deleted successfully.`,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete customer" });
  }
}
