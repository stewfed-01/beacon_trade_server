"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.toProductDTO = toProductDTO;
exports.getProducts = getProducts;
exports.getProductsPageData = getProductsPageData;
exports.getProductsByCategory = getProductsByCategory;
exports.getProductByIdentifier = getProductByIdentifier;
exports.createProduct = createProduct;
exports.updateProduct = updateProduct;
exports.deleteProduct = deleteProduct;
exports.updateStockStatus = updateStockStatus;
const mongoose_1 = require("mongoose");
const Product_1 = require("../models/Product");
const Category_1 = require("../models/Category");
const Brand_1 = require("../models/Brand");
const SealantRule_1 = require("../models/SealantRule");
const common_1 = require("../models/_shared/common");
function toProductDTO(doc, catSlug) {
    const categorySlug = catSlug ||
        (doc.category && typeof doc.category === "object" ? doc.category.slug : "") ||
        (doc.categoryName ? (0, common_1.slugify)(doc.categoryName) : "");
    return {
        id: doc._id?.toString() || doc.id,
        slug: doc.slug,
        code: doc.code,
        name: doc.name,
        brandName: (doc.brand && typeof doc.brand === "object"
            ? doc.brand.displayName || doc.brand.name
            : doc.brandName) || "",
        categoryName: (doc.category && typeof doc.category === "object"
            ? doc.category.name
            : doc.categoryName) || "",
        categorySlug,
        grade: doc.grade,
        shortDescription: doc.shortDescription,
        description: doc.description,
        mainUse: doc.mainUse,
        surfaces: doc.surfaces || [],
        packSize: doc.packSize,
        sizes: (doc.sizes || []).map((s) => ({ label: s.label })),
        colours: (doc.colours || []).map((c) => ({ name: c.name, hex: c.hex })),
        specs: (doc.specs || []).map((s) => ({ label: s.label, value: s.value })),
        standards: doc.standards || [],
        images: (doc.images || []).map((img) => ({ url: img.url, alt: img.alt })),
        datasheetUrl: doc.datasheet?.url,
        datasheetRequiresPhone: doc.datasheetRequiresPhone ?? true,
        pricing: {
            mode: doc.pricing?.mode || "quote_only",
            amount: doc.pricing?.amount,
            unit: doc.pricing?.unit,
            gstPercent: doc.pricing?.gstPercent ?? 18,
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
async function getProducts(req, res) {
    try {
        const { category, brand, search, q, popular, featured, status = "published", page = "1", limit = "50", sort = "sortOrder", } = req.query;
        const filter = {};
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
            if (mongoose_1.Types.ObjectId.isValid(category)) {
                filter.category = new mongoose_1.Types.ObjectId(category);
            }
            else {
                const foundCategory = await Category_1.Category.findOne({ slug: category }).lean();
                if (foundCategory) {
                    filter.category = foundCategory._id;
                }
                else {
                    res.status(200).json({ success: true, count: 0, total: 0, page: 1, totalPages: 0, data: [] });
                    return;
                }
            }
        }
        // Brand filter by slug, name or ObjectId
        if (brand) {
            if (mongoose_1.Types.ObjectId.isValid(brand)) {
                filter.brand = new mongoose_1.Types.ObjectId(brand);
            }
            else {
                const foundBrand = await Brand_1.Brand.findOne({
                    $or: [{ slug: brand }, { name: brand }, { displayName: brand }],
                }).lean();
                if (foundBrand) {
                    filter.brand = foundBrand._id;
                }
                else {
                    res.status(200).json({ success: true, count: 0, total: 0, page: 1, totalPages: 0, data: [] });
                    return;
                }
            }
        }
        // Search query on name, code, brandName, or keywords
        const searchQuery = (search || q);
        if (searchQuery && searchQuery.trim()) {
            const term = searchQuery.trim();
            const regex = new RegExp(term, "i");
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
        let sortOption = { sortOrder: 1, name: 1 };
        if (sort === "name")
            sortOption = { name: 1 };
        else if (sort === "-name")
            sortOption = { name: -1 };
        else if (sort === "popular")
            sortOption = { isPopular: -1, sortOrder: 1 };
        else if (sort === "newest")
            sortOption = { createdAt: -1 };
        else if (sort === "featured")
            sortOption = { isFeatured: -1, featuredOrder: 1 };
        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = parseInt(limit, 10) || 50;
        const skip = (pageNum - 1) * limitNum;
        const [total, rawProducts, allCategories] = await Promise.all([
            Product_1.Product.countDocuments(filter),
            limitNum > 0
                ? Product_1.Product.find(filter)
                    .populate("brand", "name displayName slug")
                    .populate("category", "name slug")
                    .sort(sortOption)
                    .skip(skip)
                    .limit(limitNum)
                    .lean()
                : Product_1.Product.find(filter)
                    .populate("brand", "name displayName slug")
                    .populate("category", "name slug")
                    .sort(sortOption)
                    .lean(),
            Category_1.Category.find({}, "name slug").lean(),
        ]);
        const catSlugMap = new Map();
        for (const c of allCategories) {
            catSlugMap.set(c._id.toString(), c.slug);
        }
        const data = rawProducts.map((p) => {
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
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || "Failed to fetch products" });
    }
}
/**
 * GET /api/products/page-data
 * Full dataset for the products hub page: categories with counts, popular items, searchIndex, brands, sealant rules
 */
async function getProductsPageData(req, res) {
    try {
        const [rawCategories, rawProducts, rawBrands, rawRules] = await Promise.all([
            Category_1.Category.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
            Product_1.Product.find({ status: "published" })
                .populate("brand", "name displayName slug")
                .populate("category", "name slug")
                .sort({ sortOrder: 1 })
                .lean(),
            Brand_1.Brand.find({ isActive: true }).sort({ sortOrder: 1 }).lean(),
            SealantRule_1.SealantRule.find({ isActive: true })
                .populate({
                path: "recommended",
                populate: [
                    { path: "brand", select: "name displayName slug" },
                    { path: "category", select: "name slug" },
                ],
            })
                .lean(),
        ]);
        const catSlugMap = new Map();
        for (const c of rawCategories) {
            catSlugMap.set(c._id.toString(), c.slug);
        }
        // Convert all published products to DTOs
        const allProductDTOs = rawProducts.map((p) => {
            const catId = p.category?._id?.toString() || p.category?.toString();
            const catSlug = catSlugMap.get(catId);
            return toProductDTO(p, catSlug);
        });
        // Compute category counts & distinct brand names
        const categoryDTOs = rawCategories.map((c) => {
            const catProds = allProductDTOs.filter((p) => p.categorySlug === c.slug);
            const brandNamesSet = new Set();
            for (const p of catProds) {
                if (p.brandName)
                    brandNamesSet.add(p.brandName);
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
        const brandDTOs = rawBrands.map((b) => {
            const brandProds = allProductDTOs.filter((p) => p.brandName === (b.displayName || b.name));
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
        const popularDTOs = allProductDTOs.filter((p) => p.isPopular);
        // Format sealant rules
        const ruleDTOs = rawRules
            .filter((r) => r.recommended)
            .map((r) => ({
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
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || "Failed to fetch products page data" });
    }
}
/**
 * GET /api/products/category/:categorySlug
 * Get category details and all products for this category
 */
async function getProductsByCategory(req, res) {
    try {
        const { categorySlug } = req.params;
        const category = await Category_1.Category.findOne({ slug: categorySlug }).lean();
        if (!category) {
            res.status(404).json({ success: false, message: `Category "${categorySlug}" not found` });
            return;
        }
        const rawProducts = await Product_1.Product.find({
            category: category._id,
            status: "published",
        })
            .populate("brand", "name displayName slug")
            .populate("category", "name slug")
            .sort({ sortOrder: 1, name: 1 })
            .lean();
        const products = rawProducts.map((p) => toProductDTO(p, category.slug));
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
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || "Failed to fetch category products" });
    }
}
/**
 * GET /api/products/:identifier
 * Find by slug, code (case-insensitive), or ObjectId
 */
async function getProductByIdentifier(req, res) {
    try {
        const identifier = String(req.params.identifier);
        let query;
        if (mongoose_1.Types.ObjectId.isValid(identifier)) {
            query = { _id: new mongoose_1.Types.ObjectId(identifier) };
        }
        else {
            query = {
                $or: [
                    { slug: identifier },
                    { code: identifier.toUpperCase() },
                ],
            };
        }
        const productDoc = await Product_1.Product.findOne(query)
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
        Product_1.Product.updateOne({ _id: productDoc._id }, { $inc: { "stats.views": 1 } }).catch(() => { });
        const catSlug = productDoc.category?.slug;
        const dto = toProductDTO(productDoc, catSlug);
        // Also populate relatedProducts as DTOs
        if (Array.isArray(productDoc.relatedProducts)) {
            dto.relatedProducts = productDoc.relatedProducts.map((rp) => toProductDTO(rp, rp.category?.slug));
        }
        res.status(200).json({
            success: true,
            data: dto,
        });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || "Failed to fetch product" });
    }
}
/**
 * POST /api/products
 * Create product
 */
async function createProduct(req, res) {
    try {
        const data = req.body;
        if (!data.name || !data.code || !data.category || !data.brand) {
            res.status(400).json({
                success: false,
                message: "Missing required fields: name, code, category, and brand are required.",
            });
            return;
        }
        const code = data.code.trim().toUpperCase();
        const existing = await Product_1.Product.findOne({ code });
        if (existing) {
            res.status(400).json({ success: false, message: `Product code ${code} is already in use.` });
            return;
        }
        const product = new Product_1.Product({
            ...data,
            code,
            slug: data.slug || (0, common_1.slugify)(data.name),
        });
        await product.save();
        const populated = await Product_1.Product.findById(product._id)
            .populate("brand", "name displayName slug")
            .populate("category", "name slug")
            .lean();
        res.status(201).json({
            success: true,
            data: toProductDTO(populated),
        });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || "Failed to create product" });
    }
}
/**
 * PUT /api/products/:id
 * Update product
 */
async function updateProduct(req, res) {
    try {
        const id = String(req.params.id);
        if (!mongoose_1.Types.ObjectId.isValid(id)) {
            res.status(400).json({ success: false, message: "Invalid product ID." });
            return;
        }
        const updateData = { ...req.body };
        if (updateData.code) {
            updateData.code = updateData.code.trim().toUpperCase();
        }
        const updated = await Product_1.Product.findByIdAndUpdate(id, updateData, { new: true, runValidators: true })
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
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || "Failed to update product" });
    }
}
/**
 * DELETE /api/products/:id
 * Delete product
 */
async function deleteProduct(req, res) {
    try {
        const id = String(req.params.id);
        if (!mongoose_1.Types.ObjectId.isValid(id)) {
            res.status(400).json({ success: false, message: "Invalid product ID." });
            return;
        }
        const deleted = await Product_1.Product.findByIdAndDelete(id);
        if (!deleted) {
            res.status(404).json({ success: false, message: "Product not found." });
            return;
        }
        res.status(200).json({ success: true, message: "Product deleted successfully." });
    }
    catch (error) {
        res.status(500).json({ success: false, message: error.message || "Failed to delete product" });
    }
}
/**
 * PATCH /api/products/:id/stock
 * Quick stock status update
 */
async function updateStockStatus(req, res) {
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
        const updated = await Product_1.Product.findByIdAndUpdate(id, {
            "stock.status": status,
            "stock.note": note,
            "stock.updatedAt": new Date(),
        }, { new: true })
            .populate("brand", "name displayName slug")
            .populate("category", "name slug")
            .lean();
        if (!updated) {
            res.status(404).json({ success: false, message: "Product not found." });
            return;
        }
        res.status(200).json({ success: true, data: toProductDTO(updated) });
    }
    catch (error) {
        res.status(400).json({ success: false, message: error.message || "Failed to update stock status" });
    }
}
