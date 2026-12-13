import mongoose from "mongoose";

const settingsSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: "primary" },
    restaurantName: { type: String, trim: true, maxlength: 100, default: "LUMIÈRE" },
    tagline: { type: String, trim: true, maxlength: 100, default: "FINE DINING" },
    phoneDisplay: { type: String, trim: true, maxlength: 40, default: "+91 22 4890 3210" },
    email: { type: String, trim: true, lowercase: true, maxlength: 120, default: "concierge@lumieredining.in" },
    addressLines: { type: [String], default: ["18 Marine Drive Promenade", "Churchgate, Mumbai 400020"] },
    hoursNote: { type: String, trim: true, maxlength: 300, default: "Open daily for lunch and dinner service." },
    openingTime: { type: String, trim: true, default: "11:00" },
    closingTime: { type: String, trim: true, default: "22:00" },
    slotIntervalMinutes: { type: Number, min: 15, max: 120, default: 30 },
    taxPercent: { type: Number, min: 0, max: 30, default: 5 },
    deliveryFee: { type: Number, min: 0, max: 2000, default: 0 },
    freeDeliveryThreshold: { type: Number, min: 0, max: 50000, default: 1000 },
    acceptReservations: { type: Boolean, default: true },
    acceptOnlineOrders: { type: Boolean, default: true },
    currency: { type: String, default: "INR" },
    announcement: { type: String, trim: true, maxlength: 300, default: "" },
  },
  { timestamps: true, toJSON: { versionKey: false } }
);

export const Settings = mongoose.model("Settings", settingsSchema);
