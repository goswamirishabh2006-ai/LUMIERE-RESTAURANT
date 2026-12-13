import { Table } from "../models/Table.js";
import { Reservation } from "../models/Reservation.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { slugify } from "../utils/slug.js";

export const getPublicTables = asyncHandler(async (_req, res) => {
  const tables = await Table.find({ isActive: true }).sort({ capacity: 1, tableCode: 1 });
  sendSuccess(res, "Tables", { tables });
});

export const adminListTables = asyncHandler(async (_req, res) => {
  const tables = await Table.find().sort({ capacity: 1, tableCode: 1 });
  sendSuccess(res, "Tables", { tables });
});

export const createTable = asyncHandler(async (req, res) => {
  const tableCode = String(req.body.tableCode || "").trim().toUpperCase();
  if (!/^[A-Z0-9_-]{1,20}$/.test(tableCode)) {
    throw new AppError("Table code must be 1 to 20 alphanumeric characters", 400);
  }
  const existing = await Table.findOne({ tableCode });
  if (existing) throw new AppError("A table with this code already exists", 409);

  const name = String(req.body.name || "").trim();
  const capacity = Number(req.body.capacity);
  const price = Number(req.body.price);
  const tableTypeId = req.body.tableTypeId
    ? slugify(req.body.tableTypeId).replace(/-/g, "_")
    : `table_${tableCode.toLowerCase()}`;

  const table = await Table.create({
    tableCode,
    name,
    tableTypeId,
    capacity,
    price,
    zone: String(req.body.zone || "Main Dining").trim(),
    description: String(req.body.description || "").trim(),
    isActive: req.body.isActive !== undefined ? Boolean(req.body.isActive) : true,
  });
  sendSuccess(res, "Table created", { table }, 201);
});

export const updateTable = asyncHandler(async (req, res) => {
  const table = await Table.findById(req.params.id);
  if (!table) throw new AppError("Table not found", 404);

  if (req.body.tableCode !== undefined) {
    const code = String(req.body.tableCode).trim().toUpperCase();
    const dup = await Table.findOne({ tableCode: code, _id: { $ne: table._id } });
    if (dup) throw new AppError("Another table already uses this code", 409);
    table.tableCode = code;
  }
  if (req.body.name !== undefined) table.name = String(req.body.name).trim();
  if (req.body.tableTypeId !== undefined) table.tableTypeId = String(req.body.tableTypeId).trim().toLowerCase();
  if (req.body.capacity !== undefined) table.capacity = Number(req.body.capacity);
  if (req.body.price !== undefined) table.price = Number(req.body.price);
  if (req.body.zone !== undefined) table.zone = String(req.body.zone).trim();
  if (req.body.description !== undefined) table.description = String(req.body.description).trim();
  if (req.body.isActive !== undefined) table.isActive = Boolean(req.body.isActive);

  await table.save();
  sendSuccess(res, "Table updated", { table });
});

export const deleteTable = asyncHandler(async (req, res) => {
  const table = await Table.findById(req.params.id);
  if (!table) throw new AppError("Table not found", 404);

  const activeBookings = await Reservation.countDocuments({
    table: table._id,
    status: { $in: ["Pending", "Confirmed"] },
  });
  if (activeBookings > 0) {
    throw new AppError("Cannot delete a table with active reservations. Deactivate it instead.", 409);
  }
  await table.deleteOne();
  sendSuccess(res, "Table deleted");
});
