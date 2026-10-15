import { Model, Schema, Types } from "mongoose";
import { IMediaAsset, ISeo, MediaAssetSchema, SeoSchema, defineModel, slugify } from "./_shared/common";

/** The 8 catalogue categories (plan section 3.1). Starter data is in seed/defaults.ts. */
export interface ICategory {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  /** Short introduction shown at the top of the category page. */
  intro?: string;
  image?: IMediaAsset;
  /** Material Symbols icon name, optional. */
  icon?: string;
  /** "Each category points to the categories normally bought with it." */
  relatedCategories: Types.ObjectId[];
  /** Which filters the category page shows (plan 3.4). */
  filters: { brand: boolean; application: boolean; size: boolean; colour: boolean; grade: boolean };
  seo: ISeo;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CategorySchema = new Schema<ICategory>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    intro: { type: String, trim: true, maxlength: 600 },
    image: MediaAssetSchema,
    icon: String,
    relatedCategories: [{ type: Schema.Types.ObjectId, ref: "Category" }],
    filters: {
      brand: { type: Boolean, default: true }, application: { type: Boolean, default: true },
      size: { type: Boolean, default: true }, colour: { type: Boolean, default: true }, grade: { type: Boolean, default: false },
    },
    seo: { type: SeoSchema, default: () => ({}) },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
CategorySchema.pre("validate", function () { if (!this.slug) this.slug = slugify(this.name); });
CategorySchema.index({ isActive: 1, sortOrder: 1 });

export const Category = defineModel<ICategory, Model<ICategory>>("Category", CategorySchema);
