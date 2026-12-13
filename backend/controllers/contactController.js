import { ContactMessage } from "../models/ContactMessage.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPage } from "../utils/pagination.js";
import { prepareContactEmail } from "../utils/notifications.js";

export const createContactMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.create({
    name: req.body.name.trim(),
    email: req.body.email.toLowerCase(),
    subject: req.body.subject.trim(),
    message: req.body.message.trim(),
    status: "New",
  });
  prepareContactEmail(message);
  sendSuccess(res, "Message received", { message }, 201);
});

export const getContactMessages = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  const [messages, total] = await Promise.all([
    ContactMessage.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    ContactMessage.countDocuments(filter),
  ]);
  sendSuccess(res, "Contact messages", { messages, page, limit, total });
});

export const updateContactStatus = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findByIdAndUpdate(
    req.params.id,
    { status: req.body.status },
    { new: true, runValidators: true }
  );
  if (!message) throw new AppError("Message not found", 404);
  sendSuccess(res, "Message status updated", { message });
});

export const deleteContactMessage = asyncHandler(async (req, res) => {
  const message = await ContactMessage.findByIdAndDelete(req.params.id);
  if (!message) throw new AppError("Message not found", 404);
  sendSuccess(res, "Message deleted");
});
