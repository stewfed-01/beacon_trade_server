import { Model, Schema } from "mongoose";
import { defineModel } from "./_shared/common";

export interface ICounter {
  _id: string;
  seq: number;
}

const CounterSchema = new Schema<ICounter>({
  _id: { type: String, required: true },
  seq: { type: Number, default: 0 },
});

export const Counter = defineModel<ICounter, Model<ICounter>>("Counter", CounterSchema);

export async function nextSequence(name: string): Promise<number> {
  const counter = await Counter.findByIdAndUpdate(
    name,
    { $inc: { seq: 1 } },
    { returnDocument: "after", upsert: true },
  );
  return counter ? counter.seq : 1;
}

export async function setSequence(name: string, seq: number): Promise<number> {
  const safeSeq = Math.max(0, Math.floor(Number(seq) || 0));
  const counter = await Counter.findByIdAndUpdate(
    name,
    { seq: safeSeq },
    { returnDocument: "after", upsert: true },
  );
  return counter ? counter.seq : safeSeq;
}

export async function getSequence(name: string): Promise<number> {
  const counter = await Counter.findById(name);
  return counter ? counter.seq : 0;
}

