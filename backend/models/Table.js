import mongoose from "mongoose";

const tableSchema = new mongoose.Schema(
  {
    tableCode: { type: String, required: true, unique: true, uppercase: true, trim: true, maxlength: 20 },
    name: { type: String, required: true, trim: true, minlength: 2, maxlength: 80 },
    tableTypeId: { type: String, required: true, lowercase: true, trim: true, maxlength: 40, index: true },
    capacity: { type: Number, required: true, min: 1, max: 12 },
    price: { type: Number, required: true, min: 1, max: 1000000 },
    zone: { type: String, trim: true, maxlength: 60, default: "Main Dining" },
    description: { type: String, trim: true, maxlength: 300, default: "" },
    isActive: { type: Boolean, default: true, index: true },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

tableSchema.index({ isActive: 1, capacity: 1 });

export const Table = mongoose.model("Table", tableSchema);
