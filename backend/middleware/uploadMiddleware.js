import multer from "multer";
import { AppError } from "../utils/AppError.js";

const storage = multer.memoryStorage();

function fileFilter(_req, file, callback) {
  const allowed = new Set(["image/jpeg", "image/png", "image/webp"]);
  if (!allowed.has(file.mimetype)) {
    callback(new AppError("Only JPG, PNG, and WEBP images are allowed", 400));
    return;
  }
  callback(null, true);
}

export const uploadMenuImage = multer({
  storage,
  fileFilter,
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
}).single("image");

export function coerceMenuFields(req, _res, next) {
  for (const field of ["isAvailable", "isFeatured", "isPopular"]) {
    if (req.body?.[field] === "true") req.body[field] = true;
    if (req.body?.[field] === "false") req.body[field] = false;
  }
  if (typeof req.body?.price === "string" && req.body.price.trim() !== "") {
    req.body.price = Number(req.body.price);
  }
  next();
}
