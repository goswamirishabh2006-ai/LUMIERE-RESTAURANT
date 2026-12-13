import mongoose from "mongoose";

const newsletterSchema = new mongoose.Schema(
  {
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 120 },
    isActive: { type: Boolean, default: true, index: true },
    subscribedAt: { type: Date, default: Date.now },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

export const Newsletter = mongoose.model("Newsletter", newsletterSchema);
