import { Model, Schema, Types } from "mongoose";
import { PROJECT_KINDS, ProjectKind } from "./_shared/enums";
import {
  BeforeAfterSchema, IBeforeAfter, IMediaAsset, ISeo, MediaAssetSchema, SeoSchema, defineModel, slugify,
} from "./_shared/common";

/** Projects Gallery entry (plan 5.7 and 8.6). */
export interface IProject {
  _id: Types.ObjectId;
  title: string;
  slug: string;
  kind: ProjectKind;
  /** Powers the gallery filter: structural glazing, ACP cladding, windows and doors... */
  applications: Types.ObjectId[];
  location: { area?: string; city?: string };
  year?: number;
  /** "What Beacon supplied or repaired." */
  scope?: string;
  description?: string;
  photos: IMediaAsset[];
  coverIndex: number;
  beforeAfter: IBeforeAfter[];
  /** Links to the products used. */
  productsUsed: Types.ObjectId[];
  /** Kept private unless the client agrees to be named. */
  clientName?: string;
  showClientName: boolean;
  isFeatured: boolean;
  isPublished: boolean;
  sortOrder: number;
  seo: ISeo;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProject>(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, unique: true, lowercase: true, trim: true },
    kind: { type: String, enum: PROJECT_KINDS as unknown as string[], default: "supply" },
    applications: [{ type: Schema.Types.ObjectId, ref: "Application" }],
    location: { area: String, city: String },
    year: { type: Number, min: 1990, max: 2100 },
    scope: { type: String, trim: true, maxlength: 500 },
    description: { type: String, trim: true },
    photos: { type: [MediaAssetSchema], default: [] },
    coverIndex: { type: Number, default: 0 },
    beforeAfter: { type: [BeforeAfterSchema], default: [] },
    productsUsed: [{ type: Schema.Types.ObjectId, ref: "Product" }],
    clientName: String,
    showClientName: { type: Boolean, default: false },
    isFeatured: { type: Boolean, default: false },
    isPublished: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
    seo: { type: SeoSchema, default: () => ({}) },
  },
  { timestamps: true },
);
ProjectSchema.pre("validate", function () { if (!this.slug) this.slug = slugify(this.title); });
ProjectSchema.index({ isPublished: 1, kind: 1, applications: 1, sortOrder: 1 });

export const Project = defineModel<IProject, Model<IProject>>("Project", ProjectSchema);
