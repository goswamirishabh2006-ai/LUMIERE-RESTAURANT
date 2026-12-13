import mongoose from "mongoose";

const offerSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 120 },
    subtitle: { type: String, trim: true, maxlength: 200, default: "" },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 800 },
    code: { type: String, trim: true, uppercase: true, maxlength: 30, unique: true, sparse: true },
    discountType: { type: String, enum: ["percent", "flat", "experience"], default: "percent" },
    discountValue: { type: Number, min: 0, max: 100000, default: 0 },
    minOrderAmount: { type: Number, min: 0, max: 100000, default: 0 },
    maxDiscount: { type: Number, min: 0, max: 100000, default: 0 },
    badge: { type: String, trim: true, maxlength: 50, default: "" },
    validUntil: { type: Date },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

export const Offer = mongoose.model("Offer", offerSchema);
