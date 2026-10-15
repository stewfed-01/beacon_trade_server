import { Model, Schema } from "mongoose";
import { defineModel } from "./_shared/common";

/** Atomic counters, used for quote numbers like BT-2026-0001. */
export interface ICounter { _id: string; seq: number }
const CounterSchema = new Schema<ICounter>({ _id: { type: String }, seq: { type: Number, default: 0 } });
export const Counter = defineModel<ICounter, Model<ICounter>>("Counter", CounterSchema);

export async function nextSequence(key: string): Promise<number> {
  const doc = await Counter.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { new: true, upsert: true });
  return doc.seq;
}
