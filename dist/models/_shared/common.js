"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.BeforeAfterSchema = exports.NoteSchema = exports.SeoSchema = exports.FileAssetSchema = exports.MediaAssetSchema = exports.PHONE_MATCH = exports.PHONE_REGEX = exports.normalizePhone = exports.slugify = void 0;
exports.defineModel = defineModel;
exports.statusHistorySchema = statusHistorySchema;
const mongoose_1 = __importStar(require("mongoose"));
/** Next.js hot reload re-runs files; this avoids "OverwriteModelError". */
function defineModel(name, schema) {
    return (mongoose_1.default.models[name] ?? mongoose_1.default.model(name, schema));
}
const slugify = (text) => text.toLowerCase().trim().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "");
exports.slugify = slugify;
/** Keeps the last 10 digits, so +91 97680 24800 and 09768024800 match. */
const normalizePhone = (v) => {
    if (!v)
        return v;
    const d = v.replace(/\D/g, "");
    return d.length > 10 ? d.slice(-10) : d;
};
exports.normalizePhone = normalizePhone;
exports.PHONE_REGEX = /^[6-9]\d{9}$/;
exports.PHONE_MATCH = [exports.PHONE_REGEX, "Enter a valid 10-digit mobile number"];
exports.MediaAssetSchema = new mongoose_1.Schema({ url: { type: String, required: true, trim: true }, key: String, alt: { type: String, trim: true },
    width: Number, height: Number, mimeType: String, sizeBytes: Number }, { _id: false });
exports.FileAssetSchema = new mongoose_1.Schema({ url: { type: String, required: true }, key: String, name: { type: String, required: true, trim: true },
    mimeType: String, sizeBytes: Number }, { _id: false });
exports.SeoSchema = new mongoose_1.Schema({ metaTitle: { type: String, trim: true, maxlength: 70 }, metaDescription: { type: String, trim: true, maxlength: 170 },
    ogImage: String, noIndex: { type: Boolean, default: false } }, { _id: false });
exports.NoteSchema = new mongoose_1.Schema({ text: { type: String, required: true, trim: true, maxlength: 2000 },
    by: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" }, byName: String, at: { type: Date, default: Date.now } }, { _id: true });
function statusHistorySchema(values) {
    return new mongoose_1.Schema({ status: { type: String, enum: values, required: true }, at: { type: Date, default: Date.now },
        by: { type: mongoose_1.Schema.Types.ObjectId, ref: "User" }, byName: String, note: { type: String, trim: true } }, { _id: false });
}
exports.BeforeAfterSchema = new mongoose_1.Schema({ before: { type: exports.MediaAssetSchema, required: true }, after: { type: exports.MediaAssetSchema, required: true },
    caption: String, location: String }, { _id: false });
