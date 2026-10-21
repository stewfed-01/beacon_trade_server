import { Request, Response } from "express";
import { Types } from "mongoose";
import { Product } from "../models/Product";
import { Category } from "../models/Category";
import { Brand } from "../models/Brand";
import { SealantRule } from "../models/SealantRule";
import { Application } from "../models/Application";
import { slugify, escapeRegex } from "../models/_shared/common";
import { deleteFromCloudinary } from "../libs/cloudinary";

export interface ProductDTO {
  id: string;
  slug: string;
  code: string;
  name: string;
  brandName: string;
  categoryName: string;
  categorySlug: string;
  grade?: string;
  shortDescription?: string;
  description?: string;
  mainUse?: string;
  surfaces?: string[];
  packSize?: string;
  sizes: { label: string }[];
  colours: { name: string; hex?: string }[];
  specs?: { label: string; value: string }[];
  standards: string[];
  images: { url: string; alt?: string }[];
  imageUrl?: string;
  datasheetUrl?: string;
  datasheetRequiresPhone: boolean;
  pricing: { mode: "quote_only" | "public"; amount?: number; unit?: string; gstPercent?: number; mrp?: number };
  quoteUnit: string;
  stock: { status: "in_stock" | "low_stock" | "out_of_stock" | "on_request"; note?: string };
  isFeatured: boolean;
  isPopular: boolean;
  searchKeywords: string[];
  relatedProducts?: any[];
  applications?: any[];
}

export function toProductDTO(doc: any, catSlug?: string): ProductDTO {
  const categorySlug =
    catSlug ||
    (doc.category && typeof doc.category === "object" ? doc.category.slug : "") ||
    (doc.categoryName ? slugify(doc.categoryName) : "");

  return {
    id: doc._id?.toString() || doc.id,
    slug: doc.slug,
    code: doc.code,
    name: doc.name,
    brandName:
      (doc.brand && typeof doc.brand === "object"
        ? doc.brand.displayName || doc.brand.name
        : doc.brandName) || "",
    categoryName:
      (doc.category && typeof doc.category === "object"
        ? doc.category.name
        : doc.categoryName) || "",
    categorySlug,
    grade: doc.grade,
    shortDescription: doc.shortDescription,
    description: doc.description,
    mainUse: doc.mainUse,
    surfaces: doc.surfaces || [],
    packSize: doc.packSize,
    sizes: (doc.sizes || []).map((s: any) => ({ label: s.label })),
    colours: (doc.colours || []).map((c: any) => ({ name: c.name, hex: c.hex })),
    specs: (doc.specs || []).map((s: any) => ({ label: s.label, value: s.value })),
    standards: doc.standards || [],
    images: (doc.images || []).map((img: any) => ({ url: img.url, alt: img.alt })),
    imageUrl: (doc.images && doc.images[0]?.url) || (doc as any).imageUrl || undefined,
    datasheetUrl: doc.datasheet?.url,
    datasheetRequiresPhone: doc.datasheetRequiresPhone ?? true,
    pricing: {
      mode: doc.pricing?.mode || "quote_only",
      amount: doc.pricing?.amount,
      unit: doc.pricing?.unit,
      gstPercent: doc.pricing?.gstPercent ?? 18,
      mrp: doc.pricing?.mrp,
    },
    quoteUnit: doc.quoteUnit || "pcs",
    stock: {
      status: doc.stock?.status || "in_stock",
      note: doc.stock?.note,
    },
    isFeatured: !!doc.isFeatured,
    isPopular: !!doc.isPopular,
    searchKeywords: doc.searchKeywords || [],
    relatedProducts: doc.relatedProducts,
    applications: doc.applications,
  };
}

/**
 * GET /api/products
 * List products with filtering, search, sorting and pagination
 */
export async function getProducts(req: Request, res: Response): Promise<void> {
  try {
    const {
      category,
      brand,
      search,
      q,
      popular,
      featured,
      status = "published",
      page = "1",
      limit = "50",
      sort = "sortOrder",
    } = req.query;

    const filter: Record<string, any> = {};

    if (status && status !== "all") {
      filter.status = status;
    }

    if (popular === "true") {
      filter.isPopular = true;
    }

    if (featured === "true") {
      filter.isFeatured = true;
    }

    // Category filter by slug or ObjectId
    if (category) {
      if (Types.ObjectId.isValid(category as string)) {
        filter.category = new Types.ObjectId(category as string);
      } else {
        const foundCategory = await Category.findOne({ slug: category as string }).lean();
        if (foundCategory) {
          filter.category = foundCategory._id;
        } else {
          res.status(200).json({ success: true, count: 0, total: 0, page: 1, totalPages: 0, data: [] });
          return;
        }
      }
    }

    // Brand filter by slug, name or ObjectId
    if (brand) {
      if (Types.ObjectId.isValid(brand as string)) {
        filter.brand = new Types.ObjectId(brand as string);
      } else {
        const foundBrand = await Brand.findOne({
          $or: [{ slug: brand as string }, { name: brand as string }, { displayName: brand as string }],
        }).lean();
        if (foundBrand) {
          filter.brand = foundBrand._id;
        } else {
          res.status(200).json({ success: true, count: 0, total: 0, page: 1, totalPages: 0, data: [] });
          return;
        }
      }
    }

    // Search query on name, code, brandName, or keywords
    const searchQuery = search || q;
    if (searchQuery && typeof searchQuery === "string" && searchQuery.trim()) {
      const term = searchQuery.trim();
      const regex = new RegExp(escapeRegex(term), "i");
      filter.$or = [
        { code: regex },
        { name: regex },
        { brandName: regex },
        { categoryName: regex },
        { searchKeywords: regex },
        { mainUse: regex },
      ];
    }

    // Sorting
    let sortOption: Record<string, 1 | -1> = { sortOrder: 1, name: 1 };
    if (sort === "name") sortOption = { name: 1 };
    else if (sort === "-name") sortOption = { name: -1 };
    else if (sort === "popular") sortOption = { isPopular: -1, sortOrder: 1 };
    else if (sort === "newest") sortOption = { createdAt: -1 };
    else if (sort === "featured") sortOption = { isFeatured: -1, featuredOrder: 1 };

    const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
    const parsedLimit = parseInt(limit as string, 10);
    const limitNum = isNaN(parsedLimit) ? 50 : Math.max(0, parsedLimit);
    const skip = limitNum > 0 ? (pageNum - 1) * limitNum : 0;

    const [total, rawProducts, allCategories] = await Promise.all([
      Product.countDocuments(filter),
      limitNum > 0
        ? Product.find(filter)
            .populate("brand", "name displayName slug")
            .populate("category", "name slug")
            .sort(sortOption)
            .skip(skip)
            .limit(limitNum)
            .lean()
        : Product.find(filter)
            .populate("brand", "name displayName slug")
            .populate("category", "name slug")
            .sort(sortOption)
            .lean(),
      Category.find({}, "name slug").lean(),
    ]);

    const catSlugMap = new Map<string, string>();
    for (const c of allCategories) {
      catSlugMap.set(c._id.toString(), c.slug);
    }

    const data = rawProducts.map((p: any) => {
      const catId = p.category?._id?.toString() || p.category?.toString();
      const catSlug = catSlugMap.get(catId);
      return toProductDTO(p, catSlug);
    });

    res.status(200).json({
      success: true,
      count: data.length,
      total,
      page: pageNum,
      totalPages: limitNum > 0 ? Math.ceil(total / limitNum) : 1,
      data,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch products" });
  }
}

/**
 * GET /api/products/page-data
 * Full dataset for the products hub page: categories with counts, popular items, searchIndex, brands, sealant rules
 */
export async function getProductsPageData(req: Request, res: Response): Promise<void> {
  try {
    const [rawCategories, rawProducts, rawBrands, rawRules] = await Promise.all([
      Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      Product.find({ status: "published" })
        .populate("brand", "name displayName slug")
        .populate("category", "name slug")
        .sort({ sortOrder: 1 })
        .lean(),
      Brand.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
      SealantRule.find({ isActive: true })
        .populate({
          path: "recommended",
          populate: [
            { path: "brand", select: "name displayName slug" },
            { path: "category", select: "name slug" },
          ],
        })
        .lean(),
    ]);

    const catSlugMap = new Map<string, string>();
    for (const c of rawCategories) {
      catSlugMap.set(c._id.toString(), c.slug);
    }

    // Convert all published products to DTOs
    const allProductDTOs = rawProducts.map((p: any) => {
      const catId = p.category?._id?.toString() || p.category?.toString();
      const catSlug = catSlugMap.get(catId);
      return toProductDTO(p, catSlug);
    });

    // Compute category counts & distinct brand names
    const categoryDTOs = rawCategories.map((c: any) => {
      const catProds = allProductDTOs.filter((p) => p.categorySlug === c.slug);
      const brandNamesSet = new Set<string>();
      for (const p of catProds) {
        if (p.brandName) brandNamesSet.add(p.brandName);
      }
      return {
        id: c._id.toString(),
        slug: c.slug,
        name: c.name,
        intro: c.intro,
        imageUrl: c.image?.url,
        icon: c.icon,
        productCount: catProds.length,
        brandNames: Array.from(brandNamesSet),
      };
    });

    // Compute brand counts
    const brandDTOs = rawBrands.map((b: any) => {
      const brandProds = allProductDTOs.filter(
        (p) => p.brandName === (b.displayName || b.name)
      );
      return {
        id: b._id.toString(),
        slug: b.slug,
        displayName: b.displayName || b.name,
        logoUrl: b.showOnSite && b.dealerProof?.status === "verified" ? b.logo?.url : undefined,
        showOnSite: !!b.showOnSite,
        productCount: brandProds.length,
      };
    });

    // Popular products
    let popularDTOs = allProductDTOs.filter((p) => p.isPopular);
    if (popularDTOs.length === 0) {
      popularDTOs = allProductDTOs.slice(0, 8);
    }

    // Format sealant rules
    const ruleDTOs = rawRules
      .filter((r: any) => r.recommended)
      .map((r: any) => ({
        surface: r.surface,
        location: r.location,
        use: r.use,
        advice: r.advice,
        product: toProductDTO(r.recommended),
      }));

    res.status(200).json({
      success: true,
      data: {
        categories: categoryDTOs,
        popular: popularDTOs,
        searchIndex: allProductDTOs,
        brands: brandDTOs,
        rules: ruleDTOs,
      },
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch products page data" });
  }
}

/**
 * GET /api/products/category/:categorySlug
 * Get category details and all products for this category
 */
export async function getProductsByCategory(req: Request, res: Response): Promise<void> {
  try {
    const { categorySlug } = req.params;

    const category = await Category.findOne({ slug: categorySlug }).lean();
    if (!category) {
      res.status(404).json({ success: false, message: `Category "${categorySlug}" not found` });
      return;
    }

    const rawProducts = await Product.find({
      category: category._id,
      status: "published",
    })
      .populate("brand", "name displayName slug")
      .populate("category", "name slug")
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    const products = rawProducts.map((p: any) => toProductDTO(p, category.slug));

    res.status(200).json({
      success: true,
      category: {
        id: category._id.toString(),
        slug: category.slug,
        name: category.name,
        intro: category.intro,
        imageUrl: category.image?.url,
        icon: category.icon,
        productCount: products.length,
      },
      products,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch category products" });
  }
}

/**
 * GET /api/products/:identifier
 * Find by slug, code (case-insensitive), or ObjectId
 */
export async function getProductByIdentifier(req: Request, res: Response): Promise<void> {
  try {
    const identifier = String(req.params.identifier);
    let query: Record<string, any>;

    if (Types.ObjectId.isValid(identifier)) {
      query = { _id: new Types.ObjectId(identifier) };
    } else {
      query = {
        $or: [
          { slug: identifier },
          { code: identifier.toUpperCase() },
        ],
      };
    }

    const productDoc: any = await Product.findOne(query)
      .populate("brand", "name displayName slug")
      .populate("category", "name slug")
      .populate({
        path: "relatedProducts",
        populate: [
          { path: "brand", select: "name displayName slug" },
          { path: "category", select: "name slug" },
        ],
      })
      .populate("applications", "name slug summary")
      .lean();

    if (!productDoc) {
      res.status(404).json({ success: false, message: `Product "${identifier}" not found` });
      return;
    }

    // Increment view count asynchronously
    Product.updateOne({ _id: productDoc._id }, { $inc: { "stats.views": 1 } }).catch(() => {});

    const catSlug = productDoc.category?.slug;
    const dto = toProductDTO(productDoc, catSlug);

    // Also populate relatedProducts as DTOs
    if (Array.isArray(productDoc.relatedProducts)) {
      dto.relatedProducts = productDoc.relatedProducts.map((rp: any) =>
        toProductDTO(rp, rp.category?.slug)
      );
    }

    res.status(200).json({
      success: true,
      data: dto,
    });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to fetch product" });
  }
}

import { uploadBufferToCloudinary } from "../libs/cloudinary";

/**
 * Helper to process product multipart files (images and datasheet)
 */
async function processProductFiles(req: Request, data: Record<string, any>): Promise<void> {
  const filesMap = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;

  // Extract images
  const imageFiles: Express.Multer.File[] = [];
  if (filesMap?.["images"]) {
    imageFiles.push(...filesMap["images"]);
  }
  if (filesMap?.["image"]) {
    imageFiles.push(...filesMap["image"]);
  }
  if (req.file && (req.file.fieldname === "images" || req.file.fieldname === "image")) {
    imageFiles.push(req.file);
  }

  // Extract datasheet
  const datasheetFile =
    filesMap?.["datasheet"]?.[0] ||
    filesMap?.["file"]?.[0] ||
    (req.file?.fieldname === "datasheet" || req.file?.fieldname === "file" ? req.file : undefined);

  if (imageFiles.length > 0) {
    const uploadPromises = imageFiles.map((file) =>
      uploadBufferToCloudinary(file.buffer, file.originalname, file.mimetype, {
        category: "products",
      })
    );
    const uploaded = await Promise.all(uploadPromises);
    const mediaAssets = uploaded.map((u) => u.mediaAsset);
    if (Array.isArray(data.images)) {
      data.images.push(...mediaAssets);
    } else {
      data.images = mediaAssets;
    }
  }

  if (datasheetFile) {
    const sheetResult = await uploadBufferToCloudinary(
      datasheetFile.buffer,
      datasheetFile.originalname,
      datasheetFile.mimetype,
      { category: "datasheets" }
    );
    data.datasheet = sheetResult.fileAsset;
  }

  // Parse JSON-encoded form fields when sent via FormData
  const jsonFields = [
    "surfaces",
    "sizes",
    "colours",
    "specs",
    "standards",
    "applications",
    "relatedProducts",
    "images",
    "datasheet",
    "pricing",
    "stock",
    "seo",
  ];

  for (const field of jsonFields) {
    if (typeof data[field] === "string") {
      try {
        data[field] = JSON.parse(data[field]);
      } catch {
        if (field === "surfaces" || field === "standards") {
          data[field] = data[field].split(",").map((s: string) => s.trim()).filter(Boolean);
        }
      }
    }
  }

  if (typeof data.datasheetRequiresPhone === "string") {
    data.datasheetRequiresPhone = data.datasheetRequiresPhone === "true";
  }
  if (typeof data.sortOrder === "string") {
    data.sortOrder = Number(data.sortOrder) || 0;
  }
}

/**
 * POST /api/products
 * Create product (supports JSON and multipart/form-data with images and datasheet)
 */
export async function createProduct(req: Request, res: Response): Promise<void> {
  try {
    const data = { ...req.body };
    await processProductFiles(req, data);

    if (!data.name || !data.code || !data.category || !data.brand) {
      res.status(400).json({
        success: false,
        message: "Missing required fields: name, code, category, and brand are required.",
      });
      return;
    }

    const code = data.code.trim().toUpperCase();
    const existing = await Product.findOne({ code });
    if (existing) {
      res.status(400).json({ success: false, message: `Product code ${code} is already in use.` });
      return;
    }

    const product = new Product({
      ...data,
      code,
      slug: data.slug || slugify(data.name),
    });

    await product.save();
    const populated = await Product.findById(product._id)
      .populate("brand", "name displayName slug")
      .populate("category", "name slug")
      .lean();

    res.status(201).json({
      success: true,
      data: toProductDTO(populated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to create product" });
  }
}

/**
 * PUT /api/products/:id
 * Update product (supports JSON and multipart/form-data with images and datasheet)
 * Automatically removes replaced or removed images and datasheets from Cloudinary.
 */
export async function updateProduct(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid product ID." });
      return;
    }

    const existing = await Product.findById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Product not found." });
      return;
    }

    const updateData = { ...req.body };
    await processProductFiles(req, updateData);

    if (updateData.code) {
      updateData.code = updateData.code.trim().toUpperCase();
    }

    // Detect removed/replaced images and delete them from Cloudinary
    if (Array.isArray(updateData.images)) {
      const newUrlsOrKeys = new Set(
        updateData.images
          .map((img: any) => (typeof img === "string" ? img : img.url || img.key))
          .filter(Boolean)
      );

      const removedImages = (existing.images || []).filter(
        (oldImg) =>
          oldImg &&
          !newUrlsOrKeys.has(oldImg.url) &&
          (!oldImg.key || !newUrlsOrKeys.has(oldImg.key))
      );

      for (const removed of removedImages) {
        const target = removed.key || removed.url;
        if (target) {
          try {
            await deleteFromCloudinary(target, "image");
            console.log(`🗑️ Deleted replaced/removed image from Cloudinary: ${target}`);
          } catch (err: any) {
            console.warn(`Failed to delete removed image ${target} from Cloudinary:`, err.message);
          }
        }
      }

      // Sync primary imageUrl
      if (updateData.images.length > 0) {
        updateData.imageUrl = updateData.images[0].url;
      } else {
        updateData.imageUrl = null;
      }
    }

    // Detect removed/replaced technical datasheet and delete from Cloudinary
    if (updateData.datasheet !== undefined) {
      const oldSheet = existing.datasheet;
      const newSheet = updateData.datasheet;
      if (
        oldSheet &&
        (!newSheet || (oldSheet.url !== newSheet.url && oldSheet.key !== newSheet.key))
      ) {
        const target = oldSheet.key || oldSheet.url;
        if (target) {
          try {
            await deleteFromCloudinary(target, "raw");
            console.log(`🗑️ Deleted replaced/removed datasheet from Cloudinary: ${target}`);
          } catch (err: any) {
            console.warn(`Failed to delete removed datasheet ${target} from Cloudinary:`, err.message);
          }
        }
      }
    }

    const updated = await Product.findByIdAndUpdate(id, updateData, { new: true, runValidators: true })
      .populate("brand", "name displayName slug")
      .populate("category", "name slug")
      .lean();

    if (!updated) {
      res.status(404).json({ success: false, message: "Product not found." });
      return;
    }

    res.status(200).json({
      success: true,
      data: toProductDTO(updated),
    });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update product" });
  }
}

/**
 * DELETE /api/products/:id
 * Delete product and purge all associated images and datasheets from Cloudinary
 */
export async function deleteProduct(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    if (!Types.ObjectId.isValid(id)) {
      res.status(400).json({ success: false, message: "Invalid product ID." });
      return;
    }

    const existing = await Product.findById(id);
    if (!existing) {
      res.status(404).json({ success: false, message: "Product not found." });
      return;
    }

    // Delete all product images from Cloudinary
    if (Array.isArray(existing.images) && existing.images.length > 0) {
      for (const img of existing.images) {
        const target = img.key || img.url;
        if (target) {
          try {
            await deleteFromCloudinary(target, "image");
            console.log(`🗑️ Deleted product image from Cloudinary on delete: ${target}`);
          } catch (err: any) {
            console.warn(`Failed to delete image ${target} from Cloudinary on delete:`, err.message);
          }
        }
      }
    }

    // Delete technical datasheet from Cloudinary if present
    if (existing.datasheet?.url || existing.datasheet?.key) {
      const target = existing.datasheet.key || existing.datasheet.url;
      try {
        await deleteFromCloudinary(target, "raw");
        console.log(`🗑️ Deleted product datasheet from Cloudinary on delete: ${target}`);
      } catch (err: any) {
        console.warn(`Failed to delete datasheet ${target} from Cloudinary on delete:`, err.message);
      }
    }

    await Product.findByIdAndDelete(id);

    res.status(200).json({ success: true, message: "Product and associated Cloudinary assets deleted successfully." });
  } catch (error: any) {
    res.status(500).json({ success: false, message: error.message || "Failed to delete product" });
  }
}


/**
 * PATCH /api/products/:id/stock
 * Quick stock status update
 */
export async function updateStockStatus(req: Request, res: Response): Promise<void> {
  try {
    const id = String(req.params.id);
    const { status, note } = req.body;

    const allowed = ["in_stock", "low_stock", "out_of_stock", "on_request"];
    if (!status || !allowed.includes(status)) {
      res.status(400).json({
        success: false,
        message: `Invalid stock status. Must be one of: ${allowed.join(", ")}`,
      });
      return;
    }

    const updated = await Product.findByIdAndUpdate(
      id,
      {
        "stock.status": status,
        "stock.note": note,
        "stock.updatedAt": new Date(),
      },
      { new: true }
    )
      .populate("brand", "name displayName slug")
      .populate("category", "name slug")
      .lean();

    if (!updated) {
      res.status(404).json({ success: false, message: "Product not found." });
      return;
    }

    res.status(200).json({ success: true, data: toProductDTO(updated) });
  } catch (error: any) {
    res.status(400).json({ success: false, message: error.message || "Failed to update stock status" });
  }
}
