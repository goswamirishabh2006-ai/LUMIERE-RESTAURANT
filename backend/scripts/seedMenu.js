import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { MenuItem } from "../models/MenuItem.js";
import { menuItems } from "../data/menu.js";

dotenv.config();

await connectDB();
try {
  const existingCount = await MenuItem.countDocuments();
  if (existingCount > 0) {
    console.log(`Menu already has ${existingCount} items. No records were changed.`);
  } else {
    await MenuItem.insertMany(
      menuItems.map((item) => ({
        ...item,
        isAvailable: true,
        isFeatured: item.badge === "Chef's Special",
        isPopular: item.badge === "Popular",
      }))
    );
    console.log(`Seeded ${menuItems.length} menu items.`);
  }
} finally {
  await mongoose.disconnect();
}
