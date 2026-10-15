import { Model, Schema, Types } from "mongoose";
import {
  BUILDING_TYPES, BuildingType, REPAIR_STATUSES, REPAIR_TYPES, RepairStatus, RepairType,
} from "./_shared/enums";
import {
  FileAssetSchema, IFileAsset, IMediaAsset, INote, IStatusChange, MediaAssetSchema, NoteSchema, PHONE_MATCH,
  defineModel, normalizePhone, statusHistorySchema,
} from "./_shared/common";
import { nextSequence } from "./Counter";

/** Inspection request form (plan 5.6): enquiry → inspection → estimate → work → handover. */
export interface IRepairRequest {
  _id: Types.ObjectId;
  /** RR-2026-0001 */
  requestNumber: string;
  status: RepairStatus;
  name: string;
  phone: string;
  email?: string;
  buildingType: BuildingType;
  location: string;
  repairType: RepairType;
  description?: string;
  photos: IMediaAsset[];
  preferredVisit?: { date?: Date; slot?: "morning" | "afternoon" | "evening"; note?: string };
  customer?: Types.ObjectId;
  lead?: Types.ObjectId;
  assignedTo?: Types.ObjectId;
  inspection: { scheduledAt?: Date; doneAt?: Date; by?: Types.ObjectId; findings?: string; charged?: boolean; fee?: number };
  estimate: { amount?: number; sentAt?: Date; file?: IFileAsset; approvedAt?: Date };
  work: { startedAt?: Date; completedAt?: Date; handoverNote?: string };
  notes: INote[];
  statusHistory: IStatusChange<RepairStatus>[];
  createdAt: Date;
  updatedAt: Date;
}

const RepairRequestSchema = new Schema<IRepairRequest>(
  {
    requestNumber: { type: String, unique: true, index: true },
    status: { type: String, enum: REPAIR_STATUSES as unknown as string[], default: "new", index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, set: normalizePhone, match: PHONE_MATCH },
    email: { type: String, lowercase: true, trim: true },
    buildingType: { type: String, enum: BUILDING_TYPES as unknown as string[], required: true },
    location: { type: String, required: true, trim: true },
    repairType: { type: String, enum: REPAIR_TYPES as unknown as string[], required: true },
    description: { type: String, trim: true, maxlength: 3000 },
    photos: {
      type: [MediaAssetSchema], default: [],
      validate: [(v: unknown[]) => v.length <= 8, "Upload at most 8 photos."],
    },
    preferredVisit: { date: Date, slot: { type: String, enum: ["morning", "afternoon", "evening"] }, note: String },
    customer: { type: Schema.Types.ObjectId, ref: "Customer", index: true },
    lead: { type: Schema.Types.ObjectId, ref: "Lead" },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
    inspection: {
      scheduledAt: Date, doneAt: Date, by: { type: Schema.Types.ObjectId, ref: "User" },
      findings: String, charged: Boolean, fee: Number,
    },
    estimate: { amount: Number, sentAt: Date, file: FileAssetSchema, approvedAt: Date },
    work: { startedAt: Date, completedAt: Date, handoverNote: String },
    notes: { type: [NoteSchema], default: [] },
    statusHistory: { type: [statusHistorySchema(REPAIR_STATUSES)], default: [] },
  },
  { timestamps: true },
);

RepairRequestSchema.pre("validate", async function () {
  if (this.isNew && !this.requestNumber) {
    const year = new Date().getFullYear();
    this.requestNumber = `RR-${year}-${String(await nextSequence(`repair-${year}`)).padStart(4, "0")}`;
  }
  if (this.isNew) this.statusHistory.push({ status: this.status, at: new Date() });
  else if (this.isModified("status")) this.statusHistory.push({ status: this.status, at: new Date() });
});
RepairRequestSchema.index({ status: 1, createdAt: -1 });

export const RepairRequest = defineModel<IRepairRequest, Model<IRepairRequest>>("RepairRequest", RepairRequestSchema);
