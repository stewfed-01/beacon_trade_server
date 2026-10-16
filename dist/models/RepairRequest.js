"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.RepairRequest = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const Counter_1 = require("./Counter");
const RepairRequestSchema = new mongoose_1.Schema({
    requestNumber: { type: String, unique: true, index: true },
    status: { type: String, enum: enums_1.REPAIR_STATUSES, default: "new", index: true },
    name: { type: String, required: true, trim: true },
    phone: { type: String, required: true, set: common_1.normalizePhone, match: common_1.PHONE_MATCH },
    email: { type: String, lowercase: true, trim: true },
    buildingType: { type: String, enum: enums_1.BUILDING_TYPES, required: true },
    location: { type: String, required: true, trim: true },
    repairType: { type: String, enum: enums_1.REPAIR_TYPES, required: true },
    description: { type: String, trim: true, maxlength: 3000 },
    photos: {
        type: [common_1.MediaAssetSchema], default: [],
        validate: [(v) => v.length <= 8, "Upload at most 8 photos."],
    },
    preferredVisit: { date: Date, slot: { type: String, enum: ["morning", "afternoon", "evening"] }, note: String },
    customer: { type: mongoose_1.Schema.Types.ObjectId, ref: "Customer", index: true },
    lead: { type: mongoose_1.Schema.Types.ObjectId, ref: "Lead" },
    assignedTo: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
    inspection: {
        scheduledAt: Date, doneAt: Date, by: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" },
        findings: String, charged: Boolean, fee: Number,
    },
    estimate: { amount: Number, sentAt: Date, file: common_1.FileAssetSchema, approvedAt: Date },
    work: { startedAt: Date, completedAt: Date, handoverNote: String },
    notes: { type: [common_1.NoteSchema], default: [] },
    statusHistory: { type: [(0, common_1.statusHistorySchema)(enums_1.REPAIR_STATUSES)], default: [] },
}, { timestamps: true });
RepairRequestSchema.pre("validate", async function () {
    if (this.isNew && !this.requestNumber) {
        const year = new Date().getFullYear();
        this.requestNumber = `RR-${year}-${String(await (0, Counter_1.nextSequence)(`repair-${year}`)).padStart(4, "0")}`;
    }
    if (this.isNew)
        this.statusHistory.push({ status: this.status, at: new Date() });
    else if (this.isModified("status"))
        this.statusHistory.push({ status: this.status, at: new Date() });
});
RepairRequestSchema.index({ status: 1, createdAt: -1 });
exports.RepairRequest = (0, common_1.defineModel)("RepairRequest", RepairRequestSchema);
