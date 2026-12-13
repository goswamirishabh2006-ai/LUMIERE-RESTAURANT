import { Admin } from "../models/Admin.js";
import { User } from "../models/User.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { comparePassword, hashPassword } from "../utils/password.js";
import { generateToken } from "../utils/generateToken.js";

const isProduction = process.env.NODE_ENV === "production";
const adminCookieOptions = {
  httpOnly: true,
  secure: isProduction,
  sameSite: isProduction ? "none" : "strict",
  path: "/",
};

function authPayload(account, token) {
  return { token, account };
}

export const register = asyncHandler(async (req, res) => {
  const existing = await User.findOne({ email: req.body.email.toLowerCase() });
  if (existing) throw new AppError("An account with this email already exists", 409);

  const user = await User.create({
    name: req.body.name.trim(),
    email: req.body.email.toLowerCase(),
    phone: req.body.phone.trim(),
    passwordHash: await hashPassword(req.body.password),
    role: "customer",
  });
  sendSuccess(res, "Account created", authPayload(user, generateToken(user)), 201);
});

export const login = asyncHandler(async (req, res) => {
  const user = await User.findOne({ email: req.body.email.toLowerCase() }).select("+passwordHash");
  if (!user || !(await comparePassword(req.body.password, user.passwordHash))) {
    throw new AppError("Invalid email or password", 401);
  }
  if (user.isActive === false) {
    throw new AppError("This account has been suspended. Please contact the restaurant.", 403);
  }
  sendSuccess(res, "Logged in", authPayload(user, generateToken(user)));
});

export const adminLogin = asyncHandler(async (req, res) => {
  const admin = await Admin.findOne({ email: req.body.email.toLowerCase() }).select("+passwordHash");
  if (!admin || !(await comparePassword(req.body.password, admin.passwordHash))) {
    throw new AppError("Invalid email or password", 401);
  }
  const token = generateToken(admin);
  res.cookie("lumiere_admin", token, adminCookieOptions);
  sendSuccess(res, "Admin logged in", authPayload(admin, token));
});

export const logout = asyncHandler(async (req, res) => {
  req.user.tokenVersion += 1;
  await req.user.save();
  if (req.role === "admin") res.clearCookie("lumiere_admin", adminCookieOptions);
  sendSuccess(res, "Logged out");
});

export const getProfile = asyncHandler(async (req, res) => {
  sendSuccess(res, "Profile", { account: req.user });
});

export const updateProfile = asyncHandler(async (req, res) => {
  if (req.role !== "user") throw new AppError("Admin profiles are managed with the admin script", 403);
  const updates = {};
  if (req.body.name) updates.name = req.body.name.trim();
  if (req.body.phone) updates.phone = req.body.phone.trim();
  if (req.body.email) {
    const email = req.body.email.toLowerCase();
    const existing = await User.findOne({ email, _id: { $ne: req.user._id } });
    if (existing) throw new AppError("An account with this email already exists", 409);
    updates.email = email;
  }
  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true, runValidators: true });
  sendSuccess(res, "Profile updated", { account: user });
});

export const changePassword = asyncHandler(async (req, res) => {
  const Model = req.role === "admin" ? Admin : User;
  const account = await Model.findById(req.user._id).select("+passwordHash");
  if (!account || !(await comparePassword(req.body.currentPassword, account.passwordHash))) {
    throw new AppError("Current password is incorrect", 400);
  }
  account.passwordHash = await hashPassword(req.body.newPassword);
  account.tokenVersion += 1;
  await account.save();
  sendSuccess(res, "Password changed", { token: generateToken(account), account });
});

