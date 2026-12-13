import jwt from "jsonwebtoken";
import { AppError } from "./AppError.js";

export function generateToken(account) {
  const secret = process.env.JWT_SECRET || "";
  if (secret.length < 32) {
    throw new AppError("Authentication is not configured", 500);
  }
  return jwt.sign(
    {
      id: account._id.toString(),
      role: account.role,
      tokenVersion: account.tokenVersion,
    },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || "7d" }
  );
}
