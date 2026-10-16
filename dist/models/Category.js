"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Category = void 0;
const mongoose_1 = require("mongoose");
const common_1 = require("./_shared/common");
const CategorySchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    intro: { type: String, trim: true, maxlength: 600 },
    image: common_1.MediaAssetSchema,
    icon: String,
    relatedCategories: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Category" }],
    filters: {
        brand: { type: Boolean, default: true }, application: { type: Boolean, default: true },
        size: { type: Boolean, default: true }, colour: { type: Boolean, default: true }, grade: { type: Boolean, default: false },
    },
    seo: { type: common_1.SeoSchema, default: () => ({}) },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
CategorySchema.pre("validate", function () { if (!this.slug)
    this.slug = (0, common_1.slugify)(this.name); });
CategorySchema.index({ isActive: 1, sortOrder: 1 });
exports.Category = (0, common_1.defineModel)("Category", CategorySchema);
