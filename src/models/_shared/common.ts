import mongoose, { Model, Schema, Types } from "mongoose";

/** Next.js hot reload re-runs files; this avoids "OverwriteModelError". */
export function defineModel<T, M = Model<T>>(name: string, schema: Schema<any, any, any, any>): M {
  return ((mongoose.models[name] as unknown as M) ?? mongoose.model(name, schema)) as M;
}

export const slugify = (text: string): string =>
  text.toLowerCase().trim().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");

/** Keeps the last 10 digits, so +91 97680 24800 and 09768024800 match. */
export const normalizePhone = (v?: string): string | undefined => {
  if (!v) return v;
  const d = v.replace(/\D/g, "");
  return d.length > 10 ? d.slice(-10) : d;
};
export const PHONE_REGEX = /^[6-9]\d{9}$/;
export const PHONE_MATCH: [RegExp, string] = [PHONE_REGEX, "Enter a valid 10-digit mobile number"];

/** Escapes special regex characters to safely handle user search queries without ReDoS. */
export const escapeRegex = (text: string): string =>
  text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/* ---------- reusable sub-documents ---------- */

/** An image stored in Cloudinary / S3 / UploadThing. */
export interface IMediaAsset {
  url: string; key?: string; alt?: string; width?: number; height?: number; mimeType?: string; sizeBytes?: number;
}
export const MediaAssetSchema = new Schema<IMediaAsset>(
  { url: { type: String, required: true, trim: true }, key: String, alt: { type: String, trim: true },
    width: Number, height: Number, mimeType: String, sizeBytes: Number },
  { _id: false },
);

/** PDF, Excel, drawing or any non-image upload. */
export interface IFileAsset { url: string; key?: string; name: string; mimeType?: string; sizeBytes?: number }
export const FileAssetSchema = new Schema<IFileAsset>(
  { url: { type: String, required: true }, key: String, name: { type: String, required: true, trim: true },
    mimeType: String, sizeBytes: Number },
  { _id: false },
);

export interface ISeo { metaTitle?: string; metaDescription?: string; ogImage?: string; noIndex?: boolean }
export const SeoSchema = new Schema<ISeo>(
  { metaTitle: { type: String, trim: true, maxlength: 70 }, metaDescription: { type: String, trim: true, maxlength: 170 },
    ogImage: String, noIndex: { type: Boolean, default: false } },
  { _id: false },
);

export interface INote { text: string; by?: Types.ObjectId; byName?: string; at: Date }
export const NoteSchema = new Schema<INote>(
  { text: { type: String, required: true, trim: true, maxlength: 2000 },
    by: { type: Schema.Types.ObjectId, ref: "User" }, byName: String, at: { type: Date, default: Date.now } },
  { _id: true },
);

/** "Each change is recorded with the date and user" (section 8.3). */
export interface IStatusChange<S extends string = string> { status: S; at: Date; by?: Types.ObjectId; byName?: string; note?: string }
export function statusHistorySchema<S extends string>(values: readonly S[]): Schema<IStatusChange<S>> {
  return new Schema<IStatusChange>(
    { status: { type: String, enum: values as unknown as string[], required: true }, at: { type: Date, default: Date.now },
      by: { type: Schema.Types.ObjectId, ref: "User" }, byName: String, note: { type: String, trim: true } },
    { _id: false },
  ) as unknown as Schema<IStatusChange<S>>;
}

export interface IBeforeAfter { before: IMediaAsset; after: IMediaAsset; caption?: string; location?: string }
export const BeforeAfterSchema = new Schema<IBeforeAfter>(
  { before: { type: MediaAssetSchema, required: true }, after: { type: MediaAssetSchema, required: true },
    caption: String, location: String },
  { _id: false },
);
