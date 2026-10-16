"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Customer = void 0;
exports.upsertCustomerByPhone = upsertCustomerByPhone;
const mongoose_1 = require("mongoose");
const enums_1 = require("./_shared/enums");
const common_1 = require("./_shared/common");
const CustomerSchema = new mongoose_1.Schema({
    name: { type: String, required: true, trim: true, maxlength: 100 },
    company: { type: String, trim: true },
    type: { type: String, enum: enums_1.CUSTOMER_TYPES, default: "other" },
    phone: { type: String, required: true, unique: true, set: common_1.normalizePhone, match: common_1.PHONE_MATCH },
    altPhones: { type: [String], default: [], set: (arr) => arr.map((p) => (0, common_1.normalizePhone)(p)) },
    email: { type: String, lowercase: true, trim: true, match: [/^\S+@\S+\.\S+$/, "Invalid email address"] },
    city: { type: String, trim: true },
    address: { type: String, trim: true },
    gstin: { type: String, uppercase: true, trim: true,
        match: [/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/, "Invalid GSTIN"] },
    firstSource: { type: String, enum: enums_1.LEAD_SOURCES },
    notes: { type: [common_1.NoteSchema], default: [] },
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
}, { timestamps: true });
CustomerSchema.index({ name: "text", company: "text", city: "text" });
CustomerSchema.index({ "stats.lastEnquiryAt": -1 });
exports.Customer = (0, common_1.defineModel)("Customer", CustomerSchema);
/** Find-or-create by phone, so every lead/quote ends up on one customer record. */
async function upsertCustomerByPhone(data) {
    const phone = (0, common_1.normalizePhone)(data.phone);
    const { name, phone: _phone, ...rest } = data;
    return exports.Customer.findOneAndUpdate({ phone }, { $setOnInsert: { name, phone, ...rest }, $set: { "stats.lastEnquiryAt": new Date() } }, { new: true, upsert: true, runValidators: true });
}
