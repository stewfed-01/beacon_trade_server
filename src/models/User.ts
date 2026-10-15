import { Model, Schema, Types } from "mongoose";
import { USER_ROLES, UserRole } from "./_shared/enums";
import { MediaAssetSchema, IMediaAsset, defineModel, normalizePhone } from "./_shared/common";

/** Admin-panel login accounts. Plan section 8.7: Admin and Staff. */
export interface IUser {
  _id: Types.ObjectId;
  name: string;
  email: string;
  phone?: string;
  /** bcrypt/argon2 hash. Hidden by default: use .select("+passwordHash") when logging in. */
  passwordHash: string;
  role: UserRole;
  avatar?: IMediaAsset;
  isActive: boolean;
  mustChangePassword: boolean;
  lastLoginAt?: Date;
  failedLoginCount: number;
  lockedUntil?: Date;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const UserSchema = new Schema<IUser>(
  {
    name: { type: String, required: true, trim: true, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true,
      match: [/^\S+@\S+\.\S+$/, "Invalid email address"] },
    phone: { type: String, set: normalizePhone },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: USER_ROLES as unknown as string[], default: "staff", index: true },
    avatar: MediaAssetSchema,
    isActive: { type: Boolean, default: true },
    mustChangePassword: { type: Boolean, default: true },
    lastLoginAt: Date,
    failedLoginCount: { type: Number, default: 0 },
    lockedUntil: Date,
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true },
);

export const User = defineModel<IUser, Model<IUser>>("User", UserSchema);
