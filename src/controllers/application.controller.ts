import { Request, Response } from "express";
import mongoose, { Types } from "mongoose";
import { Application } from "../models/Application";
import { SealantRule } from "../models/SealantRule";
import { Project } from "../models/Project";
import { Category } from "../models/Category";
import { Product } from "../models/Product";
import { slugify, escapeRegex } from "../models/_shared/common";
import { uploadBufferToCloudinary, deleteFromCloudinary } from "../libs/cloudinary";
import { toProductDTO } from "./product.controller";
import { toProjectCardDTO } from "./project.controller";

export interface ApplicationItemDTO {
  id: string;
  label: string;
  quantity: number;
  unit: string;
  optional: boolean;
  note?: string;
  product?: any;
  category?: any;
}

export interface ApplicationDTO {
  id: string;
  slug: string;
  name: string;
  summary?: string;
  description?: string;
  imageUrl?: string;
  image?: {
    url: string;
    key?: string;
    alt?: string;
    width?: number;
    height?: number;
  };
  showSealantHelper: boolean;
  sortOrder: number;
  isActive: boolean;
  itemsCount: number;
  items: ApplicationItemDTO[];
  createdAt?: string;
  updatedAt?: string;
}

export function toApplicationItemDTO(item: any): ApplicationItemDTO {
  return {
    id: item._id?.toString() || item.id,
    label: item.label,
    quantity: item.quantity || 1,
    unit: item.unit || "pcs",
    optional: !!item.optional,
    note: item.note,
    product: item.product
      ? typeof item.product === "object" && item.product._id
        ? {
            id: item.product._id.toString(),
            name: item.product.name,
            code: item.product.code,
            slug: item.product.slug,
            brandName: item.product.brandName || item.product.brand?.name,
            imageUrl: item.product.images?.[0]?.url,
            images: item.product.images,
            price: item.product.price,
          }
        : item.product.toString()
      : undefined,
    category: item.category
      ? typeof item.category === "object" && item.category._id
        ? {
            id: item.category._id.toString(),
            name: item.category.name,
            slug: item.category.slug,
            icon: item.category.icon,
          }
        : item.category.toString()
      : undefined,
  };
}

export function toApplicationDTO(doc: any): ApplicationDTO {
  return {
    id: doc._id?.toString() || doc.id,
    slug: doc.slug,
    name: doc.name,
    summary: doc.summary,
    description: doc.description,
    imageUrl: doc.image?.url,
    image: doc.image
      ? {
          url: doc.image.url,
          key: doc.image.key,
          alt: doc.image.alt,
          width: doc.image.width,
          height: doc.image.height,
        }
      : undefined,
    showSealantHelper: !!doc.showSealantHelper,
    sortOrder: typeof doc.sortOrder === "number" ? doc.sortOrder : 0,
    isActive: doc.isActive !== false,
    itemsCount: doc.items?.length || 0,
    items: (doc.items || []).map(toApplicationItemDTO),
    createdAt: doc.createdAt ? new Date(doc.createdAt).toISOString() : undefined,
    updatedAt: doc.updatedAt ? new Date(doc.updatedAt).toISOString() : undefined,
  };
}

/**
 * Helper to process image files and JSON stringified fields
 */
async function processApplicationFiles(req: Request, data: any): Promise<void> {
  const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
  const imageFile = files?.image?.[0] || files?.file?.[0] || req.file;

  if (imageFile) {
    const uploadResult = await uploadBufferToCloudinary(
      imageFile.buffer,
      imageFile.originalname,
      imageFile.mimetype,
      { category: "applications" }
    );
    data.image = uploadResult.mediaAsset;
    data.imageUrl = uploadResult.secure_url;
  } else if (data.image && typeof data.image === "object" && data.image.url) {
    // Keep as-is or ensure structure
    data.image = {
      url: data.image.url,
      key: data.image.key || undefined,
      alt: data.image.alt || data.name || "Application Image",
    };
  } else if (data.imageUrl && !data.image) {
    data.image = {
      url: data.imageUrl,
      key: data.imageKey || undefined,
      alt: data.name || "Application Image",
    };
  }

  // Parse JSON-encoded form fields when sent via FormData
  if (typeof data.items === "string") {
    try {
      data.items = JSON.parse(data.items);
    } catch {
      data.items = [];
    }
  }

  if (typeof data.showSealantHelper === "string") {
    data.showSealantHelper = data.showSealantHelper === "true";
  }
  if (typeof data.isActive === "string") {
    data.isActive = data.isActive === "true";
  }
  if (typeof data.sortOrder === "string") {
    data.sortOrder = Number(data.sortOrder) || 0;
  }
}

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
 * List all applications (public sees active; ?all=true shows all for admin)
 */
export async function getApplications(req: Request, res: Response): Promise<void> {
  try {
    // If database connection was interrupted, attempt automatic reconnection
    if (mongoose.connection.readyState === 0 && process.env.MONGODB_URI) {
      try {
        console.log("🔄 Database disconnected in getApplications. Attempting reconnection...");
        await mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
      } catch (connErr: any) {
        console.warn("⚠️ Reconnection failed in getApplications:", connErr.message);
      }
    }

    const { all, search, sort } = req.query;

    const filter: Record<string, any> = {};
    if (all !== "true") {
      filter.isActive = true;
    }

    if (search && typeof search === "string" && search.trim()) {
      const escaped = escapeRegex(search.trim());
      filter.$or = [
        { name: { $regex: escaped, $options: "i" } },
        { slug: { $regex: escaped, $options: "i" } },
        { summary: { $regex: escaped, $options: "i" } },
      ];
    }

    let sortObj: Record<string, any> = { sortOrder: 1, name: 1 };
    if (sort === "name") {
      sortObj = { name: 1 };
    } else if (sort === "newest") {
      sortObj = { createdAt: -1 };
    }

    const raw = await Application.find(filter)
      .populate("items.product", "name code slug brandName images price")
      .populate("items.category", "name slug icon")
      .sort(sortObj)
      .lean();

    const data = raw.map(toApplicationDTO);

    res.status(200).json({ success: true, count: data.length, data });
  } catch (error: any) {
    console.error("❌ getApplications error:", error);
    const isConnErr =
      error.message?.includes("SSL") ||
      error.message?.includes("whitelist") ||
      error.message?.includes("connect") ||
      error.name === "MongooseServerSelectionError";

    res.status(500).json({
      success: false,
      message: isConnErr
        ? "MongoDB Atlas connection issue: Please verify that your current public IP is whitelisted in MongoDB Atlas Network Access."
        : error.message || "Failed to fetch applications",
      data: [],
    });
  }
}

/**
 * GET /api/applications/:slugOrId
 * Get single application by ID or slug
 */
export async function getApplicationBySlugOrId(req: Request, res: Response): Promise<void> {
  try {
    const slugOrId = String(req.params.slugOrId);
    const filter = Types.ObjectId.isValid(slugOrId)
      ? { _id: new Types.ObjectId(slugOrId) }
      : { slug: slugOrId };

    const doc = await Application.findOne(filter)
      .populate("items.product", "name code slug brandName images price")
      .populate("items.category", "name slug icon")
      .lean();

    if (!doc) {
      res.status(404).json({ success: false, message: `Application "${slugOrId}" not found.` });
      return;
    }

    res.status(200).json({ success: true, data: toApplicationDTO(doc) });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch application" });
  }
}

/**
 * Resolves each BOM item's product or category:
 * 1. If a valid ObjectId is provided (via productId or product), converts to Types.ObjectId.
 * 2. If a valid ObjectId is provided (via categoryId or category), converts to Types.ObjectId.
 * 3. If neither ObjectId is provided, intelligently searches the Product collection by code, exact name, or partial name.
 * 4. If no product matches, searches Category collection by name or slug.
 * 5. If still neither, throws a clear descriptive error so the user knows which item requires selection.
 */
async function sanitizeAndResolveItems(rawItems: any[]): Promise<any[]> {
  const result: any[] = [];

  for (const rawItem of rawItems) {
    if (!rawItem) continue;

    let productId: Types.ObjectId | undefined;
    let categoryId: Types.ObjectId | undefined;

    // Direct product ObjectId
    const rawProdVal = rawItem.productId || rawItem.product;
    if (rawProdVal) {
      const prodStr = typeof rawProdVal === "object" ? (rawProdVal._id || rawProdVal.id) : rawProdVal;
      if (prodStr && Types.ObjectId.isValid(String(prodStr))) {
        productId = new Types.ObjectId(String(prodStr));
      }
    }

    // Direct category ObjectId
    const rawCatVal = rawItem.categoryId || rawItem.category;
    if (rawCatVal) {
      const catStr = typeof rawCatVal === "object" ? (rawCatVal._id || rawCatVal.id) : rawCatVal;
      if (catStr && Types.ObjectId.isValid(String(catStr))) {
        categoryId = new Types.ObjectId(String(catStr));
      }
    }

    // Intelligent auto-resolution from text if no ObjectId was assigned
    const searchCandidate = (
      rawItem.productName ||
      rawItem.label ||
      (typeof rawProdVal === "string" && !Types.ObjectId.isValid(rawProdVal) ? rawProdVal : "")
    ).toString().trim();

    if (!productId && !categoryId && searchCandidate) {
      // 1. Exact match on Product code (e.g., "995", "4991")
      let matchedProd = await Product.findOne({
        code: { $regex: new RegExp(`^${escapeRegex(searchCandidate)}$`, "i") },
      }).select("_id name code");

      // 2. Exact match on Product name
      if (!matchedProd) {
        matchedProd = await Product.findOne({
          name: { $regex: new RegExp(`^${escapeRegex(searchCandidate)}$`, "i") },
        }).select("_id name code");
      }

      // 3. Partial / word boundary regex match on name or code
      if (!matchedProd && searchCandidate.length >= 3) {
        matchedProd = await Product.findOne({
          $or: [
            { name: { $regex: escapeRegex(searchCandidate), $options: "i" } },
            { code: { $regex: escapeRegex(searchCandidate), $options: "i" } },
          ],
        }).select("_id name code");
      }

      if (matchedProd) {
        productId = matchedProd._id;
      } else {
        // 4. Try matching Category by name or slug
        const matchedCat = await Category.findOne({
          $or: [
            { name: { $regex: new RegExp(`^${escapeRegex(searchCandidate)}$`, "i") } },
            { slug: { $regex: new RegExp(`^${escapeRegex(searchCandidate)}$`, "i") } },
            { name: { $regex: escapeRegex(searchCandidate), $options: "i" } },
          ],
        }).select("_id name");

        if (matchedCat) {
          categoryId = matchedCat._id;
        }
      }
    }

    // Validation: ItemSchema requires either product or category
    if (!productId && !categoryId) {
      throw new Error(
        `Material item "${rawItem.label || searchCandidate || 'Item'}" must have a valid linked Product or Category. Please select a product from the catalog or specify a valid category.`
      );
    }

    let finalLabel = rawItem.label ? String(rawItem.label).trim() : "";
    if (!finalLabel && productId) {
      const prodDoc = await Product.findById(productId).select("name");
      if (prodDoc?.name) finalLabel = prodDoc.name;
    }
    if (!finalLabel && categoryId) {
      const catDoc = await Category.findById(categoryId).select("name");
      if (catDoc?.name) finalLabel = catDoc.name;
    }
    if (!finalLabel) finalLabel = searchCandidate || "Material Item";

    result.push({
      _id: rawItem.id && Types.ObjectId.isValid(rawItem.id) ? new Types.ObjectId(rawItem.id) : undefined,
      label: finalLabel,
      product: productId,
      category: categoryId,
      quantity: Math.max(1, Number(rawItem.quantity) || 1),
      unit: rawItem.unit || "pcs",
      optional: !!rawItem.optional,
      note: rawItem.note ? String(rawItem.note).trim() : "",
    });
  }

  return result;
}

/**
 * POST /api/applications
 * Create a new application / solution set (admin)
 */
export async function createApplication(req: Request, res: Response): Promise<void> {
  try {
    const data = { ...req.body };
    await processApplicationFiles(req, data);

    if (!data.name || !data.name.trim()) {
      res.status(400).json({ success: false, message: "Application name is required." });
      return;
    }

    const name = data.name.trim();
    const slug = (data.slug && data.slug.trim()) ? slugify(data.slug.trim()) : slugify(name);

    const existingName = await Application.findOne({ name });
    if (existingName) {
      res.status(400).json({ success: false, message: `Application with name "${name}" already exists.` });
      return;
    }

    const existingSlug = await Application.findOne({ slug });
    if (existingSlug) {
      res.status(400).json({ success: false, message: `Application with slug "${slug}" already exists.` });
      return;
    }

    // Sanitize and resolve items
    const rawItems = Array.isArray(data.items) ? data.items : [];
    const items = await sanitizeAndResolveItems(rawItems);

    const application = new Application({
      name,
      slug,
      summary: data.summary ? data.summary.trim() : "",
      description: data.description ? data.description.trim() : "",
      image: data.image,
      items,
      showSealantHelper: !!data.showSealantHelper,
      sortOrder: typeof data.sortOrder === "number" ? data.sortOrder : 0,
      isActive: data.isActive !== false,
    });

    await application.save();

    const populated = await Application.findById(application._id)
      .populate("items.product", "name code slug brandName images price")
      .populate("items.category", "name slug icon")
      .lean();

    res.status(201).json({
      success: true,
      message: `Application "${name}" created successfully.`,
      data: toApplicationDTO(populated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create application" });
  }
}

/**
 * PUT /api/applications/:id
 * Update an existing application (admin)
 */
export async function updateApplication(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid application ID." });
      return;
    }

    const existing = await Application.findById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Application not found." });
      return;
    }

    const updateData = { ...req.body };
    await processApplicationFiles(req, updateData);

    if (updateData.name) {
      updateData.name = updateData.name.trim();
      // Check if name is taken by another application
      const nameConflict = await Application.findOne({ name: updateData.name, _id: { $ne: id } });
      if (nameConflict) {
        res.status(400).json({ success: false, message: `Application name "${updateData.name}" is already taken.` });
        return;
      }
    }

    if (updateData.slug) {
      updateData.slug = slugify(updateData.slug.trim());
      const slugConflict = await Application.findOne({ slug: updateData.slug, _id: { $ne: id } });
      if (slugConflict) {
        res.status(400).json({ success: false, message: `Application slug "${updateData.slug}" is already taken.` });
        return;
      }
    }

    // Detect image replacement or removal and clean up Cloudinary
    if (updateData.image !== undefined) {
      const oldImage = existing.image;
      const newImageUrl = updateData.image?.url;
      const newImageKey = updateData.image?.key;

      if (oldImage && (oldImage.url || oldImage.key)) {
        const isReplaced = (!newImageUrl && !newImageKey) || (newImageUrl && newImageUrl !== oldImage.url);
        if (isReplaced) {
          const target = oldImage.key || oldImage.url;
          if (target) {
            try {
              await deleteFromCloudinary(target, "image");
              console.log(`🗑️ Deleted replaced application image from Cloudinary: ${target}`);
            } catch (err: any) {
              console.warn(`Failed to delete old application image ${target} from Cloudinary:`, err.message);
            }
          }
        }
      }
    }

    // Sanitize and resolve items if provided
    if (Array.isArray(updateData.items)) {
      updateData.items = await sanitizeAndResolveItems(updateData.items);
    }

    const updated = await Application.findByIdAndUpdate(id, updateData, { new: true, runValidators: true })
      .populate("items.product", "name code slug brandName images price")
      .populate("items.category", "name slug icon")
      .lean();

    res.status(200).json({
      success: true,
      message: `Application "${updated?.name}" updated successfully.`,
      data: toApplicationDTO(updated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update application" });
  }
}

/**
 * DELETE /api/applications/:id
 * Delete an application / solution set (admin)
 */
export async function deleteApplication(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid application ID." });
      return;
    }

    const application = await Application.findById(id);
    if (!application) {
      res.status(404).json({ success: false, message: "Application not found." });
      return;
    }

    // Clean up Cloudinary hero image
    if (application.image) {
      const target = application.image.key || application.image.url;
      if (target) {
        try {
          await deleteFromCloudinary(target, "image");
          console.log(`🗑️ Deleted application hero image from Cloudinary: ${target}`);
        } catch (err: any) {
          console.warn(`Failed to delete application image ${target} from Cloudinary:`, err.message);
        }
      }
    }

    // Disassociate application from any projects that reference it
    await Project.updateMany(
      { applications: new Types.ObjectId(id) },
      { $pull: { applications: new Types.ObjectId(id) } }
    );

    await Application.findByIdAndDelete(id);

    res.status(200).json({
      success: true,
      message: `Application "${application.name}" deleted successfully.`,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete application" });
  }
}
