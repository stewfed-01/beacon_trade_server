"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Project = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const ProjectSchema = new mongoose_1.Schema({
    title: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    kind: { type: String, enum: enums_1.PROJECT_KINDS, default: "supply" },
    applications: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Application" }],
    location: { area: String, city: String },
    year: { type: Number, min: 1990, max: 2100 },
    scope: { type: String, trim: true, maxlength: 500 },
    description: { type: String, trim: true },
    photos: { type: [common_1.MediaAssetSchema], default: [] },
    coverIndex: { type: Number, default: 0 },
    beforeAfter: { type: [common_1.BeforeAfterSchema], default: [] },
    productsUsed: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Product" }],
    clientName: String,
    showClientName: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    seo: { type: common_1.SeoSchema, default: () => ({}) },
}, { timestamps: true });
ProjectSchema.pre("validate", function () { if (!this.slug)
    this.slug = (0, common_1.slugify)(this.title); });
ProjectSchema.index({ isPublished: 1, kind: 1, applications: 1, sortOrder: 1 });
exports.Project = (0, common_1.defineModel)("Project", ProjectSchema);
