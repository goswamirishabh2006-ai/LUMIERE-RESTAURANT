import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { seedSiteContent } from "../services/siteContentSeed.js";

dotenv.config();

try {
  await connectDB();
  const result = await seedSiteContent();
  console.log(
    `Site content ${result.contentInserted ? "seeded" : "already exists"}; inserted ${result.menuInserted} missing menu items.`
  );
} finally {
  await mongoose.disconnect();
}
