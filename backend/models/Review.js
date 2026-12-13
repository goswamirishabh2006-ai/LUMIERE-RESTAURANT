import mongoose from "mongoose";

const reviewSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    customerName: { type: String, required: true, trim: true, maxlength: 80 },
    rating: { type: Number, required: true, min: 1, max: 5 },
    review: { type: String, required: true, trim: true, minlength: 10, maxlength: 800 },
    isApproved: { type: Boolean, default: false, index: true },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

reviewSchema.index({ isApproved: 1, createdAt: -1 });

export const Review = mongoose.model("Review", reviewSchema);
