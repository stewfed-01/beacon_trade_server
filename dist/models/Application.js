"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Application = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const ItemSchema = new mongoose_1.Schema({
    product: { type: mongoose_1.Schema.Types.ObjectId, ref: "Product" },
    category: { type: mongoose_1.Schema.Types.ObjectId, ref: "Category" },
    label: { type: String, required: true, trim: true },
    quantity: { type: Number, default: 1, min: 1 },
    unit: { type: String, enum: enums_1.UNITS, default: "pcs" },
    optional: { type: Boolean, default: false },
    note: String,
}, { _id: true });
ItemSchema.pre("validate", function () {
    if (!this.product && !this.category)
        this.invalidate("product", "Pick a product or a category for each set item.");
});
const ApplicationSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    summary: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true },
    image: common_1.MediaAssetSchema,
    items: { type: [ItemSchema], default: [] },
    showSealantHelper: { type: Boolean, default: false },
    seo: { type: common_1.SeoSchema, default: () => ({}) },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
ApplicationSchema.pre("validate", function () { if (!this.slug)
    this.slug = (0, common_1.slugify)(this.name); });
ApplicationSchema.index({ isActive: 1, sortOrder: 1 });
exports.Application = (0, common_1.defineModel)("Application", ApplicationSchema);
