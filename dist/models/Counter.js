"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.Counter = void 0;
exports.nextSequence = nextSequence;
const mongoose_1 = require("mongoose");
const common_1 = require("./_shared/common");
const CounterSchema = new mongoose_1.Schema({ _id: { type: String }, seq: { type: Number, default: 0 } });
exports.Counter = (0, common_1.defineModel)("Counter", CounterSchema);
async function nextSequence(key) {
    const doc = await exports.Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { new: true, upsert: true });
    return doc.seq;
}
