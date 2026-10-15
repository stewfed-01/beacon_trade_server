import { Model, Schema, Types } from "mongoose";
import { DEALER_PROOF_STATUSES, DealerProofStatus } from "./_shared/enums";
import { FileAssetSchema, IFileAsset, IMediaAsset, MediaAssetSchema, defineModel, slugify } from "./_shared/common";

/**
 * Plan 3.5 and 8.6: brand spellings are fixed once for the whole site, and a
 * logo may be shown only after dealer proof is recorded.
 */
export interface IBrand {
  _id: Types.ObjectId;
  /** Official internal name, e.g. "Dow Corning". */
  name: string;
  /** What visitors see, e.g. "DOWSIL™". Beacon decides (plan section 3.5). */
  displayName: string;
  slug: string;
  /** Old or alternative spellings so search still works: "Tapsun", "Fisher", "Dow Corning". */
  aliases: string[];
  description?: string;
  logo?: IMediaAsset;
  website?: string;
  dealerProof: {
    status: DealerProofStatus;
    document?: IFileAsset;
    issuedBy?: string;
    validTill?: Date;
    verifiedAt?: Date;
    verifiedBy?: Types.ObjectId;
  };
  /** Only true when dealerProof.status is "verified" (enforced below). */
  showOnSite: boolean;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const BrandSchema = new Schema<IBrand>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    displayName: { type: String, trim: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    aliases: { type: [String], default: [] },
    description: { type: String, trim: true, maxlength: 1000 },
    logo: MediaAssetSchema,
    website: { type: String, trim: true },
    dealerProof: {
      status: { type: String, enum: DEALER_PROOF_STATUSES as unknown as string[], default: "none" },
      document: FileAssetSchema,
      issuedBy: String,
      validTill: Date,
      verifiedAt: Date,
      verifiedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },
    showOnSite: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

BrandSchema.pre("validate", function () {
  if (!this.displayName) this.displayName = this.name;
  if (!this.slug) this.slug = slugify(this.name);
  if (this.showOnSite && this.dealerProof?.status !== "verified") {
    this.invalidate("showOnSite", "A brand logo can be shown only after dealer proof is verified.");
  }
});
BrandSchema.index({ isActive: 1, showOnSite: 1, sortOrder: 1 });

export const Brand = defineModel<IBrand, Model<IBrand>>("Brand", BrandSchema);
