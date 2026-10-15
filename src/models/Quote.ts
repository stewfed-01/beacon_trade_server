import { HydratedDocument, Model, Schema, Types } from "mongoose";
import {
  PAYMENT_STATUSES, PaymentStatus, QUOTE_CHANNELS, QUOTE_STATUSES, QuoteChannel, QuoteStatus, UNITS, Unit,
} from "./_shared/enums";
import {
  FileAssetSchema, IFileAsset, INote, IStatusChange, NoteSchema, PHONE_MATCH, defineModel, normalizePhone,
  statusHistorySchema,
} from "./_shared/common";
import { nextSequence } from "./Counter";

/** A line of the Quote List. Name, code and brand are copied in so old quotes never change if the catalogue does. */
export interface IQuoteItem {
  product?: Types.ObjectId;
  name: string;
  code?: string;
  brandName?: string;
  quantity: number;
  unit: Unit;
  size?: string;
  colour?: string;
  note?: string;
  /** Filled by staff when they price the quote. */
  unitPrice?: number;
  discountPercent?: number;
  lineTotal?: number;
}

/** A quote request that becomes an order once confirmed (Diagram 7). */
export interface IQuote {
  _id: Types.ObjectId;
  /** BT-2026-0001: generated automatically. */
  quoteNumber: string;
  channel: QuoteChannel;
  status: QuoteStatus;
  lead?: Types.ObjectId;
  customer?: Types.ObjectId;
  /** Contact details as typed in the form. */
  contact: { name: string; company?: string; phone: string; email?: string; city: string };
  items: IQuoteItem[];
  /** Requirement list, drawing or photo uploaded by the buyer (PDF, Excel or image). */
  files: IFileAsset[];
  notes?: string;
  internalNotes: INote[];
  pricing: {
    subtotal?: number; discount?: number; gstPercent: number; gstAmount?: number;
    deliveryCharge?: number; total?: number; validUntil?: Date; quotedAt?: Date; quotePdf?: IFileAsset;
  };
  delivery: { address?: string; expectedDate?: Date; deliveredAt?: Date; challanNo?: string; invoiceNo?: string };
  payment: { terms?: string; status: PaymentStatus; amountPaid?: number };
  assignedTo?: Types.ObjectId;
  statusHistory: IStatusChange<QuoteStatus>[];
  cancelReason?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IQuoteMethods {
  /** Moves the status and records date + user (plan 8.3). Call .save() afterwards. */
  changeStatus(status: QuoteStatus, by?: Types.ObjectId, byName?: string, note?: string): void;
  /** Recalculates line totals, GST and the grand total from unit prices. */
  recalculateTotals(): void;
  /** The same item list written as a WhatsApp message. */
  toWhatsAppText(): string;
}
export type QuoteModel = Model<IQuote, {}, IQuoteMethods>;
export type QuoteDoc = HydratedDocument<IQuote, IQuoteMethods>;

const QuoteItemSchema = new Schema<IQuoteItem>(
  {
    product: { type: Schema.Types.ObjectId, ref: "Product" },
    name: { type: String, required: true, trim: true },
    code: String, brandName: String,
    quantity: { type: Number, required: true, min: 1 },
    unit: { type: String, enum: UNITS as unknown as string[], default: "pcs" },
    size: String, colour: String, note: String,
    unitPrice: { type: Number, min: 0 },
    discountPercent: { type: Number, min: 0, max: 100 },
    lineTotal: { type: Number, min: 0 },
  },
  { _id: true },
);

const QuoteSchema = new Schema<IQuote, QuoteModel, IQuoteMethods>(
  {
    quoteNumber: { type: String, unique: true, index: true },
    channel: { type: String, enum: QUOTE_CHANNELS as unknown as string[], default: "website_form" },
    status: { type: String, enum: QUOTE_STATUSES as unknown as string[], default: "received", index: true },
    lead: { type: Schema.Types.ObjectId, ref: "Lead" },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", index: true },
    contact: {
      name: { type: String, required: true, trim: true },
      company: { type: String, trim: true },
      phone: { type: String, required: true, set: normalizePhone, match: PHONE_MATCH },
      email: { type: String, lowercase: true, trim: true },
      city: { type: String, required: true, trim: true },
    },
    items: {
      type: [QuoteItemSchema], default: [],
      validate: [(v: unknown[]) => v.length > 0, "A quote needs at least one item."],
    },
    files: {
      type: [FileAssetSchema], default: [],
      validate: [(v: unknown[]) => v.length <= 5, "Upload at most 5 files."],
    },
    notes: { type: String, trim: true, maxlength: 3000 },
    internalNotes: { type: [NoteSchema], default: [] },
    pricing: {
      subtotal: Number, discount: { type: Number, default: 0 }, gstPercent: { type: Number, default: 18 },
      gstAmount: Number, deliveryCharge: { type: Number, default: 0 }, total: Number,
      validUntil: Date, quotedAt: Date, quotePdf: FileAssetSchema,
    },
    delivery: { address: String, expectedDate: Date, deliveredAt: Date, challanNo: String, invoiceNo: String },
    payment: {
      terms: String,
      status: { type: String, enum: PAYMENT_STATUSES as unknown as string[], default: "unpaid" },
      amountPaid: { type: Number, default: 0 },
    },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User", index: true },
    statusHistory: { type: [statusHistorySchema(QUOTE_STATUSES)], default: [] },
    cancelReason: String,
  },
  { timestamps: true },
);

QuoteSchema.method("changeStatus", function (this: QuoteDoc, status: QuoteStatus, by?: Types.ObjectId, byName?: string, note?: string) {
  if (this.status === status) return;
  this.status = status;
  this.statusHistory.push({ status, at: new Date(), by, byName, note });
  if (status === "quoted" && !this.pricing.quotedAt) this.pricing.quotedAt = new Date();
  if (status === "delivered") this.delivery.deliveredAt = new Date();
  if (status === "cancelled" && note) this.cancelReason = note;
});

QuoteSchema.method("recalculateTotals", function (this: QuoteDoc) {
  let subtotal = 0;
  for (const it of this.items) {
    if (it.unitPrice == null) continue;
    it.lineTotal = Math.round(it.quantity * it.unitPrice * (1 - (it.discountPercent ?? 0) / 100) * 100) / 100;
    subtotal += it.lineTotal;
  }
  const taxable = Math.max(0, subtotal - (this.pricing.discount ?? 0));
  const gst = Math.round(taxable * (this.pricing.gstPercent / 100) * 100) / 100;
  this.pricing.subtotal = subtotal;
  this.pricing.gstAmount = gst;
  this.pricing.total = Math.round((taxable + gst + (this.pricing.deliveryCharge ?? 0)) * 100) / 100;
});

QuoteSchema.method("toWhatsAppText", function (this: QuoteDoc) {
  const lines = this.items.map((it, i) =>
    `${i + 1}. ${it.name}${it.code ? ` (${it.code})` : ""}${it.size ? `, ${it.size}` : ""}${it.colour ? `, ${it.colour}` : ""}: ${it.quantity} ${it.unit}`);
  return [`Hello Beacon Trade, I need a quote${this.quoteNumber ? ` (${this.quoteNumber})` : ""}:`, ...lines,
    `Name: ${this.contact.name}`, `City: ${this.contact.city}`].join("\n");
});

QuoteSchema.pre("validate", async function () {
  if (this.isNew && !this.quoteNumber) {
    const year = new Date().getFullYear();
    this.quoteNumber = `BT-${year}-${String(await nextSequence(`quote-${year}`)).padStart(4, "0")}`;
  }
  if (this.isNew && this.statusHistory.length === 0) this.statusHistory.push({ status: this.status, at: new Date() });
});

QuoteSchema.index({ status: 1, createdAt: -1 });
QuoteSchema.index({ "contact.phone": 1 });
QuoteSchema.index({ "items.product": 1 }); // "what did this customer buy before"

export const Quote = defineModel<IQuote, QuoteModel>("Quote", QuoteSchema);
