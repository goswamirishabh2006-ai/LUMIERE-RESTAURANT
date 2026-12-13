import mongoose from "mongoose";
import { CONTACT_STATUSES } from "../utils/constants.js";

const contactMessageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    email: { type: String, required: true, lowercase: true, trim: true, maxlength: 120 },
    subject: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    message: { type: String, required: true, trim: true, minlength: 10, maxlength: 800 },
    status: { type: String, enum: CONTACT_STATUSES, default: "New", index: true },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

export const ContactMessage = mongoose.model("ContactMessage", contactMessageSchema);
