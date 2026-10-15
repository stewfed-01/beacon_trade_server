import { Model, Schema, Types } from "mongoose";
import { CUSTOMER_TYPES, CustomerType, LEAD_SOURCES, LeadSource } from "./_shared/enums";
import { INote, NoteSchema, PHONE_MATCH, defineModel, normalizePhone } from "./_shared/common";

/** One record per buyer (plan 8.4). History is read through the Lead / Quote / RepairRequest `customer` field. */
export interface ICustomer {
  _id: Types.ObjectId;
  name: string;
  company?: string;
  type: CustomerType;
  /** Matching key: the same person ordering again lands on the same record. */
  phone: string;
  altPhones: string[];
  email?: string;
  city?: string;
  address?: string;
  gstin?: string;
  firstSource?: LeadSource;
  notes: INote[];
  tags: string[];
  /** Counters kept up to date by the API when leads and quotes change. */
  stats: { leads: number; quotes: number; orders: number; lastEnquiryAt?: Date; lastOrderAt?: Date };
  /** Phase 2 (customer login). Leave disabled for launch. */
  account: { enabled: boolean; passwordHash?: string; lastLoginAt?: Date };
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const CustomerSchema = new Schema<ICustomer>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    company: { type: String, trim: true },
    type: { type: String, enum: CUSTOMER_TYPES as unknown as string[], default: "other" },
    phone: { type: String, required: true, unique: true, set: normalizePhone, match: PHONE_MATCH },
    altPhones: { type: [String], default: [], set: (arr: string[]) => arr.map((p) => normalizePhone(p) as string) },
    email: { type: String, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, "Invalid email address"] },
    city: { type: String, trim: true },
    address: { type: String, trim: true },
    gstin: { type: String, uppercase: true, trim: true,
      match: [/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Invalid GSTIN"] },
    firstSource: { type: String, enum: LEAD_SOURCES as unknown as string[] },
    notes: { type: [NoteSchema], default: [] },
    tags: { type: [String], default: [] },
    stats: {
      leads: { type: Number, default: 0 }, quotes: { type: Number, default: 0 }, orders: { type: Number, default: 0 },
      lastEnquiryAt: Date, lastOrderAt: Date,
    },
    account: {
      enabled: { type: Boolean, default: false },
      passwordHash: { type: String, select: false },
      lastLoginAt: Date,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);
CustomerSchema.index({ name: "text", company: "text", city: "text" });
CustomerSchema.index({ "stats.lastEnquiryAt": -1 });

export const Customer = defineModel<ICustomer, Model<ICustomer>>("Customer", CustomerSchema);

/** Find-or-create by phone, so every lead/quote ends up on one customer record. */
export async function upsertCustomerByPhone(
  data: Pick<ICustomer, "name" | "phone"> & Partial<Pick<ICustomer, "company" | "email" | "city" | "firstSource">>,
) {
  const phone = normalizePhone(data.phone) as string;
  const { name, phone: _phone, ...rest } = data;
  return Customer.findOneAndUpdate(
    { phone },
    { $setOnInsert: { name, phone, ...rest }, $set: { "stats.lastEnquiryAt": new Date() } },
    { new: true, upsert: true, runValidators: true },
  );
}
