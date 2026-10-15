import { Model, Schema, Types } from "mongoose";
import { LEAD_SOURCES, LEAD_STATUSES, LeadSource, LeadStatus } from "./_shared/enums";
import {
  INote, IStatusChange, NoteSchema, PHONE_MATCH, defineModel, normalizePhone, statusHistorySchema,
} from "./_shared/common";

/**
 * The lead inbox (plan 8.5 and section 6). The quote form, WhatsApp taps, datasheet downloads,
 * repair requests and the contact form all create a Lead, so nothing sits only on a personal phone.
 */
export interface ILead {
  _id: Types.ObjectId;
  source: LeadSource;
  status: LeadStatus;
  name: string;
  phone: string;
  email?: string;
  company?: string;
  city?: string;
  message?: string;
  customer?: Types.ObjectId;
  /** Linked records created from this lead. */
  quote?: Types.ObjectId;
  repairRequest?: Types.ObjectId;
  downloadItem?: { title?: string; kind?: string };
  /** Staff member responsible. */
  owner?: Types.ObjectId;
  notes: INote[];
  statusHistory: IStatusChange<LeadStatus>[];
  contactedAt?: Date;
  nextFollowUpAt?: Date;
  lostReason?: string;
  /** Where the visitor came from, for the dashboard. */
  attribution: { page?: string; referrer?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string; device?: string };
  /** Spam protection for public forms. */
  ipHash?: string;
  consentToContact: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const LeadSchema = new Schema<ILead>(
  {
    source: { type: String, enum: LEAD_SOURCES as unknown as string[], required: true, index: true },
    status: { type: String, enum: LEAD_STATUSES as unknown as string[], default: "new", index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, set: normalizePhone, match: PHONE_MATCH, index: true },
    email: { type: String, lowercase: true, trim: true },
    company: { type: String, trim: true },
    city: { type: String, trim: true },
    message: { type: String, trim: true, maxlength: 3000 },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", index: true },
    quote: { type: Schema.Types.ObjectId, ref: "Quote" },
    repairRequest: { type: Schema.Types.ObjectId, ref: "RepairRequest" },
    downloadItem: { title: String, kind: String },
    owner: { type: Schema.Types.ObjectId, ref: "User", index: true },
    notes: { type: [NoteSchema], default: [] },
    statusHistory: { type: [statusHistorySchema(LEAD_STATUSES)], default: [] },
    contactedAt: Date,
    nextFollowUpAt: Date,
    lostReason: String,
    attribution: {
      page: String, referrer: String, utmSource: String, utmMedium: String, utmCampaign: String, device: String,
    },
    ipHash: String,
    consentToContact: { type: Boolean, default: true },
  },
  { timestamps: true },
);

LeadSchema.pre("save", function () {
  if (this.isNew) this.statusHistory.push({ status: this.status, at: new Date() });
  if (!this.isNew && this.isModified("status")) {
    this.statusHistory.push({ status: this.status, at: new Date() });
    if (this.status === "contacted" && !this.contactedAt) this.contactedAt = new Date();
  }
});
LeadSchema.index({ status: 1, createdAt: 1 }); // "New leads, oldest first" widget
LeadSchema.index({ owner: 1, status: 1 });
LeadSchema.index({ nextFollowUpAt: 1 });

export const Lead = defineModel<ILead, Model<ILead>>("Lead", LeadSchema);
