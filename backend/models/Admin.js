import mongoose from "mongoose";
import { ADMIN_ROLES } from "../utils/constants.js";

const adminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ADMIN_ROLES, default: "admin" },
    tokenVersion: { type: Number, default: 0 },
  },
  {
    timestamps: { createdAt: true, updatedAt: true },
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.tokenVersion;
        return ret;
      },
    },
  }
);

export const Admin = mongoose.model("Admin", adminSchema);
