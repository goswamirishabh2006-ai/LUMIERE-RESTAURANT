import { CalendarCheck, Check, MapPin, Users } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useToast } from "../context/ToastContextValue";
import { useAuth } from "../hooks/useAuth";
import { apiRequest } from "../utils/api";
import { formatPrice, reservationTimes, todayISO } from "../utils/format";
import { validateReservation } from "../utils/validate";
import {
  newPaymentIdempotencyKey,
  savePendingBookingCheckout,
} from "../utils/paymentFlow";
import Field, { fieldClass } from "./Field";

const empty = {
  name: null,
  email: null,
  phone: null,
  date: "",
  time: "",
  guests: "",
  notes: "",
  tableId: "",
  tableTypeId: "",
};

function tableKey(option) {
  return option.tableId || option.id;
}

export default function ReservationForm() {
  const navigate = useNavigate();
  const { push } = useToast();
  const { user, token } = useAuth();
  const [values, setValues] = useState(empty);
  const resolvedValues = {
    ...values,
    name: values.name ?? user?.name ?? "",
    email: values.email ?? user?.email ?? "",
    phone: values.phone ?? user?.phone ?? "",
  };
  const [errors, setErrors] = useState({});
  const [tableOptions, setTableOptions] = useState([]);
  const [availabilityChecked, setAvailabilityChecked] = useState(false);
  const [availabilityLoading, setAvailabilityLoading] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [catalogLoading, setCatalogLoading] = useState(true);
  const [catalogError, setCatalogError] = useState("");
  const [reviewing, setReviewing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [paymentError, setPaymentError] = useState("");
  const today = todayISO();

  const selectedTable =
    tableOptions.find((option) => (values.tableId ? option.tableId === values.tableId : tableKey(option) === values.tableTypeId)) ||
    tableOptions.find((option) => option.id === values.tableTypeId);
  const maxGuests = tableOptions.length ? Math.max(...tableOptions.map((option) => option.capacity)) : 8;

  useEffect(() => {
    let active = true;
    apiRequest("/reservations/table-options")
      .then(({ data }) => {
        if (!active) return;
        const options = data.tableOptions || [];
        setTableOptions(options);
        if (options[0]) {
          setValues((current) => ({
            ...current,
            tableId: current.tableId || options[0].tableId || "",
            tableTypeId: current.tableTypeId || options[0].id || "",
          }));
        }
      })
      .catch((error) => {
        if (active) setCatalogError(error.message);
      })
      .finally(() => {
        if (active) setCatalogLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!values.date || !values.time || !values.guests) return undefined;
    let active = true;
    const params = new URLSearchParams({
      date: values.date,
      time: values.time,
      guests: String(values.guests),
    });
    apiRequest(`/reservations/availability?${params.toString()}`)
      .then(({ data }) => {
        if (!active) return;
        const tables = data.tables || [];
        setTableOptions(tables);
        setAvailabilityChecked(true);
        setAvailabilityError("");
        setValues((current) => {
          const currentMatch = tables.find(
            (t) => (current.tableId ? t.tableId === current.tableId : t.id === current.tableTypeId)
          );
          if (currentMatch && currentMatch.available) return current;
          const firstAvailable = tables.find((t) => t.available);
          if (firstAvailable) {
            return {
              ...current,
              tableId: firstAvailable.tableId || "",
              tableTypeId: firstAvailable.id,
            };
          }
          return { ...current, tableId: "", tableTypeId: "" };
        });
      })
      .catch((err) => {
        if (active) {
          setAvailabilityChecked(false);
          setAvailabilityError(err.message);
        }
      })
      .finally(() => {
        if (active) setAvailabilityLoading(false);
      });
    return () => {
      active = false;
    };
  }, [values.date, values.time, values.guests]);

  function update(event) {
    const { name, value } = event.target;
    setReviewing(false);
    if (name === "date" || name === "time" || name === "guests") {
      const nextDate = name === "date" ? value : values.date;
      const nextTime = name === "time" ? value : values.time;
      const nextGuests = name === "guests" ? value : values.guests;
      if (nextDate && nextTime && nextGuests) {
        setAvailabilityLoading(true);
        setAvailabilityError("");
      } else {
        setAvailabilityLoading(false);
        setAvailabilityChecked(false);
        setAvailabilityError("");
      }
    }
    setValues((current) => {
      const nextValues = { ...current, [name]: value };
      if (name === "guests" && value && tableOptions.length) {
        const guestCount = Number(value);
        const currentTable = tableOptions.find(
          (option) => (current.tableId ? option.tableId === current.tableId : option.id === current.tableTypeId)
        );
        if (!currentTable || currentTable.capacity < guestCount) {
          const matching = tableOptions.find((option) => option.capacity >= guestCount && !option.booked);
          if (matching) {
            nextValues.tableId = matching.tableId || "";
            nextValues.tableTypeId = matching.id;
          }
        }
      }
      return nextValues;
    });
    setErrors((current) => {
      const next = { ...current };
      delete next[name];
      if ((name === "tableTypeId" || name === "guests") && next.guests?.startsWith("This table accommodates")) {
        delete next.guests;
      }
      return next;
    });
    setPaymentError("");
  }

  function selectTable(option) {
    if (option.booked) return;
    setReviewing(false);
    setValues((current) => ({
      ...current,
      tableId: option.tableId || "",
      tableTypeId: option.id,
    }));
    setErrors((current) => {
      const next = { ...current };
      delete next.tableTypeId;
      if (next.guests?.startsWith("This table accommodates")) delete next.guests;
      return next;
    });
    setPaymentError("");
  }

  function validateAndPrepare(event) {
    event.preventDefault();
    const nextErrors = validateReservation(resolvedValues, today);
    if (!resolvedValues.tableTypeId && !resolvedValues.tableId) {
      nextErrors.tableTypeId = "Choose an available table.";
    }
    if (selectedTable && selectedTable.booked) {
      nextErrors.tableTypeId = "This table is already booked for the selected slot. Choose another.";
    }
    if (selectedTable && Number(resolvedValues.guests) > selectedTable.capacity) {
      nextErrors.guests = `This table accommodates up to ${selectedTable.capacity} guests.`;
    }
    setErrors(nextErrors);
    setPaymentError("");
    if (Object.keys(nextErrors).length) {
      const [firstInvalidName, firstInvalidMessage] = Object.entries(nextErrors)[0];
      const firstInvalidField = event.currentTarget.elements?.namedItem?.(firstInvalidName);
      if (firstInvalidField && typeof firstInvalidField.focus === "function") {
        firstInvalidField.focus({ preventScroll: true });
        firstInvalidField.scrollIntoView({ behavior: "smooth", block: "center" });
      }
      push({ title: "Check the form", message: firstInvalidMessage });
      return false;
    }
    if (!tableOptions.length) {
      setPaymentError("Table options are not configured yet. Please contact the restaurant.");
      return false;
    }
    return true;
  }

  function handleReview(event) {
    if (validateAndPrepare(event)) {
      setReviewing(true);
    }
  }

  async function confirmBooking() {
    setSubmitting(true);
    setPaymentError("");
    try {
      const response = await apiRequest("/reservations/checkout", {
        method: "POST",
        headers: token ? { Authorization: `Bearer ${token}` } : {},
        body: {
          ...resolvedValues,
          name: resolvedValues.name.trim(),
          email: resolvedValues.email.trim(),
          phone: resolvedValues.phone.trim(),
          ...(resolvedValues.tableId ? { tableId: resolvedValues.tableId } : {}),
        },
      });
      const bookingCheckout = savePendingBookingCheckout({
        ...response.data,
        idempotencyKey: newPaymentIdempotencyKey(),
      });
      push({
        title: "Reservation created",
        message: `Booking ID ${response.data.reservation.referenceId} generated. Proceed to payment.`,
      });
      navigate("/booking-checkout", { state: { booking: bookingCheckout } });
    } catch (error) {
      setPaymentError(error.message);
      setReviewing(false);
      push({ title: "Reservation not submitted", message: error.message });
    } finally {
      setSubmitting(false);
    }
  }

  const availableTablesCount = tableOptions.filter((t) => !t.booked && (!values.guests || t.capacity >= Number(values.guests))).length;

  return (
    <div className="surface-card p-6 md:p-8">
      {catalogLoading ? <p className="text-sm text-muted" role="status">Loading table options…</p> : null}
      {catalogError ? <p className="text-sm text-red-700" role="alert">{catalogError}</p> : null}
      {!catalogLoading && !catalogError && !tableOptions.length ? (
        <p className="text-sm text-red-700" role="alert">Table prices are not configured yet. Please contact the restaurant.</p>
      ) : null}

      {reviewing && selectedTable ? (
        <div className="space-y-6">
          <div className="border-b border-beige pb-4">
            <p className="text-[0.68rem] tracking-[0.22em] text-gold uppercase">Step 2 · Review Reservation</p>
            <h3 className="mt-1 font-serif text-3xl text-ink">Confirm your table details</h3>
          </div>
          <dl className="grid gap-4 rounded-lg border border-beige bg-cream/70 p-5 text-sm sm:grid-cols-2">
            <div>
              <dt className="text-xs text-stone uppercase">Date &amp; Time</dt>
              <dd className="mt-1 font-medium text-ink">{resolvedValues.date} at {resolvedValues.time}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone uppercase">Party Size</dt>
              <dd className="mt-1 font-medium text-ink">{resolvedValues.guests} {Number(resolvedValues.guests) === 1 ? "guest" : "guests"}</dd>
            </div>
            <div>
              <dt className="text-xs text-stone uppercase">Selected Table</dt>
              <dd className="mt-1 font-medium text-ink">
                {selectedTable.name}{selectedTable.zone ? ` (${selectedTable.zone})` : ""}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-stone uppercase">Booking Tariff</dt>
              <dd className="mt-1 font-serif text-lg font-medium text-gold">{formatPrice(selectedTable.price)}</dd>
            </div>
            <div className="sm:col-span-2 border-t border-beige pt-3">
              <dt className="text-xs text-stone uppercase">Guest Contact</dt>
              <dd className="mt-1 text-ink">{resolvedValues.name} · {resolvedValues.phone} · {resolvedValues.email}</dd>
            </div>
            {resolvedValues.notes ? (
              <div className="sm:col-span-2">
                <dt className="text-xs text-stone uppercase">Special Requests</dt>
                <dd className="mt-1 text-muted">{resolvedValues.notes}</dd>
              </div>
            ) : null}
          </dl>
          {paymentError ? <p className="text-sm text-red-700" role="alert">{paymentError}</p> : null}
          <div className="flex flex-col gap-3 sm:flex-row">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setReviewing(false)}
              className="border border-ink px-6 py-3.5 text-[0.72rem] tracking-[0.2em] text-ink uppercase transition hover:bg-ink hover:text-ivory disabled:opacity-50"
            >
              Edit Details
            </button>
            <button
              type="button"
              disabled={submitting}
              onClick={() => void confirmBooking()}
              className="flex-1 bg-ink px-6 py-3.5 text-[0.72rem] tracking-[0.22em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:cursor-wait disabled:opacity-70"
            >
              {submitting ? "Generating Booking ID…" : `Confirm Booking & Proceed to Pay (${formatPrice(selectedTable.price)})`}
            </button>
          </div>
        </div>
      ) : (
        <form className="grid gap-5" onSubmit={handleReview} noValidate>
          <fieldset disabled={submitting || catalogLoading} className="contents">
            <div className="grid gap-5 sm:grid-cols-3">
              <Field label="Reservation Date" error={errors.date}>
                <input name="date" required type="date" min={today} value={values.date} onChange={update} className={fieldClass} />
              </Field>
              <Field label="Reservation Time" error={errors.time}>
                <select name="time" required value={values.time} onChange={update} className={fieldClass}>
                  <option value="">Select a time</option>
                  {reservationTimes.map((slot) => <option key={slot.value} value={slot.value}>{slot.label}</option>)}
                </select>
              </Field>
              <Field label="Number of Guests" error={errors.guests}>
                <select name="guests" required value={values.guests} onChange={update} className={fieldClass}>
                  <option value="">Select guests</option>
                  {Array.from({ length: maxGuests }, (_, index) => index + 1).map((count) => (
                    <option key={count} value={count}>{count} {count === 1 ? "guest" : "guests"}</option>
                  ))}
                </select>
              </Field>
            </div>

            {availabilityLoading ? (
              <p className="rounded-lg border border-beige bg-cream px-4 py-3 text-xs text-muted" role="status">
                Checking live table availability in MongoDB…
              </p>
            ) : availabilityError ? (
              <p className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-800" role="alert">
                {availabilityError}
              </p>
            ) : availabilityChecked ? (
              <div className={`flex items-center gap-2 rounded-lg border px-4 py-3 text-xs ${availableTablesCount > 0 ? "border-emerald-300 bg-emerald-50 text-emerald-900" : "border-red-300 bg-red-50 text-red-800"}`}>
                <CalendarCheck size={15} />
                <span>
                  {availableTablesCount > 0
                    ? `${availableTablesCount} table${availableTablesCount === 1 ? "" : "s"} available for ${values.date} at ${values.time} (${values.guests} ${Number(values.guests) === 1 ? "guest" : "guests"}).`
                    : "All suitable tables are booked for this slot. Please select another time or date."}
                </span>
              </div>
            ) : null}

            <Field label="Select an Available Table & Tariff" error={errors.tableTypeId}>
              <div className="grid gap-3 sm:grid-cols-2">
                {tableOptions.map((option) => {
                  const isSelected = values.tableId
                    ? values.tableId === option.tableId
                    : values.tableTypeId === option.id && !option.tableId;
                  const tooSmall = Boolean(values.guests) && Number(values.guests) > option.capacity;
                  const unavailable = Boolean(option.booked) || tooSmall;
                  return (
                    <button
                      key={tableKey(option)}
                      type="button"
                      disabled={Boolean(option.booked)}
                      onClick={() => selectTable(option)}
                      aria-pressed={isSelected}
                      className={`rounded-lg border p-4 text-left transition ${
                        option.booked
                          ? "cursor-not-allowed border-red-200 bg-red-50/40 text-stone opacity-65"
                          : isSelected
                            ? "border-ink bg-ink text-ivory shadow-sm"
                            : tooSmall
                              ? "border-beige/60 bg-cream/60 text-stone"
                              : "border-beige bg-white text-ink hover:border-gold"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-medium">
                          {isSelected && !unavailable ? <Check size={14} className="text-gold-soft" /> : null}
                          {option.name}
                        </span>
                        <span className={`font-serif text-lg ${isSelected ? "text-gold-soft" : "text-gold"}`}>
                          {formatPrice(option.price)}
                        </span>
                      </div>
                      <p className={`mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs ${isSelected ? "text-ivory/75" : "text-stone"}`}>
                        <span className="inline-flex items-center gap-1">
                          <Users size={12} /> Up to {option.capacity} guests
                        </span>
                        {option.zone ? (
                          <span className="inline-flex items-center gap-1">
                            <MapPin size={12} /> {option.zone}
                          </span>
                        ) : null}
                      </p>
                      <p className={`mt-1 text-[0.65rem] tracking-wider uppercase ${
                        option.booked
                          ? "text-red-700 font-semibold"
                          : tooSmall
                            ? "text-stone"
                            : availabilityChecked
                              ? isSelected ? "text-emerald-300" : "text-emerald-700"
                              : isSelected ? "text-ivory/70" : "text-stone"
                      }`}>
                        {option.booked
                          ? "Booked for this time"
                          : tooSmall
                            ? `Max ${option.capacity} guests`
                            : availabilityChecked
                              ? "Available"
                              : "Fixed tariff"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </Field>

            <Field label="Full Name" error={errors.name}>
              <input name="name" required value={resolvedValues.name} onChange={update} autoComplete="name" maxLength={80} className={fieldClass} />
            </Field>
            <div className="grid gap-5 sm:grid-cols-2">
              <Field label="Email Address" error={errors.email}>
                <input name="email" required type="email" value={resolvedValues.email} onChange={update} autoComplete="email" maxLength={120} className={fieldClass} />
              </Field>
              <Field label="Phone Number" error={errors.phone}>
                <input name="phone" required type="tel" value={resolvedValues.phone} onChange={update} autoComplete="tel" maxLength={30} className={fieldClass} />
              </Field>
            </div>
            <Field label="Special Requests" error={errors.notes}>
              <textarea name="notes" rows={3} value={values.notes} onChange={update} maxLength={400} placeholder="Optional. Allergies, a quiet table, a celebration, or offer code CHEFSTABLE." className={fieldClass} />
            </Field>

            <div className="flex flex-wrap items-center justify-between gap-2 border-y border-beige py-4 text-sm text-ink">
              <span>Fixed upfront table price ({selectedTable ? selectedTable.name : "select table"}):</span>
              <strong className="font-serif text-xl">{selectedTable ? formatPrice(selectedTable.price) : "—"}</strong>
            </div>
            <p className="text-xs leading-relaxed text-muted">
              Stripe Test Mode · Card &amp; UPI supported · Instant unique Booking ID generated upon confirmation.
            </p>
            {paymentError ? <p className="text-sm text-red-700" role="alert">{paymentError}</p> : null}
            <button
              type="submit"
              disabled={submitting || !tableOptions.length || (availabilityChecked && availableTablesCount === 0)}
              className="inline-flex items-center justify-center bg-ink px-6 py-3.5 text-[0.72rem] tracking-[0.22em] text-ivory uppercase transition hover:bg-gold hover:text-ink disabled:cursor-not-allowed disabled:opacity-60"
            >
              Review Reservation Details
            </button>
          </fieldset>
        </form>
      )}
    </div>
  );
}
