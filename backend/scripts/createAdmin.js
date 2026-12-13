import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { Admin } from "../models/Admin.js";
import { hashPassword } from "../utils/password.js";

dotenv.config();

const name = process.env.ADMIN_NAME?.trim();
const email = process.env.ADMIN_EMAIL?.trim().toLowerCase();
const password = process.env.ADMIN_PASSWORD || "";

if (!name || !email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
  console.error("Set ADMIN_NAME and a valid ADMIN_EMAIL in the environment.");
  process.exit(1);
}
if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
  console.error("ADMIN_PASSWORD must be 8 or more characters and include a letter and a number.");
  process.exit(1);
}
if (process.env.NODE_ENV === "production" && password === "change_this_secure_password") {
  console.error("Replace the example ADMIN_PASSWORD before creating a production admin.");
  process.exit(1);
}

await connectDB();

const existing = await Admin.findOne({ email });
if (existing) {
  console.log("An admin with this email already exists. The password was left unchanged.");
  await mongoose.disconnect();
  process.exit(0);
}

await Admin.create({
  name,
  email,
  passwordHash: await hashPassword(password),
  role: "admin",
});

console.log("Admin account created. There is no public admin registration route.");
await mongoose.disconnect();
