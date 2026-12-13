import mongoose from "mongoose";

const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "primary" },
    restaurant: { type: mongoose.Schema.Types.Mixed, required: true },
    galleryImages: { type: [mongoose.Schema.Types.Mixed], default: [] },
    testimonials: { type: [mongoose.Schema.Types.Mixed], default: [] },
    categories: { type: [mongoose.Schema.Types.Mixed], default: [] },
    photographyNote: { type: String, default: "" },
  },
  { timestamps: true }
);

export const SiteContent = mongoose.model("SiteContent", siteContentSchema);
