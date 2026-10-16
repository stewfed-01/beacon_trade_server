"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Lead = void 0;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const LeadSchema = new mongoose_1.Schema({
    source: { type: String, enum: enums_1.LEAD_SOURCES, required: true, index: true },
    status: { type: String, enum: enums_1.LEAD_STATUSES, default: "new", index: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    phone: { type: String, required: true, set: common_1.normalizePhone, match: common_1.PHONE_MATCH, index: true },
    email: { type: String, lowercase: true, trim: true },
    company: { type: String, trim: true },
    city: { type: String, trim: true },
    message: { type: String, trim: true, maxlength: 3000 },
    customer: { type: mongoose_1.Schema.Types.ObjectId, ref: "Customer", index: true },
    quote: { type: mongoose_1.Schema.Types.ObjectId, ref: "Quote" },
    repairRequest: { type: mongoose_1.Schema.Types.ObjectId, ref: "RepairRequest" },
    downloadItem: { title: String, kind: String },
    owner: { type: mongoose_1.Schema.Types.ObjectId, ref: "User", index: true },
    notes: { type: [common_1.NoteSchema], default: [] },
    statusHistory: { type: [(0, common_1.statusHistorySchema)(enums_1.LEAD_STATUSES)], default: [] },
    contactedAt: Date,
    nextFollowUpAt: Date,
    lostReason: String,
    attribution: {
        page: String, referrer: String, utmSource: String, utmMedium: String, utmCampaign: String, device: String,
    },
    ipHash: String,
    consentToContact: { type: Boolean, default: true },
}, { timestamps: true });
LeadSchema.pre("save", function () {
    if (this.isNew)
        this.statusHistory.push({ status: this.status, at: new Date() });
    if (!this.isNew && this.isModified("status")) {
        this.statusHistory.push({ status: this.status, at: new Date() });
        if (this.status === "contacted" && !this.contactedAt)
            this.contactedAt = new Date();
    }
});
LeadSchema.index({ status: 1, createdAt: 1 }); // "New leads, oldest first" widget
LeadSchema.index({ owner: 1, status: 1 });
LeadSchema.index({ nextFollowUpAt: 1 });
exports.Lead = (0, common_1.defineModel)("Lead", LeadSchema);
