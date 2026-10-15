import { Model, Schema, Types } from "mongoose";
import { ADDRESS_TYPES, PHONE_KINDS, PRICING_MODES, PricingMode } from "./_shared/enums";
import {
  BeforeAfterSchema,
  FileAssetSchema,
  IBeforeAfter,
  IFileAsset,
  IMediaAsset,
  ISeo,
  MediaAssetSchema,
  defineModel,
} from "./_shared/common";

/**
 * ONE centralized document holding site configurations, "To confirm" business items,
 * and merged lightweight content (FAQs, announcements, repair service descriptions, downloads).
 */
export interface IAddress {
  label: string;
  type: (typeof ADDRESS_TYPES)[number];
  line1: string;
  line2?: string;
  area?: string;
  city: string;
  state: string;
  pincode?: string;
  geo?: { lat: number; lng: number };
  mapUrl?: string;
  isPrimary: boolean;
  showOnSite: boolean;
}

export interface IPhone {
  number: string;
  label?: string;
  person?: string;
  kind: (typeof PHONE_KINDS)[number];
  isPrimary: boolean;
  showOnSite: boolean;
}

export interface IBusinessHours {
  day: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  open?: string;
  close?: string;
  isClosed: boolean;
  note?: string;
}

export interface ICertificate {
  title: string;
  issuer?: string;
  file?: IFileAsset;
  image?: IMediaAsset;
  brand?: Types.ObjectId;
  verified: boolean;
}

/* Merged sub-documents for lightweight content */
export interface IFaqItem {
  _id?: Types.ObjectId;
  question: string;
  answer: string;
  category: string;
  sortOrder: number;
  isPublished: boolean;
}

export interface IBannerItem {
  _id?: Types.ObjectId;
  placement: string;
  title: string;
  text?: string;
  image?: IMediaAsset;
  cta?: { label: string; href: string };
  startsAt?: Date;
  endsAt?: Date;
  isActive: boolean;
  sortOrder: number;
}

export interface IRepairServiceItem {
  _id?: Types.ObjectId;
  type: string; // "external" | "internal" | "structural"
  title: string;
  intro?: string;
  includes: string[];
  image?: IMediaAsset;
  beforeAfter: IBeforeAfter[];
  sortOrder: number;
  isActive: boolean;
}

export interface IDownloadItem {
  _id?: Types.ObjectId;
  title: string;
  description?: string;
  kind: string; // "catalogue" | "brochure" | "certificate" | "other"
  file: IFileAsset;
  thumbnail?: IMediaAsset;
  requiresPhone: boolean;
  version?: string;
  downloadCount: number;
  isPublished: boolean;
  sortOrder: number;
}

export interface ISiteSettings {
  _id: Types.ObjectId;
  key: "main";
  brandName: string;
  tagline: string;
  legalName?: string;
  gstin?: string;
  foundedYear?: number;
  yearsInBusinessText?: string;
  showYearsClaim: boolean;
  contactPerson?: string;
  logo?: IMediaAsset;
  favicon?: IMediaAsset;
  addresses: IAddress[];
  phones: IPhone[];
  emails: { address: string; label?: string; isPrimary: boolean; showOnSite: boolean }[];
  whatsapp: { number?: string; defaultMessage: string };
  hours: IBusinessHours[];
  social: { facebook?: string; instagram?: string; linkedin?: string; youtube?: string; googleBusiness?: string };
  ownerMessage: { name?: string; role?: string; message?: string; photo?: IMediaAsset };
  about: { story?: string; serviceAreas: string[] };
  certificates: ICertificate[];
  repairProcess: { title: string; description?: string }[];
  defaultPricingMode: PricingMode;
  leadAlertEmails: string[];
  seo: ISeo & { titleSuffix?: string };

  /* Merged collections */
  faqs: IFaqItem[];
  banners: IBannerItem[];
  repairServices: IRepairServiceItem[];
  downloads: IDownloadItem[];

  updatedBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const AddressSchema = new Schema<IAddress>(
  {
    label: { type: String, required: true },
    type: { type: String, enum: ADDRESS_TYPES as unknown as string[], default: "office" },
    line1: { type: String, required: true },
    line2: String,
    area: String,
    city: { type: String, required: true },
    state: { type: String, default: "Maharashtra" },
    pincode: { type: String, match: /^\d{6}$/ },
    geo: { lat: Number, lng: Number },
    mapUrl: String,
    isPrimary: { type: Boolean, default: false },
    showOnSite: { type: Boolean, default: true },
  },
  { _id: true }
);

const PhoneSchema = new Schema<IPhone>(
  {
    number: { type: String, required: true, trim: true },
    label: String,
    person: String,
    kind: { type: String, enum: PHONE_KINDS as unknown as string[], default: "mobile" },
    isPrimary: { type: Boolean, default: false },
    showOnSite: { type: Boolean, default: true },
  },
  { _id: true }
);

const FaqItemSchema = new Schema<IFaqItem>(
  {
    question: { type: String, required: true, trim: true },
    answer: { type: String, default: "", trim: true },
    category: { type: String, default: "general" },
    sortOrder: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
  },
  { _id: true }
);

const BannerItemSchema = new Schema<IBannerItem>(
  {
    placement: { type: String, default: "home_hero" },
    title: { type: String, required: true, trim: true },
    text: { type: String, trim: true },
    image: MediaAssetSchema,
    cta: { label: String, href: String },
    startsAt: Date,
    endsAt: Date,
    isActive: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

const RepairServiceItemSchema = new Schema<IRepairServiceItem>(
  {
    type: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    intro: { type: String, trim: true },
    includes: { type: [String], default: [] },
    image: MediaAssetSchema,
    beforeAfter: { type: [BeforeAfterSchema], default: [] },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { _id: true }
);

const DownloadItemSchema = new Schema<IDownloadItem>(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    kind: { type: String, default: "catalogue" },
    file: { type: FileAssetSchema, required: true },
    thumbnail: MediaAssetSchema,
    requiresPhone: { type: Boolean, default: true },
    version: String,
    downloadCount: { type: Number, default: 0 },
    isPublished: { type: Boolean, default: true },
    sortOrder: { type: Number, default: 0 },
  },
  { _id: true }
);

const SiteSettingsSchema = new Schema<ISiteSettings>(
  {
    key: { type: String, enum: ["main"], default: "main", unique: true },
    brandName: { type: String, default: "Beacon Trade" },
    tagline: { type: String, default: "Where Quality Beckons" },
    legalName: String,
    gstin: { type: String, uppercase: true, match: /^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/ },
    foundedYear: { type: Number, min: 1950, max: 2100 },
    yearsInBusinessText: String,
    showYearsClaim: { type: Boolean, default: false },
    contactPerson: { type: String, default: "Mr. Babaso A. Jagtap" },
    logo: MediaAssetSchema,
    favicon: MediaAssetSchema,
    addresses: { type: [AddressSchema], default: [] },
    phones: { type: [PhoneSchema], default: [] },
    emails: [
      {
        address: { type: String, lowercase: true, required: true },
        label: String,
        isPrimary: { type: Boolean, default: false },
        showOnSite: { type: Boolean, default: true },
      },
    ],
    whatsapp: { number: String, defaultMessage: { type: String, default: "Hello Beacon Trade, I would like a quote." } },
    hours: [
      {
        day: { type: Number, min: 0, max: 6, required: true },
        open: String,
        close: String,
        isClosed: { type: Boolean, default: false },
        note: String,
      },
    ],
    social: { facebook: String, instagram: String, linkedin: String, youtube: String, googleBusiness: String },
    ownerMessage: { name: String, role: String, message: String, photo: MediaAssetSchema },
    about: { story: String, serviceAreas: { type: [String], default: [] } },
    certificates: [
      {
        title: { type: String, required: true },
        issuer: String,
        file: FileAssetSchema,
        image: MediaAssetSchema,
        brand: { type: Schema.Types.ObjectId, ref: "Brand" },
        verified: { type: Boolean, default: false },
      },
    ],
    repairProcess: [{ title: { type: String, required: true }, description: String }],
    defaultPricingMode: { type: String, enum: PRICING_MODES as unknown as string[], default: "quote_only" },
    leadAlertEmails: { type: [String], default: [] },
    seo: { metaTitle: String, metaDescription: String, ogImage: String, noIndex: Boolean, titleSuffix: String },

    /* Merged Sub-collections */
    faqs: { type: [FaqItemSchema], default: [] },
    banners: { type: [BannerItemSchema], default: [] },
    repairServices: { type: [RepairServiceItemSchema], default: [] },
    downloads: { type: [DownloadItemSchema], default: [] },

    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

export const SiteSettings = defineModel<ISiteSettings, Model<ISiteSettings>>("SiteSettings", SiteSettingsSchema);

/** Always returns the single settings document, creating it on first use. */
export async function getSiteSettings() {
  return SiteSettings.findOneAndUpdate({ key: "main" }, { $setOnInsert: { key: "main" } }, { new: true, upsert: true });
}
