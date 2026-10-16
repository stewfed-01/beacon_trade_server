"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Brand = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const BrandSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, unique: true },
    displayName: { type: String, trim: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    aliases: { type: [String], default: [] },
    description: { type: String, trim: true, maxlength: 1000 },
    logo: common_1.MediaAssetSchema,
    website: { type: String, trim: true },
    dealerProof: {
        status: { type: String, enum: enums_1.DEALER_PROOF_STATUSES, default: "none" },
        document: common_1.FileAssetSchema,
        issuedBy: String,
        validTill: Date,
        verifiedAt: Date,
        verifiedBy: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    },
    showOnSite: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
BrandSchema.pre("validate", function () {
    if (!this.displayName)
        this.displayName = this.name;
    if (!this.slug)
        this.slug = (0, common_1.slugify)(this.name);
    if (this.showOnSite && this.dealerProof?.status !== "verified") {
        this.invalidate("showOnSite", "A brand logo can be shown only after dealer proof is verified.");
    }
});
BrandSchema.index({ isActive: 1, showOnSite: 1, sortOrder: 1 });
exports.Brand = (0, common_1.defineModel)("Brand", BrandSchema);
