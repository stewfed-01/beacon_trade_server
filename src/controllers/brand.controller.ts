import { Request, Response } from "express";
import { Types } from "mongoose";
import { Brand } from "../models/Brand";
import { Product } from "../models/Product";
import { slugify, escapeRegex } from "../models/_shared/common";
import { toProductDTO } from "./product.controller";

export interface BrandDTO {
  id: string;
  slug: string;
  name: string;
  displayName: string;
  description?: string;
  website?: string;
  logoUrl?: string;
  showOnSite: boolean;
  productCount: number;
  aliases?: string[];
  dealerProof?: {
    status: string;
    issuedBy?: string;
    validTill?: string;
    documentUrl?: string;
  };
}

export function toBrandDTO(doc: any, productCount: number = 0): BrandDTO {
  return {
    id: doc._id?.toString() || doc.id,
    slug: doc.slug,
    name: doc.name,
    displayName: doc.displayName || doc.name,
    description: doc.description,
    website: doc.website,
    logoUrl: doc.logo?.url,
    showOnSite: !!doc.showOnSite,
    productCount,
    aliases: doc.aliases || [],
    dealerProof: doc.dealerProof
      ? {
          status: doc.dealerProof.status,
          issuedBy: doc.dealerProof.issuedBy,
          validTill: doc.dealerProof.validTill
            ? new Date(doc.dealerProof.validTill).toISOString()
            : undefined,
          documentUrl: doc.dealerProof.document?.url,
        }
      : undefined,
  };
}

/**
 * GET /api/brands
 * List all active brands with live product counts
 */
export async function getBrands(req: Request, res: Response): Promise<void> {
  try {
    const { all, sort, hasProducts } = req.query;

    const filter: Record<string, any> = {};
    if (all !== "true") {
      filter.isActive = true;
    }

    // Aggregate counts of published products grouped by brand
    const [rawBrands, productCounts] = await Promise.all([
      Brand.find(filter).sort({ sortOrder: 1, name: 1 }).lean(),
      Product.aggregate([
        { $match: { status: "published" } },
        { $group: { _id: "$brand", count: { $sum: 1 } } },
      ]),
    ]);

    const countMap = new Map<string, number>();
    for (const item of productCounts) {
      if (item._id) {
        countMap.set(item._id.toString(), item.count);
      }
    }

    let brandDTOs = rawBrands.map((b: any) => {
      const count = countMap.get(b._id.toString()) || 0;
      return toBrandDTO(b, count);
    });

    if (hasProducts === "true") {
      brandDTOs = brandDTOs.filter((b) => b.productCount > 0);
    }

    if (sort === "products") {
      brandDTOs.sort((a, b) => b.productCount - a.productCount);
    } else if (sort === "name") {
      brandDTOs.sort((a, b) => a.displayName.localeCompare(b.displayName));
    }

    res.status(200).json({
      success: true,
      count: brandDTOs.length,
      data: brandDTOs,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch brands" });
  }
}

/**
 * GET /api/brands/:slugOrId
 * Fetch single brand details along with all its catalogued products
 */
export async function getBrandBySlugOrId(req: Request, res: Response): Promise<void> {
  try {
    const identifier = String(req.params.slugOrId);
    let query: Record<string, any>;

    if (Types.ObjectId.isValid(identifier)) {
      query = { _id: new Types.ObjectId(identifier) };
    } else {
      query = {
        $or: [
          { slug: identifier },
          { name: new RegExp(`^${escapeRegex(identifier)}$`, "i") },
          { displayName: new RegExp(`^${escapeRegex(identifier)}$`, "i") },
          { aliases: identifier },
        ],
      };
    }

    const brandDoc: any = await Brand.findOne(query).lean();
    if (!brandDoc) {
      res.status(404).json({ success: false, message: `Brand "${identifier}" not found` });
      return;
    }

    // Fetch products belonging to this brand
    const rawProducts = await Product.find({
      $or: [
        { brand: brandDoc._id },
        { brandName: brandDoc.displayName || brandDoc.name },
      ],
      status: "published",
    })
      .populate("brand", "name displayName slug")
      .populate("category", "name slug")
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    const productDTOs = rawProducts.map((p: any) => toProductDTO(p, p.category?.slug));
    const brandDTO = toBrandDTO(brandDoc, productDTOs.length);

    res.status(200).json({
      success: true,
      brand: brandDTO,
      products: productDTOs,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch brand" });
  }
}

/**
 * POST /api/brands
 * Create brand
 */
export async function createBrand(req: Request, res: Response): Promise<void> {
  try {
    const data = req.body;
    if (!data.name) {
      res.status(400).json({ success: false, message: "Brand name is required." });
      return;
    }

    const name = data.name.trim();
    const existing = await Brand.findOne({ name });
    if (existing) {
      res.status(400).json({ success: false, message: `Brand "${name}" already exists.` });
      return;
    }

    const brand = new Brand({
      ...data,
      name,
      displayName: data.displayName || name,
      slug: data.slug || slugify(name),
    });

    await brand.save();

    res.status(201).json({
      success: true,
      data: toBrandDTO(brand.toObject()),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create brand" });
  }
}

/**
 * PUT /api/brands/:id
 * Update brand
 */
export async function updateBrand(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid brand ID." });
      return;
    }

    const updateData = { ...req.body };
    if (updateData.name) {
      updateData.name = updateData.name.trim();
    }

    const updated = await Brand.findByIdAndUpdate(id, updateData, { new: true, runValidators: true }).lean();
    if (!updated) {
      res.status(404).json({ success: false, message: "Brand not found." });
      return;
    }

    res.status(200).json({
      success: true,
      data: toBrandDTO(updated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update brand" });
  }
}

/**
 * DELETE /api/brands/:id
 * Delete or soft delete brand
 */
export async function deleteBrand(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid brand ID." });
      return;
    }

    const productCount = await Product.countDocuments({ brand: new Types.ObjectId(id) });
    if (productCount > 0) {
      res.status(400).json({
        success: false,
        message: `Cannot delete brand with ${productCount} active products. Reassign products or deactivate the brand instead.`,
      });
      return;
    }

    const deleted = await Brand.findByIdAndDelete(id);
    if (!deleted) {
      res.status(404).json({ success: false, message: "Brand not found." });
      return;
    }

    res.status(200).json({ success: true, message: "Brand deleted successfully." });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete brand" });
  }
}
