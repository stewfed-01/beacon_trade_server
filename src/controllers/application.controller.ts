import { Request, Response } from "express";
import { Application } from "../models/Application";
import { SealantRule } from "../models/SealantRule";
import { Project } from "../models/Project";
import { Category } from "../models/Category";
import { toProductDTO } from "./product.controller";
import { toProjectCardDTO } from "./project.controller";

/**
 * GET /api/applications/solutions-page-data
 * Complete dataset for the Solutions by Application page directly from MongoDB
 */
export async function getSolutionsPageData(req: Request, res: Response): Promise<void> {
  try {
    const [rawApplications, rawRules, rawProjects, rawCategories] = await Promise.all([
      Application.find({ isActive: true })
        .populate({
          path: "items.product",
          populate: [
            { path: "brand", select: "name displayName slug" },
            { path: "category", select: "name slug" },
          ],
        })
        .populate("items.category", "name slug icon")
        .sort({ sortOrder: 1 })
        .lean(),
      SealantRule.find({ isActive: true })
        .populate({
          path: "recommended",
          populate: [
            { path: "brand", select: "name displayName slug" },
            { path: "category", select: "name slug" },
          ],
        })
        .lean(),
      Project.find({ isPublished: true })
        .sort({ isFeatured: -1, sortOrder: 1 })
        .limit(10)
        .lean(),
      Category.find({ isActive: true }, "name slug icon").sort({ sortOrder: 1 }).lean(),
    ]);

    const applications = rawApplications.map((app: any) => ({
      id: app._id.toString(),
      slug: app.slug,
      name: app.name,
      summary: app.summary,
      description: app.description,
      imageUrl: app.image?.url,
      showSealantHelper: !!app.showSealantHelper,
      items: (app.items || []).map((item: any) => ({
        id: item._id?.toString() || item.id,
        label: item.label,
        quantity: item.quantity || 1,
        unit: item.unit || "pcs",
        optional: !!item.optional,
        note: item.note,
        product: item.product ? toProductDTO(item.product) : undefined,
        category: item.category
          ? {
              name: item.category.name,
              slug: item.category.slug,
              icon: item.category.icon,
              productCount: 0,
            }
          : undefined,
      })),
    }));

    const rules = rawRules
      .filter((r: any) => r.recommended)
      .map((r: any) => ({
        surface: r.surface,
        location: r.location,
        use: r.use,
        advice: r.advice,
        product: toProductDTO(r.recommended),
      }));

    const projects = rawProjects.map(toProjectCardDTO);

    const categories = rawCategories.map((c: any) => ({
      name: c.name,
      slug: c.slug,
    }));

    res.status(200).json({
      success: true,
      data: {
        applications,
        rules,
        projects,
        categories,
      },
    });
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: error.message || "Failed to load solutions page data",
    });
  }
}

/**
 * GET /api/applications
 * List all active applications
 */
export async function getApplications(req: Request, res: Response): Promise<void> {
  try {
    const raw = await Application.find({ isActive: true })
      .populate("items.product", "name code slug brandName")
      .populate("items.category", "name slug")
      .sort({ sortOrder: 1 })
      .lean();

    const data = raw.map((app: any) => ({
      id: app._id.toString(),
      slug: app.slug,
      name: app.name,
      summary: app.summary,
      description: app.description,
      imageUrl: app.image?.url,
      showSealantHelper: !!app.showSealantHelper,
      itemsCount: app.items?.length || 0,
    }));

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch applications" });
  }
}
