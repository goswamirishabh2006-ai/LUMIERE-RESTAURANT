import jwt from "jsonwebtoken";
import { Admin } from "../models/Admin.js";
import { User } from "../models/User.js";
import { AppError } from "../utils/AppError.js";
import { asyncHandler } from "../utils/asyncHandler.js";

async function authenticate(req, token) {
  if (!token) throw new AppError("Authentication required", 401);

  const secret = process.env.JWT_SECRET || "";
  if (secret.length < 32) throw new AppError("Authentication is not configured", 500);

  let decoded;
  try {
    decoded = jwt.verify(token, secret);
  } catch {
    throw new AppError("Invalid or expired token", 401);
  }

  if (decoded.role === "admin") {
    const admin = await Admin.findById(decoded.id);
    if (!admin || admin.tokenVersion !== decoded.tokenVersion) {
      throw new AppError("Invalid or expired token", 401);
    }
    req.user = admin;
    req.role = "admin";
    return;
  }

  const user = await User.findById(decoded.id);
  if (!user || user.role !== "customer" || user.isActive === false || user.tokenVersion !== decoded.tokenVersion) {
    throw new AppError("Invalid or expired token", 401);
  }
  req.user = user;
  req.role = "user";
}

function requestToken(req) {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) return header.slice(7);
  return req.cookies?.lumiere_admin || "";
}

export const protect = asyncHandler(async (req, res, next) => {
  await authenticate(req, requestToken(req));
  next();
});

export const optionalAuth = asyncHandler(async (req, res, next) => {
  const header = req.headers.authorization || "";
  if (header.startsWith("Bearer ")) {
    await authenticate(req, header.slice(7));
    next();
    return;
  }

  const cookieToken = req.cookies?.lumiere_admin;
  if (!cookieToken) return next();
  try {
    await authenticate(req, cookieToken);
  } catch (error) {
    if (error.statusCode === 401) return next();
    throw error;
  }
  next();
});
