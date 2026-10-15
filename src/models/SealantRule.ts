import { Model, Schema, Types } from "mongoose";
import {
  SEALANT_LOCATIONS, SEALANT_SURFACES, SEALANT_USES, SealantLocation, SealantSurface, SealantUse,
} from "./_shared/enums";
import { defineModel } from "./_shared/common";

/**
 * "Which sealant do I need?" (plan 5.5). The visitor answers surface + location + use;
 * the site looks up the matching rule and shows the suggested product.
 */
export interface ISealantRule {
  _id: Types.ObjectId;
  surface: SealantSurface;
  location: SealantLocation;
  use: SealantUse;
  recommended: Types.ObjectId;
  alternatives: Types.ObjectId[];
  /** Short tip, e.g. "Use primer 1200 OS on unanodised aluminium". */
  advice?: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const SealantRuleSchema = new Schema<ISealantRule>(
  {
    surface: { type: String, enum: SEALANT_SURFACES as unknown as string[], required: true },
    location: { type: String, enum: SEALANT_LOCATIONS as unknown as string[], required: true },
    use: { type: String, enum: SEALANT_USES as unknown as string[], required: true },
    recommended: { type: Schema.Types.ObjectId, ref: "Product", required: true },
    alternatives: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    advice: { type: String, trim: true, maxlength: 400 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
SealantRuleSchema.index({ surface: 1, location: 1, use: 1 }, { unique: true });

export const SealantRule = defineModel<ISealantRule, Model<ISealantRule>>("SealantRule", SealantRuleSchema);
