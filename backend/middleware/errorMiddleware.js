import { AppError } from "../utils/AppError.js";
import { logger } from "../utils/logger.js";

export function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

export function errorHandler(err, req, res, _next) {
  let status = err.statusCode || 500;
  let message = err.message || "Something went wrong";

  if (err.type === "entity.parse.failed") {
    status = 400;
    message = "Invalid JSON body";
  } else if (err.type === "entity.too.large") {
    status = 413;
    message = "Request body is too large";
  } else if (err.code === "LIMIT_FILE_SIZE") {
    status = 400;
    message = "Image must be 2 MB or smaller";
  } else if (err.name === "CastError") {
    status = 400;
    message = "Invalid id";
  } else if (err.code === 11000) {
    status = 409;
    message = "A record with these details already exists";
  } else if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors)
      .map((item) => item.message)
      .join(", ");
  }

  if (status >= 500) {
    logger.error("Request failed", { method: req.method, path: req.originalUrl, message: err.message });
    if (!err.isOperational) message = "Something went wrong";
  }

  return res.status(status).json({ success: false, message });
}
