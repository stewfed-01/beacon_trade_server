import { Model, Schema, Types } from "mongoose";
import { CUSTOMER_TYPES, CustomerType, LEAD_SOURCES, LeadSource } from "./_shared/enums";
import { INote, NoteSchema, PHONE_MATCH, defineModel, normalizePhone } from "./_shared/common";

/** One record per buyer. History is read through the Lead / Quote / RepairRequest `customer` field. */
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
    gstin: {
      type: String,
      uppercase: true,
      trim: true,
      match: [/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Invalid GSTIN"],
    },
    firstSource: { type: String, enum: LEAD_SOURCES as unknown as string[] },
    notes: { type: [NoteSchema], default: [] },
    tags: { type: [String], default: [] },
    stats: {
      leads: { type: Number, default: 0 },
      quotes: { type: Number, default: 0 },
      orders: { type: Number, default: 0 },
      lastEnquiryAt: Date,
      lastOrderAt: Date,
    },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

CustomerSchema.index({ name: "text", company: "text", city: "text" });
CustomerSchema.index({ "stats.lastEnquiryAt": -1 });

export const Customer = defineModel<ICustomer, Model<ICustomer>>("Customer", CustomerSchema);

export interface IUpsertCustomerInput {
  name: string;
  phone: string;
  company?: string;
  email?: string;
  city?: string;
  firstSource?: LeadSource;
  interactionType?: "lead" | "quote" | "order";
}

/**
 * Find-or-create by normalized 10-digit Indian phone number.
 * Guarantees zero duplicate customer documents in the database:
 * 1. Normalizes phone to canonical 10 digits (e.g. "+91 98200 12345" -> "9820012345")
 * 2. Uses atomic findOneAndUpdate with upsert: true and phone unique index
 * 3. Enriches existing record with newly supplied details (email, company, city)
 * 4. Increments interaction stats atomically
 */
export async function upsertCustomerByPhone(data: IUpsertCustomerInput) {
  const phone = normalizePhone(data.phone);
  if (!phone) return null;

  const updateDoc: any = {
    $setOnInsert: {
      name: data.name.trim(),
      phone,
      firstSource: data.firstSource,
      isActive: true,
    },
    $set: {
      "stats.lastEnquiryAt": new Date(),
    },
  };

  const fieldsToSet: Record<string, string> = {};
  if (data.company?.trim()) fieldsToSet.company = data.company.trim();
  if (data.email?.trim()) fieldsToSet.email = data.email.trim().toLowerCase();
  if (data.city?.trim()) fieldsToSet.city = data.city.trim();

  if (Object.keys(fieldsToSet).length > 0) {
    Object.assign(updateDoc.$set, fieldsToSet);
  }

  if (data.interactionType === "quote") {
    updateDoc.$inc = { "stats.quotes": 1 };
  } else if (data.interactionType === "lead") {
    updateDoc.$inc = { "stats.leads": 1 };
  } else if (data.interactionType === "order") {
    updateDoc.$inc = { "stats.orders": 1 };
    updateDoc.$set["stats.lastOrderAt"] = new Date();
  }

  return Customer.findOneAndUpdate(
    { phone },
    updateDoc,
    { returnDocument: "after", upsert: true, runValidators: true, setDefaultsOnInsert: true },
  );
}
