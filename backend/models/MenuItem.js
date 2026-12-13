import mongoose from "mongoose";

const menuItemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 2000 },
    summary: { type: String, trim: true, maxlength: 300, default: "" },
    alt: { type: String, trim: true, maxlength: 300, default: "" },
    notes: { type: [{ type: String, trim: true, maxlength: 60 }], default: [] },
    price: { type: Number, required: true, min: 0 },
    category: { type: String, required: true, lowercase: true, trim: true, index: true },
    image: { type: String, default: "", trim: true },
    imagePublicId: { type: String, default: "", select: false },
    isAvailable: { type: Boolean, default: true, index: true },
    isFeatured: { type: Boolean, default: false, index: true },
    isPopular: { type: Boolean, default: false, index: true },
  },
  {
    timestamps: true,
    toJSON: {
      versionKey: false,
      transform(_doc, ret) {
        delete ret.imagePublicId;
        return ret;
      },
    },
  }
);

menuItemSchema.index({ category: 1, isAvailable: 1 });
menuItemSchema.index({ isFeatured: 1, isAvailable: 1 });
menuItemSchema.index({ isPopular: 1, isAvailable: 1 });

export const MenuItem = mongoose.model("MenuItem", menuItemSchema);
