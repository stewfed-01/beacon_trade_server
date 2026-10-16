"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.SealantRule = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const SealantRuleSchema = new mongoose_1.Schema({
    surface: { type: String, enum: enums_1.SEALANT_SURFACES, required: true },
    location: { type: String, enum: enums_1.SEALANT_LOCATIONS, required: true },
    use: { type: String, enum: enums_1.SEALANT_USES, required: true },
    recommended: { type: mongoose_1.Schema.Types.ObjectId, ref: "Product", required: true },
    alternatives: [{ type: mongoose_1.Schema.Types.ObjectId, ref: "Product" }],
    advice: { type: String, trim: true, maxlength: 400 },
    isActive: { type: Boolean, default: true },
}, { timestamps: true });
SealantRuleSchema.index({ surface: 1, location: 1, use: 1 }, { unique: true });
exports.SealantRule = (0, common_1.defineModel)("SealantRule", SealantRuleSchema);
