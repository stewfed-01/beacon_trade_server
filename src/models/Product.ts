import { Model, Schema, Types } from "mongoose";
import {
  PRICING_MODES, PRODUCT_STATUSES, PricingMode, ProductStatus, STOCK_STATUSES, StockStatus, UNITS, Unit,
} from "./_shared/enums";
import {
  FileAssetSchema, IFileAsset, IMediaAsset, ISeo, MediaAssetSchema, SeoSchema, defineModel, slugify,
} from "./_shared/common";

export interface IProductSize { label: string; value?: number; unit?: string; packSize?: string; sku?: string }
export interface IProductColour { name: string; hex?: string }
export interface ISpecRow { label: string; value: string }

/**
 * One catalogue item. Covers plan sections 3.2 (card), 3.3 (product page),
 * 3.4 (search and filters) and 8.2 (product manager).
 */
export interface IProduct {
  _id: Types.ObjectId;

  /* identity */
  name: string;
  slug: string;
  /** Visitors search by this: "995", "EPF 701", "G23F". Stored uppercase and unique. */
  code: string;
  brand: Types.ObjectId;
  category: Types.ObjectId;
  /** Copies kept for fast cards and search. Refreshed when brand/category change. */
  brandName?: string;
  categoryName?: string;

  /* card + key facts */
  /** "Grade or type": Structural, Neutral cure, SS304, Eco... */
  grade?: string;
  shortDescription?: string;
  /** Cleaned text based on the brochure (plan 3.5). */
  description?: string;
  mainUse?: string;
  surfaces: string[];
  packSize?: string;
  sizes: IProductSize[];
  colours: IProductColour[];
  /** Free-form technical table. ACP and polycarbonate specs go here once Beacon supplies them. */
  specs: ISpecRow[];
  /** "IS 2553", "ASTM C1184": shown as badges. */
  standards: string[];

  /* links */
  applications: Types.ObjectId[];
  /** "Used together with": sealant + tape + backer rod. */
  relatedProducts: Types.ObjectId[];

  /* media */
  images: IMediaAsset[];
  datasheet?: IFileAsset;
  /** Plan 3.3: phone number is captured before the datasheet downloads. */
  datasheetRequiresPhone: boolean;

  /* commercial */
  pricing: { mode: PricingMode; amount?: number; unit?: Unit; mrp?: number; gstPercent?: number; hsnCode?: string };
  /** Default unit used when a buyer adds the product to the Quote List. */
  quoteUnit: Unit;
  minOrderQty?: number;
  stock: { status: StockStatus; note?: string; updatedAt?: Date; updatedBy?: Types.ObjectId };

  /* merchandising */
  isFeatured: boolean;
  featuredOrder: number;
  isPopular: boolean;
  sortOrder: number;
  /** Extra search words: "VHB", "structural glazing", old brand spellings. */
  searchKeywords: string[];

  status: ProductStatus;
  seo: ISeo;
  /** Counters for the dashboard "Top products" widget. */
  stats: { views: number; quoteAdds: number; downloads: number };

  createdBy?: Types.ObjectId;
  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const SizeSchema = new Schema<IProductSize>(
  { label: { type: String, required: true, trim: true }, value: Number, unit: String, packSize: String, sku: String },
  { _id: false },
);
const ColourSchema = new Schema<IProductColour>(
  { name: { type: String, required: true, trim: true }, hex: { type: String, match: /^#([0-9a-f]{3}|[0-9a-f]{6})$/i } },
  { _id: false },
);
const SpecSchema = new Schema<ISpecRow>(
  { label: { type: String, required: true, trim: true }, value: { type: String, required: true, trim: true } },
  { _id: false },
);

const ProductSchema = new Schema<IProduct>(
  {
    name: { type: String, required: true, trim: true, maxlength: 160 },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    code: { type: String, required: true, unique: true, trim: true, set: (v: string) => v?.trim().toUpperCase() },
    brand: { type: Schema.Types.ObjectId, ref: "Brand", required: true },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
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

    applications: [{ type: Schema.Types.ObjectId, ref: "Application" }],
    relatedProducts: [{ type: Schema.Types.ObjectId, ref: "Product" }],

    images: { type: [MediaAssetSchema], default: [] },
    datasheet: FileAssetSchema,
    datasheetRequiresPhone: { type: Boolean, default: true },

    pricing: {
      mode: { type: String, enum: PRICING_MODES as unknown as string[], default: "quote_only" },
      amount: { type: Number, min: 0 },
      unit: { type: String, enum: UNITS as unknown as string[] },
      mrp: { type: Number, min: 0 },
      gstPercent: { type: Number, min: 0, max: 28, default: 18 },
      hsnCode: String,
    },
    quoteUnit: { type: String, enum: UNITS as unknown as string[], default: "pcs" },
    minOrderQty: { type: Number, min: 1 },
    stock: {
      status: { type: String, enum: STOCK_STATUSES as unknown as string[], default: "in_stock", index: true },
      note: String,
      updatedAt: Date,
      updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    },

    isFeatured: { type: Boolean, default: false },
    featuredOrder: { type: Number, default: 0 },
    isPopular: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    searchKeywords: { type: [String], default: [] },

    status: { type: String, enum: PRODUCT_STATUSES as unknown as string[], default: "draft", index: true },
    seo: { type: SeoSchema, default: () => ({}) },
    stats: {
      views: { type: Number, default: 0 }, quoteAdds: { type: Number, default: 0 }, downloads: { type: Number, default: 0 },
    },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

ProductSchema.pre("validate", function () {
  if (!this.slug && this.name) this.slug = slugify(`${this.name} ${this.code ?? ""}`);
  if (this.pricing?.mode === "public" && this.pricing.amount == null) {
    this.invalidate("pricing.amount", "Add a price, or switch the product to quote-only.");
  }
});
ProductSchema.pre("save", function () {
  if (this.isModified("stock.status")) this.stock.updatedAt = new Date();
});

/* Search by name, code, brand or keyword (plan 3.4). For "type 99 and find 995" prefix matching,
   add a regex query on `code` or use MongoDB Atlas Search. */
ProductSchema.index(
  { name: "text", code: "text", brandName: "text", searchKeywords: "text", mainUse: "text", grade: "text" },
  { weights: { code: 10, name: 8, searchKeywords: 6, brandName: 4, grade: 2, mainUse: 1 }, name: "product_text" },
);
ProductSchema.index({ status: 1, category: 1, brand: 1, sortOrder: 1 });
ProductSchema.index({ status: 1, isFeatured: 1, featuredOrder: 1 });
ProductSchema.index({ applications: 1, status: 1 });
ProductSchema.index({ "stats.quoteAdds": -1 });

export const Product = defineModel<IProduct, Model<IProduct>>("Product", ProductSchema);
