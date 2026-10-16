"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Product = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const SizeSchema = new mongoose_1.Schema({ label: { type: String, required: true, trim: true }, value: Number, unit: String, packSize: String, sku: String }, { _id: false });
const ColourSchema = new mongoose_1.Schema({ name: { type: String, required: true, trim: true }, hex: { type: String, match: /^#([0-9a-f]{3}|[0-9a-f]{6})$/i } }, { _id: false });
const SpecSchema = new mongoose_1.Schema({ label: { type: String, required: true, trim: true }, value: { type: String, required: true, trim: true } }, { _id: false });
const ProductSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true, set: (v) => v?.trim().toUpperCase() },
    brand: { type: mongoose_1.Schema.Types.ObjectId, ref: "Brand", required: true },
    category: { type: mongoose_1.Schema.Types.ObjectId, ref: "Category", required: true },
    brandName: String,
    categoryName: String,
    grade: { type: String, trim: true },
    shortDescription: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true },
    mainUse: { type: String, trim: true },
    surfaces: { type: [String], default: [] },
    packSize: { type: String, trim: true },
    sizes: { type: [SizeSchema], default: [] },
    colours: { type: [ColourSchema], default: [] },
    specs: { type: [SpecSchema], default: [] },
    standards: { type: [String], default: [] },
    applications: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Application" }],
    relatedProducts: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Product" }],
    images: { type: [common_1.MediaAssetSchema], default: [] },
    datasheet: common_1.FileAssetSchema,
    datasheetRequiresPhone: { type: Boolean, default: true },
    pricing: {
        mode: { type: String, enum: enums_1.PRICING_MODES, default: "quote_only" },
        amount: { type: Number, min: 0 },
        unit: { type: String, enum: enums_1.UNITS },
        mrp: { type: Number, min: 0 },
        gstPercent: { type: Number, min: 0, max: 28, default: 18 },
        hsnCode: String,
    },
    quoteUnit: { type: String, enum: enums_1.UNITS, default: "pcs" },
    minOrderQty: { type: Number, min: 1 },
    stock: {
        status: { type: String, enum: enums_1.STOCK_STATUSES, default: "in_stock", index: true },
        note: String,
        updatedAt: Date,
        updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    },
    isFeatured: { type: Boolean, default: false },
    featuredOrder: { type: Number, default: 0 },
    isPopular: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    searchKeywords: { type: [String], default: [] },
    status: { type: String, enum: enums_1.PRODUCT_STATUSES, default: "draft", index: true },
    seo: { type: common_1.SeoSchema, default: () => ({}) },
    stats: {
        views: { type: Number, default: 0 }, quoteAdds: { type: Number, default: 0 }, downloads: { type: Number, default: 0 },
    },
    createdBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
}, { timestamps: true });
ProductSchema.pre("validate", function () {
    if (!this.slug && this.name)
        this.slug = (0, common_1.slugify)(`${this.name} ${this.code ?? ""}`);
    if (this.pricing?.mode === "public" && this.pricing.amount == null) {
        this.invalidate("pricing.amount", "Add a price, or switch the product to quote-only.");
    }
});
ProductSchema.pre("save", function () {
    if (this.isModified("stock.status"))
        this.stock.updatedAt = new Date();
});
/* Search by name, code, brand or keyword (plan 3.4). For "type 99 and find 995" prefix matching,
   add a regex query on `code` or use MongoDB Atlas Search. */
ProductSchema.index({ name: "text", code: "text", brandName: "text", searchKeywords: "text", mainUse: "text", grade: "text" }, { weights: { code: 10, name: 8, searchKeywords: 6, brandName: 4, grade: 2, mainUse: 1 }, name: "product_text" });
ProductSchema.index({ status: 1, category: 1, brand: 1, sortOrder: 1 });
ProductSchema.index({ status: 1, isFeatured: 1, featuredOrder: 1 });
ProductSchema.index({ applications: 1, status: 1 });
ProductSchema.index({ "stats.quoteAdds": -1 });
exports.Product = (0, common_1.defineModel)("Product", ProductSchema);
