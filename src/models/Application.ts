import { Model, Schema, Types } from "mongoose";
import { UNITS, Unit } from "./_shared/enums";
import { IMediaAsset, ISeo, MediaAssetSchema, SeoSchema, defineModel, slugify } from "./_shared/common";

/** One job in a set, e.g. "structural sealant", "spacer tape". Powers "Add all to Quote". */
export interface IApplicationItem {
  /** A specific product, OR a whole category when Beacon has not picked one (e.g. "Window hardware"). */
  product?: Types.ObjectId;
  category?: Types.ObjectId;
  label: string;
  quantity: number;
  unit: Unit;
  optional: boolean;
  note?: string;
}

/** Solutions by Application (plan 5.4): structural glazing, ACP cladding, windows and doors, glass doors, roofing. */
export interface IApplication {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  summary?: string;
  description?: string;
  image?: IMediaAsset;
  items: IApplicationItem[];
  /** Show the "Which sealant do I need?" helper on this page. */
  showSealantHelper: boolean;
  seo: ISeo;
  sortOrder: number;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ItemSchema = new Schema<IApplicationItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    category: { type: Schema.Types.ObjectId, ref: "Category" },
    label: { type: String, trim: true, default: "Material Item" },
    quantity: { type: Number, default: 1, min: 1 },
    unit: { type: String, enum: UNITS as unknown as string[], default: "pcs" },
    optional: { type: Boolean, default: false },
    note: String,
  },
  { _id: true },
);
ItemSchema.pre("validate", function () {
  if (!this.product && !this.category) this.invalidate("product", "Pick a product or a category for each set item.");
});

const ApplicationSchema = new Schema<IApplication>(
  {
    name: { type: String, required: true, trim: true, unique: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    summary: { type: String, trim: true, maxlength: 300 },
    description: { type: String, trim: true },
    image: MediaAssetSchema,
    items: { type: [ItemSchema], default: [] },
    showSealantHelper: { type: Boolean, default: false },
    seo: { type: SeoSchema, default: () => ({}) },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
ApplicationSchema.pre("validate", function () { if (!this.slug) this.slug = slugify(this.name); });
ApplicationSchema.index({ isActive: 1, sortOrder: 1 });

export const Application = defineModel<IApplication, Model<IApplication>>("Application", ApplicationSchema);
