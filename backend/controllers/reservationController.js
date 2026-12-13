import crypto from "crypto";
import { Reservation, createReservationReference } from "../models/Reservation.js";
import { Table } from "../models/Table.js";
import { Settings } from "../models/Settings.js";
import { asyncHandler } from "../utils/asyncHandler.js";
import { AppError } from "../utils/AppError.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPage } from "../utils/pagination.js";
import { MAX_GUESTS, SERVICE_CLOSE_MINUTES, SERVICE_OPEN_MINUTES } from "../utils/constants.js";
import { kolkataParts, minutesFromTime, parseISODate } from "../utils/time.js";
import { rupeesToPaise } from "../utils/money.js";
import { phoneDigits } from "../utils/phone.js";
import { isStripeTestKeyConfigured } from "../config/stripe.js";
import { reservationTableOptions as defaultReservationTableOptions } from "../config/reservationTableOptions.js";

const ACTIVE_RESERVATION_STATUSES = ["Pending", "Confirmed"];
const RELEASED_PAYMENT_STATUSES = ["Cancelled", "Failed", "Expired", "Refunded"];

function activeSlotFilter(reservationDate, reservationTime) {
  return {
    reservationDate,
    reservationTime,
    status: { $in: ACTIVE_RESERVATION_STATUSES },
    paymentStatus: { $nin: RELEASED_PAYMENT_STATUSES },
  };
}

function reservationInput(body) {
  return {
    customerName: body.customerName || body.name,
    reservationDate: body.reservationDate || body.date,
    reservationTime: body.reservationTime || body.time,
    numberOfGuests: body.numberOfGuests ?? body.guests,
    specialRequests: body.specialRequests ?? body.notes ?? "",
  };
}

function assertReservation(input) {
  const customerName = String(input.customerName || "").trim();
  if (customerName.length < 2 || customerName.length > 80) {
    throw new AppError("Enter the name for the booking", 400);
  }
  const dateText = String(input.reservationDate || "");
  const reservationDate = parseISODate(dateText);
  if (!reservationDate) throw new AppError("Choose a valid reservation date", 400);

  const now = kolkataParts();
  if (dateText < now.date) throw new AppError("Choose today or a future date", 400);

  const reservationTime = String(input.reservationTime || "");
  const minutes = minutesFromTime(reservationTime);
  if (
    minutes === null ||
    minutes < SERVICE_OPEN_MINUTES ||
    minutes > SERVICE_CLOSE_MINUTES ||
    minutes % 30 !== 0
  ) {
    throw new AppError("Choose a service time between 11:00 and 22:00 in 30-minute steps", 400);
  }
  if (dateText === now.date && minutes <= now.hours * 60 + now.minutes) {
    throw new AppError("Choose a later time today, or another date", 400);
  }

  const numberOfGuests = Number(input.numberOfGuests);
  if (!Number.isInteger(numberOfGuests) || numberOfGuests < 1 || numberOfGuests > MAX_GUESTS) {
    throw new AppError("Guest count must be from 1 to 12", 400);
  }

  return {
    customerName,
    reservationDate,
    reservationTime,
    numberOfGuests,
    specialRequests: String(input.specialRequests || "").trim(),
  };
}

async function saveReservation(body, paymentFields = {}) {
  const data = assertReservation(reservationInput(body));
  let reservation;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    try {
      reservation = await Reservation.create({
        ...data,
        email: String(body.email).trim().toLowerCase(),
        phone: String(body.phone).trim(),
        referenceId: createReservationReference(),
        status: "Pending",
        ...paymentFields,
      });
      break;
    } catch (error) {
      if (error?.code !== 11000 || attempt === 4) throw error;
    }
  }
  return reservation;
}

function envReservationTableOptions() {
  const rawOptions = process.env.RESERVATION_TABLE_OPTIONS;
  if (!rawOptions) return null;

  let parsed;
  try {
    parsed = JSON.parse(rawOptions);
  } catch {
    throw new AppError("RESERVATION_TABLE_OPTIONS must contain valid JSON", 500);
  }
  if (!Array.isArray(parsed)) {
    throw new AppError("RESERVATION_TABLE_OPTIONS must be a JSON array", 500);
  }

  const ids = new Set();
  return parsed.map((option) => {
    const id = String(option?.id || "");
    const name = String(option?.name || "").trim();
    const capacity = Number(option?.capacity);
    const priceText = String(option?.price ?? "");
    const price = Number(priceText);
    if (
      !/^[a-z0-9][a-z0-9_-]{1,39}$/.test(id) ||
      !name ||
      name.length > 80 ||
      !Number.isInteger(capacity) ||
      capacity < 1 ||
      capacity > MAX_GUESTS ||
      !/^\d+(\.\d{1,2})?$/.test(priceText) ||
      price <= 0 ||
      price > 1000000 ||
      !Number.isSafeInteger(rupeesToPaise(price)) ||
      ids.has(id)
    ) {
      throw new AppError("Each reservation table option needs a unique id, name, capacity, and positive price", 500);
    }
    ids.add(id);
    return { id, name, capacity, price };
  });
}

async function loadTableCatalog() {
  const envOptions = envReservationTableOptions();
  if (envOptions) {
    return { source: "env", tables: [], options: envOptions };
  }
  const dbTables = await Table.find({ isActive: true }).sort({ capacity: 1, tableCode: 1 }).lean();
  if (dbTables.length > 0) {
    const options = dbTables.map((table) => ({
      id: table.tableTypeId,
      tableId: String(table._id),
      tableCode: table.tableCode,
      name: table.name,
      capacity: table.capacity,
      price: table.price,
      zone: table.zone,
      description: table.description,
    }));
    return { source: "db", tables: dbTables, options };
  }
  return {
    source: "default",
    tables: [],
    options: defaultReservationTableOptions.map((option) => ({ ...option })),
  };
}

function hashPaymentToken(token) {
  return crypto.createHash("sha256").update(token).digest("hex");
}

function publicReservation(reservation) {
  const result = reservation.toObject({ versionKey: false });
  delete result.paymentTokenHash;
  return result;
}

export const getReservationTableOptions = asyncHandler(async (_req, res) => {
  const { options } = await loadTableCatalog();
  sendSuccess(res, "Reservation table options", {
    tableOptions: options,
    paymentMode: "stripe",
    paymentsConfigured: isStripeTestKeyConfigured(),
  });
});

export const checkTableAvailability = asyncHandler(async (req, res) => {
  const dateText = String(req.query.date || "");
  const reservationDate = parseISODate(dateText);
  if (!reservationDate) throw new AppError("Choose a valid reservation date", 400);

  const now = kolkataParts();
  if (dateText < now.date) throw new AppError("Choose today or a future date", 400);

  const reservationTime = String(req.query.time || "");
  const minutes = minutesFromTime(reservationTime);
  if (
    minutes === null ||
    minutes < SERVICE_OPEN_MINUTES ||
    minutes > SERVICE_CLOSE_MINUTES ||
    minutes % 30 !== 0
  ) {
    throw new AppError("Choose a service time between 11:00 and 22:00 in 30-minute steps", 400);
  }
  if (dateText === now.date && minutes <= now.hours * 60 + now.minutes) {
    throw new AppError("Choose a later time today, or another date", 400);
  }

  const guests = Number(req.query.guests || 1);
  if (!Number.isInteger(guests) || guests < 1 || guests > MAX_GUESTS) {
    throw new AppError("Guest count must be from 1 to 12", 400);
  }

  const [catalog, existingBookings] = await Promise.all([
    loadTableCatalog(),
    Reservation.find(activeSlotFilter(reservationDate, reservationTime))
      .select("table tableTypeId")
      .lean(),
  ]);

  const bookedTableIds = new Set(existingBookings.map((b) => String(b.table || "")).filter(Boolean));
  const bookedTypeCounts = new Map();
  existingBookings.forEach((b) => {
    if (!b.table && b.tableTypeId) {
      bookedTypeCounts.set(b.tableTypeId, (bookedTypeCounts.get(b.tableTypeId) || 0) + 1);
    }
  });

  const tables = catalog.options.map((option) => {
    const isBooked = option.tableId
      ? bookedTableIds.has(String(option.tableId))
      : (bookedTypeCounts.get(option.id) || 0) > 0;
    const fitsGuests = option.capacity >= guests;
    return {
      ...option,
      booked: isBooked,
      fitsGuests,
      available: !isBooked && fitsGuests,
    };
  });

  sendSuccess(res, "Table availability", {
    date: dateText,
    time: reservationTime,
    guests,
    tables,
    availableCount: tables.filter((t) => t.available).length,
  });
});

export const createReservationCheckout = asyncHandler(async (req, res) => {
  if (process.env.NODE_ENV !== "test") {
    const settings = await Settings.findOne({ key: "primary" }).lean();
    if (settings && settings.acceptReservations === false) {
      throw new AppError("Online table reservations are currently paused. Please contact the restaurant.", 503);
    }
  }

  const parsed = assertReservation(reservationInput(req.body));
  const email = String(req.body.email || "").trim().toLowerCase();
  const phone = String(req.body.phone || "").trim();
  const guestDigits = phoneDigits(phone);

  // Prevent duplicate reservation by same customer at the exact same date & time
  const slotBookings = await Reservation.find(activeSlotFilter(parsed.reservationDate, parsed.reservationTime)).lean();
  const duplicateCustomer = slotBookings.find(
    (entry) => entry.email === email || (guestDigits && phoneDigits(entry.phone) === guestDigits)
  );
  if (duplicateCustomer) {
    throw new AppError(
      `You already have an active reservation (${duplicateCustomer.referenceId}) for ${req.body.date || parsed.reservationDate.toISOString().slice(0, 10)} at ${parsed.reservationTime}.`,
      409
    );
  }

  const catalog = await loadTableCatalog();
  if (!catalog.options.length) throw new AppError("Reservation table prices have not been configured", 503);

  const bookedTableIds = new Set(slotBookings.map((b) => String(b.table || "")).filter(Boolean));
  let selectedTable = null;
  let tableOption = null;

  if (req.body.tableId && catalog.source === "db") {
    selectedTable = catalog.tables.find((t) => String(t._id) === String(req.body.tableId));
    if (!selectedTable) throw new AppError("Selected table is not available", 404);
    if (parsed.numberOfGuests > selectedTable.capacity) {
      throw new AppError(`This table accommodates up to ${selectedTable.capacity} guests`, 400);
    }
    if (bookedTableIds.has(String(selectedTable._id))) {
      throw new AppError(`${selectedTable.name} is already reserved for this date and time. Please select another table.`, 409);
    }
    tableOption = {
      id: selectedTable.tableTypeId,
      name: selectedTable.name,
      capacity: selectedTable.capacity,
      price: selectedTable.price,
    };
  } else if (catalog.source === "db") {
    const matching = catalog.tables.filter((t) => t.tableTypeId === req.body.tableTypeId);
    if (!matching.length) throw new AppError("Choose an available table type", 400);
    const capable = matching.filter((t) => t.capacity >= parsed.numberOfGuests);
    if (!capable.length) {
      throw new AppError(`This table accommodates up to ${matching[0].capacity} guests`, 400);
    }
    selectedTable = capable.find((t) => !bookedTableIds.has(String(t._id)));
    if (!selectedTable) {
      throw new AppError("All tables of this type are already reserved for the selected date and time.", 409);
    }
    tableOption = {
      id: selectedTable.tableTypeId,
      name: selectedTable.name,
      capacity: selectedTable.capacity,
      price: selectedTable.price,
    };
  } else {
    tableOption = catalog.options.find((option) => option.id === req.body.tableTypeId);
    if (!tableOption) throw new AppError("Choose an available table type", 400);
    if (parsed.numberOfGuests > tableOption.capacity) {
      throw new AppError(`This table accommodates up to ${tableOption.capacity} guests`, 400);
    }
    if (slotBookings.some((b) => b.tableTypeId === tableOption.id)) {
      throw new AppError("This table is already reserved for the selected date and time.", 409);
    }
  }

  const paymentToken = crypto.randomBytes(32).toString("hex");
  const referenceId = createReservationReference();
  const reservation = await saveReservation(req.body, {
    referenceId,
    ...(req.user?.role === "customer" ? { user: req.user._id } : {}),
    ...(selectedTable ? { table: selectedTable._id, tableCode: selectedTable.tableCode } : {}),
    paymentStatus: "Pending",
    paymentMode: "stripe",
    paymentAmount: tableOption.price,
    paymentMethod: "Stripe Checkout",
    tableTypeId: tableOption.id,
    tableTypeName: tableOption.name,
    tableCapacity: tableOption.capacity,
    paymentTokenHash: hashPaymentToken(paymentToken),
  });

  sendSuccess(res, "Booking details saved. Review your booking to proceed with payment.", {
    reservation: publicReservation(reservation),
    paymentToken,
    paymentMode: "stripe",
    paymentsConfigured: isStripeTestKeyConfigured(),
    paymentSummary: {
      restaurantName: "LUMIÈRE",
      currency: "INR",
      currencySymbol: "₹",
      fixedAmount: tableOption.price,
      taxesAndFees: 0,
      finalAmount: tableOption.price,
    },
  }, 201);
});

export const createReservation = createReservationCheckout;

export const getMyReservations = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = {
    $or: [{ user: req.user._id }, { email: req.user.email.toLowerCase() }],
  };
  const [reservations, total] = await Promise.all([
    Reservation.find(filter).sort({ reservationDate: -1, createdAt: -1 }).skip(skip).limit(limit),
    Reservation.countDocuments(filter),
  ]);
  sendSuccess(res, "Your reservations", { reservations, page, limit, total });
});

export const lookupReservation = asyncHandler(async (req, res) => {
  const referenceId = String(req.query.referenceId || "").trim().toUpperCase();
  const email = String(req.query.email || "").trim().toLowerCase();
  if (!referenceId || !email) {
    throw new AppError("Enter both your Booking ID and email address", 400);
  }
  const reservation = await Reservation.findOne({ referenceId, email });
  if (!reservation) throw new AppError("Reservation not found for those details", 404);
  sendSuccess(res, "Reservation found", { reservation });
});

export const cancelReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) throw new AppError("Reservation not found", 404);

  const isAdmin = req.role === "admin";
  const isOwner =
    req.user &&
    ((reservation.user && String(reservation.user) === String(req.user._id)) ||
      reservation.email === req.user.email.toLowerCase());
  const matchesGuestLookup =
    req.body?.referenceId &&
    req.body?.email &&
    String(req.body.referenceId).trim().toUpperCase() === reservation.referenceId &&
    String(req.body.email).trim().toLowerCase() === reservation.email;

  if (!isAdmin && !isOwner && !matchesGuestLookup) {
    throw new AppError("Reservation not found", 404);
  }

  if (reservation.status === "Cancelled") throw new AppError("Reservation is already cancelled", 409);
  if (reservation.status === "Completed") throw new AppError("Completed reservations cannot be cancelled", 400);
  if (reservation.status === "Rejected") throw new AppError("Rejected reservations cannot be cancelled", 400);

  reservation.status = "Cancelled";
  reservation.statusReason = String(req.body?.reason || (isAdmin ? "Cancelled by restaurant" : "Cancelled by guest")).slice(0, 300);
  if (reservation.paymentStatus === "Pending") {
    reservation.paymentStatus = "Cancelled";
  }
  await reservation.save();

  const message =
    reservation.paymentStatus === "Paid"
      ? "Reservation cancelled. Your table slot has been released; any paid booking deposit can be refunded by the restaurant."
      : "Reservation cancelled and table slot released.";
  sendSuccess(res, message, { reservation });
});

export const getReservations = asyncHandler(async (req, res) => {
  const { page, limit, skip } = getPage(req.query);
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.date) {
    const date = parseISODate(String(req.query.date));
    if (!date) throw new AppError("Invalid date", 400);
    filter.reservationDate = date;
  }
  const [reservations, total] = await Promise.all([
    Reservation.find(filter).sort({ reservationDate: 1, reservationTime: 1 }).skip(skip).limit(limit),
    Reservation.countDocuments(filter),
  ]);
  sendSuccess(res, "Reservations", { reservations, page, limit, total });
});

export const getReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) throw new AppError("Reservation not found", 404);
  sendSuccess(res, "Reservation", { reservation });
});

export const updateReservationStatus = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findById(req.params.id);
  if (!reservation) throw new AppError("Reservation not found", 404);
  if (req.body.status === "Confirmed" && reservation.paymentStatus !== "Paid") {
    throw new AppError("A reservation must have verified Stripe payment before confirmation", 409);
  }
  reservation.status = req.body.status;
  if (req.body.statusReason !== undefined) {
    reservation.statusReason = String(req.body.statusReason).trim().slice(0, 300);
  }
  if (["Cancelled", "Rejected"].includes(req.body.status) && reservation.paymentStatus === "Pending") {
    reservation.paymentStatus = "Cancelled";
  }
  await reservation.save();
  const message =
    reservation.status === "Confirmed"
      ? "Reservation confirmed"
      : `Reservation marked ${reservation.status}`;
  sendSuccess(res, message, { reservation });
});

export const deleteReservation = asyncHandler(async (req, res) => {
  const reservation = await Reservation.findByIdAndDelete(req.params.id);
  if (!reservation) throw new AppError("Reservation not found", 404);
  sendSuccess(res, "Reservation deleted");
});
